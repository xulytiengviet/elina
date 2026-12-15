#ifndef ELINA_H
#define ELINA_H
#include <stdint.h>
#include <stddef.h>
#ifdef _WIN32
# ifdef ELINA_BUILD
#  define ELINA_API __declspec(dllexport)
# else
#  define ELINA_API __declspec(dllimport)
# endif
# define ELINA_CALL __cdecl
#else
# define ELINA_API
# define ELINA_CALL
#endif
#ifdef __cplusplus
extern "C" {
#endif
/* ELINA independent row layout: little-endian 2-bit fields, -1=0, 0=1, +1=2, 3 invalid.
   Not wire-compatible with GGML I2_S. Caller owns buffers; no overlap. */
ELINA_API uint32_t ELINA_CALL elina_abi_version(void);
ELINA_API size_t ELINA_CALL elina_packed_bytes(size_t n);
ELINA_API int ELINA_CALL elina_quantize(const float *w,size_t n,uint8_t *out,size_t capacity,float *scale);
ELINA_API int ELINA_CALL elina_unpack(const uint8_t *p,size_t bytes,size_t n,int8_t *out);
ELINA_API int ELINA_CALL elina_dot_i8(const uint8_t *p,size_t bytes,const int8_t *x,size_t n,int64_t *out);
#ifdef __cplusplus
}
#endif
#endif
