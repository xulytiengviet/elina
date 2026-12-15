import assert from 'node:assert/strict';
import {quantize,unpack,dotI8,analyze} from '../../docs/elina.mjs';
const r=analyze([-2,0,2,.1,-.1,1,-1],[-128,3,4,5,6,7,8]);
assert.deepEqual([...r.trits],[-1,0,1,0,0,1,-1]);assert.equal(r.dot,131n);assert.deepEqual([...r.packed],[0x64,0x49]);
assert.equal(quantize([0,0,0]).packed[0],0x55);assert.throws(()=>unpack(Uint8Array.of(3),1));assert.throws(()=>dotI8(r.packed,[128]));assert.throws(()=>quantize([Infinity]));console.log('PASS JS SDK');
