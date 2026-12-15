import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createElinaWasm} from "../../docs/elina-wasm.mjs";
import {analyze} from "../../docs/elina.mjs";
const e=await createElinaWasm(await readFile(process.argv[2]||new URL("../../docs/elina.wasm",import.meta.url)));
assert.equal(e.abi,65536);
let seed=123;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
function check(w,x){const a=e.analyze(w,x),b=analyze(w,x);assert.deepEqual(a,b);}
check([-2,0,2,.1,-.1,1,-1],[-128,3,4,5,6,7,8]);check([0,0,0],[1,2,3]);
for(let n=1;n<=128;n++)check(Array.from({length:n},()=>rand()*4-2),Array.from({length:n},()=>Math.floor(rand()*256)-128));
check(Array(100000).fill(1),Array(100000).fill(-128));
assert.throws(()=>e.analyze([1],[128]));assert.throws(()=>e.analyze([Infinity],[0]));assert.throws(()=>e.analyze([],[]));assert.throws(()=>e.analyze(Array(100001).fill(1),Array(100001).fill(0)));
console.log("PASS WASM C ABI / JS parity: 131 valid rows and invalid-input checks");
