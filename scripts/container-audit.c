// Read-only USB app-container inventory. Original RingoX adapter, no device writes.
#include <libimobiledevice/libimobiledevice.h>
#include <libimobiledevice/house_arrest.h>
#include <libimobiledevice/afc.h>
#include <plist/plist.h>
#include <CommonCrypto/CommonDigest.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <limits.h>
#include <signal.h>
#include <unistd.h>
static unsigned entries=0;static size_t hashed=0;
static void deadline(int sig){(void)sig;_exit(124);}
static void json_string(const char *s){putchar('"');for(const unsigned char *p=(const unsigned char*)s;*p;p++){if(*p=='"'||*p=='\\')printf("\\%c",*p);else if(*p<32)printf("\\u%04x",*p);else putchar(*p);}putchar('"');}
static const char *value(char **d,const char *key){for(int i=0;d&&d[i]&&d[i+1];i+=2)if(!strcmp(d[i],key))return d[i+1];return "";}
static int visit(afc_client_t afc,const char *name,unsigned depth){
 if(depth>40||++entries>50000)return -1;char **info=NULL;int code=afc_get_file_info(afc,name,&info);if(code)return code;
 const char *kind=value(info,"st_ifmt"),*size=value(info,"st_size"),*mtime=value(info,"st_mtime");int directory=!strcmp(kind,"S_IFDIR");
 printf("{\"path\":");json_string(name);printf(",\"type\":");json_string(kind);printf(",\"bytes\":%llu,\"mtime\":",strtoull(size,NULL,10));json_string(mtime);
 size_t bytes=(size_t)strtoull(size,NULL,10);
 if(!strcmp(kind,"S_IFREG")&&bytes<=65536&&hashed+bytes<=32*1024*1024){
  uint64_t handle=0;code=afc_file_open(afc,name,AFC_FOPEN_RDONLY,&handle);
  if(code){afc_dictionary_free(info);return code;}
  unsigned char *data=malloc(bytes?bytes:1);if(!data){afc_file_close(afc,handle);afc_dictionary_free(info);return -1;}
  size_t total=0;while(total<bytes){uint32_t got=0;code=afc_file_read(afc,handle,(char*)data+total,(uint32_t)(bytes-total),&got);if(code||got==0)break;total+=got;}
  afc_file_close(afc,handle);if(code||total!=bytes){free(data);afc_dictionary_free(info);return -1;}
  unsigned char digest[CC_SHA256_DIGEST_LENGTH];CC_SHA256(data,(CC_LONG)bytes,digest);free(data);hashed+=bytes;
  printf(",\"sha256\":\"");for(int i=0;i<CC_SHA256_DIGEST_LENGTH;i++)printf("%02x",digest[i]);printf("\"");
 }
 printf("}\n");fflush(stdout);afc_dictionary_free(info);
 if(directory){char **names=NULL;code=afc_read_directory(afc,name,&names);if(code)return code;
  for(int i=0;names&&names[i];i++){if(!strcmp(names[i],".")||!strcmp(names[i],".."))continue;char child[PATH_MAX];if(snprintf(child,sizeof(child),"%s/%s",name,names[i])>=(int)sizeof(child)){code=-1;break;}code=visit(afc,child,depth+1);if(code)break;}
  afc_dictionary_free(names);
 }
 return code;
}
int main(int argc,char **argv){
 if(argc!=4||strchr(argv[3],'\\')||strstr(argv[3],"..")||argv[3][0]=='/')return 64;
 signal(SIGALRM,deadline);alarm(240);idevice_t dev=NULL;house_arrest_client_t house=NULL;afc_client_t afc=NULL;plist_t result=NULL;int code=1;
 if(idevice_new_with_options(&dev,argv[1],IDEVICE_LOOKUP_USBMUX))goto done;
 if(house_arrest_client_start_service(dev,&house,"RingoX-audit"))goto done;
 if(house_arrest_send_command(house,"VendContainer",argv[2]))goto done;
 if(house_arrest_get_result(house,&result)||!result||plist_dict_get_item(result,"Error"))goto done;
 if(afc_client_new_from_house_arrest_client(house,&afc))goto done;
 code=visit(afc,argv[3],0);
done:
 if(result)plist_free(result);if(afc)afc_client_free(afc);if(house)house_arrest_client_free(house);if(dev)idevice_free(dev);
 if(code)fprintf(stderr,"Read-only container inventory failed (%d)\n",code);return code?1:0;
}
