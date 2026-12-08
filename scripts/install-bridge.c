// Original Apple Blueprint adapter over the installed libimobiledevice public API.
// No signing, uninstall, account login or unbounded device discovery.
#include <libimobiledevice/libimobiledevice.h>
#include <libimobiledevice/installation_proxy.h>
#include <libimobiledevice/afc.h>
#include <plist/plist.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <signal.h>
#include <sys/stat.h>
#include <ctype.h>
#include <dirent.h>
#include <limits.h>

static atomic_int outcome = 0;
static void deadline(int sig) { (void)sig; _exit(124); }
static void event(const char *stage, int code) {
  printf("{\"stage\":\"%s\",\"code\":%d}\n",stage,code); fflush(stdout);
}
static void status_changed(plist_t command, plist_t status, void *opaque) {
  (void)command; (void)opaque;
  char *name=NULL,*error=NULL,*description=NULL; uint64_t code=0;
  instproxy_status_get_name(status,&name);
  instproxy_status_get_error(status,&error,&description,&code);
  if(error) {
    if(description)fprintf(stderr,"Device verification: %.1500s\n",description);
    if(strlen(error)<120&&strspn(error,"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-")==strlen(error))event(error,(int)code);
    else event("device-error",(int)code);
    atomic_store(&outcome,-1);
  }
  else if(name) {
    // Status names only, never descriptions, identities, profiles or device IDs.
    int safe=1;for(const char *p=name;*p;p++)if(!isalnum((unsigned char)*p)&&*p!='_'&&*p!='-')safe=0;
    if(safe)event(name,0);
    if(strcmp(name,"Complete")==0)atomic_store(&outcome,1);
  }
  free(name);free(error);free(description);
}
static int valid_token(const char *s) {
  size_t n=strlen(s);if(n<20||n>64)return 0;
  for(size_t i=0;i<n;i++)if(!isxdigit((unsigned char)s[i])&&s[i]!='-')return 0;
  return 1;
}
static uint64_t uploaded_bytes=0;static unsigned entries=0;
static int upload_tree(afc_client_t afc,const char *local,const char *remote,unsigned depth) {
  struct stat st;if(depth>32||++entries>20000||lstat(local,&st)!=0)return -1;
  if(S_ISDIR(st.st_mode)) {
    if(afc_make_directory(afc,remote)!=AFC_E_SUCCESS)return -1;
    DIR *dir=opendir(local);if(!dir)return -1;struct dirent *entry;int failed=0;
    while((entry=readdir(dir))) {
      if(!strcmp(entry->d_name,".")||!strcmp(entry->d_name,".."))continue;
      char child[PATH_MAX],dest[PATH_MAX];
      if(snprintf(child,sizeof(child),"%s/%s",local,entry->d_name)>=(int)sizeof(child)||snprintf(dest,sizeof(dest),"%s/%s",remote,entry->d_name)>=(int)sizeof(dest)||upload_tree(afc,child,dest,depth+1)!=0){failed=1;break;}
    }
    closedir(dir);return failed?-1:0;
  }
  if(!S_ISREG(st.st_mode)||st.st_size<0||uploaded_bytes+(uint64_t)st.st_size>(4ULL<<30))return -1;
  FILE *file=fopen(local,"rb");if(!file)return -1;uint64_t handle=0,total=0;int failed=0;
  if(afc_file_open(afc,remote,AFC_FOPEN_WRONLY,&handle)!=AFC_E_SUCCESS){fclose(file);return -1;}
  char bytes[65536];size_t count;
  while((count=fread(bytes,1,sizeof(bytes),file))>0&&!failed) {
    size_t offset=0;while(offset<count){uint32_t written=0;
      if(afc_file_write(afc,handle,bytes+offset,(uint32_t)(count-offset),&written)!=AFC_E_SUCCESS||!written){failed=1;break;}
      offset+=written;total+=written;
    }
  }
  if(ferror(file)||total!=(uint64_t)st.st_size)failed=1;
  fclose(file);if(afc_file_close(afc,handle)!=AFC_E_SUCCESS)failed=1;
  uploaded_bytes+=total;return failed?-1:0;
}
int main(int argc,char **argv) {
  if(argc!=4 || !valid_token(argv[1]) || !valid_token(argv[3]))return 64;
  struct stat st;if(lstat(argv[2],&st)!=0||!S_ISDIR(st.st_mode))return 65;
  signal(SIGALRM,deadline);alarm(110);setbuf(stdout,NULL);
  idevice_t device=NULL;instproxy_client_t installer=NULL;afc_client_t afc=NULL;
  int result=1,uploaded=0,installStarted=0;plist_t options=NULL;
  char remote[160];snprintf(remote,sizeof(remote),"PublicStaging/apple-blueprint-%s.app",argv[3]);
  int code=idevice_new_with_options(&device,argv[1],IDEVICE_LOOKUP_USBMUX);
  event("connect-usb",code);if(code!=IDEVICE_E_SUCCESS)goto finish;
  code=instproxy_client_start_service(device,&installer,"AppleBlueprint");
  event("installation-service",code);if(code!=INSTPROXY_E_SUCCESS)goto finish;
  code=afc_client_start_service(device,&afc,"AppleBlueprint");
  event("upload-service",code);if(code!=AFC_E_SUCCESS)goto finish;
  code=afc_make_directory(afc,"PublicStaging");
  if(code!=AFC_E_SUCCESS&&code!=AFC_E_OBJECT_EXISTS){event("staging-directory",code);goto finish;}
  uploaded=1;code=upload_tree(afc,argv[2],remote,0);
  event("upload-complete",code);if(code!=0)goto finish;
  options=plist_new_dict();plist_dict_set_item(options,"PackageType",plist_new_string("Developer"));
  installStarted=1;code=instproxy_install(installer,remote,options,status_changed,NULL);
  event("install-request",code);if(code!=INSTPROXY_E_SUCCESS){installStarted=0;goto finish;}
  for(int i=0;i<1800&&atomic_load(&outcome)==0;i++)usleep(50000);
  result=atomic_load(&outcome)==1?0:atomic_load(&outcome)==-1?1:124;
finish:
  // Only this UUID-owned staging tree; never device app data or other uploads.
  if(uploaded&&afc&&(!installStarted||atomic_load(&outcome)!=0))event("staging-cleanup",afc_remove_path_and_contents(afc,remote));
  if(options)plist_free(options);
  if(result!=124){if(afc)afc_client_free(afc);if(installer)instproxy_client_free(installer);if(device)idevice_free(device);}
  event(result==0?"installed":result==124?"completion-unknown":"failed",result);
  return result;
}
