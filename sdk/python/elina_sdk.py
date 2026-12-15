"""ELINA native trit SDK and offline VibeASR CLI adapter (stdlib only)."""
import ctypes as c
import math
import pathlib
import subprocess
import wave

class Trit:
    def __init__(self, library):
        self.lib=c.CDLL(str(pathlib.Path(library).resolve(strict=True)))
        u8=c.POINTER(c.c_uint8); i8=c.POINTER(c.c_int8)
        for name,args,ret in [
            ("elina_abi_version",[],c.c_uint32),
            ("elina_packed_bytes",[c.c_size_t],c.c_size_t),
            ("elina_quantize",[c.POINTER(c.c_float),c.c_size_t,u8,c.c_size_t,c.POINTER(c.c_float)],c.c_int),
            ("elina_unpack",[u8,c.c_size_t,c.c_size_t,i8],c.c_int),
            ("elina_dot_i8",[u8,c.c_size_t,i8,c.c_size_t,c.POINTER(c.c_int64)],c.c_int)]:
            fn=getattr(self.lib,name);fn.argtypes=args;fn.restype=ret
        if self.lib.elina_abi_version()!=0x10000:raise RuntimeError("Unsupported ABI")
    @staticmethod
    def _check(code):
        if code:raise ValueError(f"ELINA error {code}")
    def quantize(self,weights):
        w=list(weights);n=len(w)
        if not n or not all(math.isfinite(v) for v in w):raise ValueError("Invalid weights")
        src=(c.c_float*n)(*w);p=(c.c_uint8*self.lib.elina_packed_bytes(n))();scale=c.c_float()
        self._check(self.lib.elina_quantize(src,n,p,len(p),c.byref(scale)))
        return bytes(p),scale.value
    def unpack(self,packed,n):
        if n<0 or len(packed)<self.lib.elina_packed_bytes(n):raise ValueError("Invalid row")
        p=(c.c_uint8*len(packed)).from_buffer_copy(packed);out=(c.c_int8*n)()
        self._check(self.lib.elina_unpack(p,len(p),n,out));return list(out)
    def dot_i8(self,packed,activations):
        x=list(activations);n=len(x)
        if not all(isinstance(v,int) and -128<=v<=127 for v in x):raise ValueError("Expected int8")
        p=(c.c_uint8*len(packed)).from_buffer_copy(packed);a=(c.c_int8*n)(*x);out=c.c_int64()
        self._check(self.lib.elina_dot_i8(p,len(p),a,n,c.byref(out)));return out.value

class Asr:
    def __init__(self, binary, vae, lm, threads=4, timeout=1800):
        self.binary,self.vae,self.lm=[str(pathlib.Path(v).resolve(strict=True)) for v in (binary,vae,lm)]
        if not isinstance(threads,int) or not 1<=threads<=256 or timeout<=0:raise ValueError("Invalid settings")
        self.threads=threads;self.timeout=timeout
    def transcribe_wav(self,path):
        path=str(pathlib.Path(path).resolve(strict=True))
        with wave.open(path,"rb") as f:
            if (f.getnchannels(),f.getsampwidth(),f.getframerate(),f.getcomptype())!=(1,2,16000,"NONE") or f.getnframes()==0:raise ValueError("Expected PCM16 mono WAV 16 kHz")
        cmd=[self.binary,"--vae-model",self.vae,"--lm-model",self.lm,"--audio",path,"-t",str(self.threads),"--prompt-format","text","--greedy","--max-tokens","4096"]
        r=subprocess.run(cmd,capture_output=True,timeout=self.timeout,check=True)
        err=r.stderr.decode("utf-8",errors="replace")
        if "Error:" in err or "Timing Summary" not in err:raise RuntimeError("ASR backend failed")
        return r.stdout.decode("utf-8",errors="strict").strip()
