using Elina;
var (p,s)=Trit.Quantize(new float[]{-2,0,2,.1f,-.1f,1,-1});
if(Trit.AbiVersion!=0x10000||Trit.DotI8(p,new sbyte[]{-128,3,4,5,6,7,8})!=131||!Trit.Unpack(p,7).SequenceEqual(new sbyte[]{-1,0,1,0,0,1,-1}))throw new Exception("SDK test failed");
Console.WriteLine("PASS C# SDK");
