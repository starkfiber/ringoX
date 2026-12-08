/* RF2 Core C11 backend. Caller owns truthful, valid u32 input and writable output.
   No device/network effects. Work events preserve the Core interpreter contract. */
#include <stdint.h>
#include <stddef.h>
#include <limits.h>
static int rf2_tick(uint32_t *steps,int *error) { if (*steps>=UINT32_C(1048576)) { *error=-5; return 0; } ++*steps; return 1; }
static uint32_t rf2_popcount(uint32_t x) { uint32_t n=0; while(x){x&=x-1; ++n;} return n; }
static uint32_t f0(const uint32_t*, size_t, uint32_t*, int*, uint32_t);
static uint32_t f0(const uint32_t *data, size_t words, uint32_t *steps, int *error, uint32_t v0) {
 if (!rf2_tick(steps,error)) return 0;
 if (!rf2_tick(steps,error)) return 0;
 uint32_t v1 = UINT32_C(0);
 if ((size_t)v1 >= words) { *error=-3; return 0; }
 uint32_t v2 = data[v1];
 if (!rf2_tick(steps,error)) return 0;
 uint32_t v3 = UINT32_C(0);
 if (!rf2_tick(steps,error)) return 0;
 { uint32_t v4 = v0;
  if (v4 > UINT32_C(12)) { *error=-4; return 0; }
  for (uint32_t v5=0; v5<v4; ++v5) {
   if (!rf2_tick(steps,error)) return 0;
   if (!rf2_tick(steps,error)) return 0;
   uint64_t v6 = (uint64_t)v5 + (uint64_t)UINT32_C(1);
   uint32_t v7 = (uint32_t)v6;
   if (!rf2_tick(steps,error)) return 0;
   uint32_t v8 = v7;
   if ((size_t)v8 >= words) { *error=-3; return 0; }
   uint32_t v9 = data[v8];
   if (!rf2_tick(steps,error)) return 0;
   uint64_t v10 = (uint64_t)v9 + (uint64_t)v2;
   uint32_t v11 = (uint32_t)v10;
   if (!rf2_tick(steps,error)) return 0;
   uint32_t v12 = (v11 != 0);
   if (!rf2_tick(steps,error)) return 0;
   uint64_t v13 = (uint64_t)v3 + (uint64_t)v12;
   v3 = (uint32_t)v13;
  }
 }
 return v3;
}
int rf2_eval(const uint32_t *data,size_t words,uint32_t count,uint32_t *out,uint32_t *work) {
 if (!out || words>65536 || count>words || (words && !data)) return -1;
 uintptr_t a=(uintptr_t)data, o=(uintptr_t)out, w=(uintptr_t)work; size_t bytes=words*sizeof(uint32_t);
 if ((a%_Alignof(uint32_t)) || (o%_Alignof(uint32_t)) || (work && w%_Alignof(uint32_t))) return -1;
 if (a>UINTPTR_MAX-bytes || o>UINTPTR_MAX-sizeof(uint32_t) || (work && w>UINTPTR_MAX-sizeof(uint32_t))) return -1;
 if (words && o<a+bytes && a<o+sizeof(uint32_t)) return -1;
 if (work && ((w<o+sizeof(uint32_t) && o<w+sizeof(uint32_t)) || (words && w<a+bytes && a<w+sizeof(uint32_t)))) return -1;
 uint32_t steps=0; int error=0; uint32_t result=f0(data,words,&steps,&error,count);
 if(work) *work=steps; if(error) return error; *out=result; return 0;
}
