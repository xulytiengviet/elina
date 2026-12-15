// WebAssembly binding to the actual ELINA C99 source. Synchronous row calls after initialization.
export async function createElinaWasm(source = new URL("./elina.wasm",import.meta.url)){
  const bytes=source instanceof ArrayBuffer||ArrayBuffer.isView(source)?source:await (async()=>{const r=await fetch(source);if(!r.ok)throw Error("WASM HTTP "+r.status);return r.arrayBuffer();})();
  const {instance}=await WebAssembly.instantiate(bytes);
  const e=instance.exports;
  if(e.elina_abi_version()!==0x10000)throw Error("ABI mismatch");
  return {abi:e.elina_abi_version(),capacity:e.capacity(),analyze(weights,activations){
    const n=weights.length;
    if(!Number.isInteger(n)||n<1||n>e.capacity()||n!==activations.length)throw RangeError("Expected matching rows, 1–100000 values");
    const w=Float32Array.from(weights), x=Array.from(activations);
    if(!w.every(Number.isFinite)||!x.every(v=>Number.isInteger(v)&&v>=-128&&v<=127))throw RangeError("Invalid FP32/INT8 input");
    new Float32Array(e.memory.buffer,e.weights_ptr(),n).set(w);
    new Int8Array(e.memory.buffer,e.activation_ptr(),n).set(x);
    const rc=e.analyze_row(n);if(rc)throw Error("ELINA C ABI error "+rc);
    const trits=new Int8Array(e.memory.buffer,e.trits_ptr(),n).slice(), packed=new Uint8Array(e.memory.buffer,e.packed_ptr(),Math.ceil(n/4)).slice();
    const scale=e.result_scale(),dot=e.result_dot();
    let exact=0,mse=0;for(let i=0;i<n;i++){exact+=w[i]*x[i];mse+=(w[i]-scale*trits[i])**2;}
    return {length:n,scale,packed,trits,dot,estimate:Number(dot)*scale,exact,mse:mse/n};
  }};
}
