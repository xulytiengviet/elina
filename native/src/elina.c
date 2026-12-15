#include "elina.h"
#include <math.h>
#include <string.h>
uint32_t ELINA_CALL elina_abi_version(void){return 0x00010000u;}
size_t ELINA_CALL elina_packed_bytes(size_t n){return n/4+(n%4!=0);}
int ELINA_CALL elina_quantize(const float *w,size_t n,uint8_t *out,size_t capacity,float *scale){
    size_t i,b=elina_packed_bytes(n); double sum=0;
    if(!w||!out||!scale||!n||capacity<b)return -1;
    for(i=0;i<n;i++){if(!isfinite(w[i]))return -2;sum+=fabs((double)w[i]);}
    *scale=(float)(sum/(double)n);
    memset(out,0x55,b);
    for(i=0;i<n;i++){
        double v=w[i], threshold=(double)*scale*0.5;
        unsigned q=(*scale==0||v==0)?1u:(v>=threshold?2u:(v<=-threshold?0u:1u));
        unsigned shift=(unsigned)(2*(i%4));
        out[i/4]=(uint8_t)((out[i/4]&~(3u<<shift))|(q<<shift));
    }
    return 0;
}
int ELINA_CALL elina_unpack(const uint8_t *p,size_t bytes,size_t n,int8_t *out){
    size_t i;if(!p||!out||bytes<elina_packed_bytes(n))return -1;
    for(i=0;i<n;i++){unsigned q=(p[i/4]>>(2*(i%4)))&3u;if(q==3)return -2;out[i]=(int8_t)((int)q-1);}
    return 0;
}
int ELINA_CALL elina_dot_i8(const uint8_t *p,size_t bytes,const int8_t *x,size_t n,int64_t *out){
    size_t i;int64_t acc=0;
    if(!p||!x||!out||bytes<elina_packed_bytes(n)||(uint64_t)n>INT64_MAX/128)return -1;
    for(i=0;i<n;i++){unsigned q=(p[i/4]>>(2*(i%4)))&3u;if(q==3)return -2;
        if(q==2)acc+=x[i];else if(q==0)acc-=x[i];}
    *out=acc;return 0;
}
