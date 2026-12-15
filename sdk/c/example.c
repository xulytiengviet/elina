#include <elina.h>
#include <stdio.h>
int main(void){
 float w[]={-2,0,2};int8_t x[]={5,6,7};uint8_t p[1];float scale;int64_t dot;
 if(elina_quantize(w,3,p,sizeof p,&scale)||elina_dot_i8(p,sizeof p,x,3,&dot))return 1;
 printf("dot=%lld scale=%g\n",(long long)dot,(double)scale);return dot==2?0:1;
}
