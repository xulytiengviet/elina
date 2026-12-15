#include "elina.h"
#include <math.h>
#include <stdio.h>
#define CHECK(e) do {if(!(e)){fprintf(stderr,"FAIL line %d\n",__LINE__);return 1;}}while(0)
int main(void){
 float w[]={-2,0,2,.1f,-.1f,1,-1},s; uint8_t p[2]; int8_t t[7],x[]={-128,3,4,5,6,7,8}; int64_t v;
 CHECK(elina_abi_version()==0x10000);
 CHECK(elina_packed_bytes(7)==2);
 CHECK(elina_quantize(w,7,p,2,&s)==0);
 CHECK(fabs(s-6.2/7)<1e-6);
 CHECK(elina_unpack(p,2,7,t)==0);
 CHECK(t[0]==-1&&t[1]==0&&t[2]==1&&t[3]==0&&t[4]==0&&t[5]==1&&t[6]==-1);
 CHECK(elina_dot_i8(p,2,x,7,&v)==0&&v==131);
 CHECK(elina_quantize(w,7,p,1,&s)==-1);
 p[0]=3;CHECK(elina_dot_i8(p,2,x,7,&v)==-2);
 {float z[3]={0};CHECK(elina_quantize(z,3,p,2,&s)==0&&s==0&&p[0]==0x55);}
 {float bad[1]={NAN};CHECK(elina_quantize(bad,1,p,2,&s)==-2);}
 puts("PASS trit ABI");return 0;
}
