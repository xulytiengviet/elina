import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {createRequire} from "node:module";
import {createCvnssSpeech,createLiveEncoder} from "../../docs/cvnss-speech.mjs";
const require=createRequire(import.meta.url);
const path=new URL("../../docs/cvnss-converter.js",import.meta.url);
assert.equal(createHash("sha256").update(await readFile(path)).digest("hex"),"8137cdf0949444f5e7cec215befc9391d768701c9dafc5f93adcf3d0e58ba708");
const c=require("../../docs/cvnss-converter.js");assert.equal(c.selfTest().ok,true);
const sdk=createCvnssSpeech(c);
assert.equal(sdk.encode("Xin chào Việt Nam"),"Xin chaol Vidf Nam");
assert.equal(sdk.encode("tôi yêu việt"),"toiy iwy vidf");
assert.equal(sdk.reading("toiy iwy vidf"),"tôi yêu việt");
assert.equal(sdk.reading("world",{original:"world",encoded:"world"}),"world");
assert.equal(sdk.encode("Hello world","en-US"),"Hello world");
assert.equal(sdk.reading("Hello world",{language:"en-US"}),"Hello world");
console.log("PASS exact converter SHA256, 23 converter self-tests and dual transcript SDK");

const original=await readFile(path,"utf8");
for(const p of ["../../index.html","../../docs/index.html"]){
  const html=await readFile(new URL(p,import.meta.url),"utf8");
  assert.equal(html.split('<script id="cvnss-core">\n')[1].split("</script>")[0],original);
  assert.ok(!/src="[^"]*cvnss-converter\.js"/.test(html));
}
const live=createLiveEncoder(sdk);
for(const [f,i] of [["","xin"],["","xin chào"],["xin chào","Việt"],["xin chào","Việt Nam"],["xin chào Việt Nam",""],["tôi yêu việt",""],["tôi yêu việt","Đà Nẵng"],["tôi yêu việt Đà Nẵng",""],["",""]]){
  assert.deepEqual(live.update(f,i),{final:sdk.encode(f),interim:sdk.encode(i)});
}
let calls=[];const probe=createLiveEncoder({encode:t=>{calls.push(t);return sdk.encode(t);}});
probe.update("xin chào","Việt");probe.update("xin chào","Việt Nam");probe.update("xin chào Việt Nam","");
assert.deepEqual(calls,["xin chào","Việt","Việt Nam","Việt Nam",""]);
console.log("PASS inline converter parity and incremental live conversion");
