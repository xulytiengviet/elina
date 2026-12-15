// ELINA SDK v0.2: portable JS reference, not WASM or a speech engine.
export function quantize(weights) {
  const w=Float32Array.from(weights);
  if(!w.length || !w.every(Number.isFinite)) throw new RangeError("Finite nonempty float32 weights required");
  let sum=0; for(const v of w) sum+=Math.abs(v);
  const scale=Math.fround(sum/w.length);
  const packed=new Uint8Array(Math.ceil(w.length/4)).fill(0x55);
  for(let i=0;i<w.length;i++){
    const v=w[i], q=scale===0||v===0?1:v>=scale*0.5?2:v<=-scale*0.5?0:1;
    const shift=2*(i%4); packed[i>>2]=(packed[i>>2]&~(3<<shift))|(q<<shift);
  }
  return {packed,scale,length:w.length};
}
export function unpack(packed,n){
  if(!(packed instanceof Uint8Array)||!Number.isSafeInteger(n)||n<0||packed.length<Math.ceil(n/4))throw new RangeError("Invalid packed row");
  const out=new Int8Array(n);
  for(let i=0;i<n;i++){const q=(packed[Math.floor(i/4)]>>(2*(i%4)))&3;if(q===3)throw new RangeError("Reserved trit code");out[i]=q-1;}
  return out;
}
export function dotI8(packed,activations){
  const a=Array.from(activations);
  if(!a.every(v=>Number.isInteger(v)&&v>=-128&&v<=127))throw new RangeError("Activation must be int8");
  const q=unpack(packed,a.length);
  let sum=0n;for(let i=0;i<q.length;i++)sum+=BigInt(q[i]*a[i]);
  return sum;
}
export function analyze(weights,activations){
  if(weights.length!==activations.length)throw new RangeError("Lengths must match");
  const q=quantize(weights), trits=unpack(q.packed,q.length), dot=dotI8(q.packed,activations);
  let exact=0, mse=0; const w=Float32Array.from(weights);
  for(let i=0;i<w.length;i++){exact+=w[i]*activations[i];mse+=(w[i]-q.scale*trits[i])**2;}
  return {...q,trits,dot,estimate:Number(dot)*q.scale,exact,mse:mse/w.length};
}
