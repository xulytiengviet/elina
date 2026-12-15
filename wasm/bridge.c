#include "elina.h"
#define CAP 100000u
static float weights[CAP], scale;
static int8_t activation[CAP], trits[CAP];
static uint8_t packed[(CAP+3)/4];
static int64_t dot;
void *memset(void *dst,int value,size_t n){unsigned char *p=dst;for(size_t i=0;i<n;i++)p[i]=(unsigned char)value;return dst;}
uint32_t capacity(void){return CAP;}
float *weights_ptr(void){return weights;}
int8_t *activation_ptr(void){return activation;}
int8_t *trits_ptr(void){return trits;}
uint8_t *packed_ptr(void){return packed;}
float result_scale(void){return scale;}
int64_t result_dot(void){return dot;}
int analyze_row(uint32_t n){if(n==0||n>CAP)return -1;size_t b=elina_packed_bytes(n);int rc=elina_quantize(weights,n,packed,b,&scale);if(rc)return rc;rc=elina_unpack(packed,b,n,trits);if(rc)return rc;return elina_dot_i8(packed,b,activation,n,&dot);}
