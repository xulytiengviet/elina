using System;
using System.Runtime.InteropServices;
namespace Elina;
public static class Trit {
    [DllImport("elina",CallingConvention=CallingConvention.Cdecl)] static extern uint elina_abi_version();
    [DllImport("elina",CallingConvention=CallingConvention.Cdecl)] static extern UIntPtr elina_packed_bytes(UIntPtr n);
    [DllImport("elina",CallingConvention=CallingConvention.Cdecl)] static extern int elina_quantize(float[] w,UIntPtr n,[Out] byte[] p,UIntPtr cap,out float scale);
    [DllImport("elina",CallingConvention=CallingConvention.Cdecl)] static extern int elina_unpack(byte[] p,UIntPtr bytes,UIntPtr n,[Out] sbyte[] result);
    [DllImport("elina",CallingConvention=CallingConvention.Cdecl)] static extern int elina_dot_i8(byte[] p,UIntPtr bytes,sbyte[] x,UIntPtr n,out long result);
    static UIntPtr Size(int n)=>new UIntPtr(checked((uint)n));
    static void Check(int code){if(code!=0)throw new ArgumentException($"ELINA error {code}");}
    public static uint AbiVersion=>elina_abi_version();
    public static (byte[] Packed,float Scale) Quantize(float[] weights){
        if(AbiVersion!=0x10000)throw new InvalidOperationException("Unsupported ABI");
        if(weights.Length==0)throw new ArgumentException("Empty row");
        var packed=new byte[checked((int)elina_packed_bytes(Size(weights.Length)).ToUInt64())];
        Check(elina_quantize(weights,Size(weights.Length),packed,Size(packed.Length),out float scale));
        return (packed,scale);
    }
    public static sbyte[] Unpack(byte[] packed,int n){
        if(n<0)throw new ArgumentOutOfRangeException(nameof(n));var result=new sbyte[n];
        Check(elina_unpack(packed,Size(packed.Length),Size(n),result));return result;
    }
    public static long DotI8(byte[] packed,sbyte[] activation){
        Check(elina_dot_i8(packed,Size(packed.Length),activation,Size(activation.Length),out long result));return result;
    }
}
