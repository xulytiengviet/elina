import {analyze as reference} from "./elina.mjs";
import {createElinaWasm} from "./elina-wasm.mjs";
let engine=null;
const analyze=(w,x)=>engine?engine.analyze(w,x):reference(w,x);
const $=id=>document.getElementById(id);
function parse(s){
  const parts=s.trim().split(/[\s,;]+/);if(parts.length>100000||parts.some(v=>v===""||!Number.isFinite(Number(v))))throw Error("Nhập dãy số hữu hạn, tối đa 100.000 phần tử.");
  return parts.map(Number);
}
let last=null;
async function init(){
  try{
    engine=await createElinaWasm();
    const v=engine.analyze([-2,0,2,.1,-.1,1,-1],[-128,3,4,5,6,7,8]);
    if(v.dot!==131n||v.packed[0]!==100||v.packed[1]!==73)throw Error("self-test");
    $("engine-status").textContent="WASM · C99 · ABI 1.0 · sẵn sàng";
  }catch{engine=null;$("engine-status").textContent="JS reference fallback · WebAssembly chưa sẵn sàng";}
  calculate();
}

function calculate(){
  last=null;$("copy").disabled=true;$("copy-status").textContent="";
  $("error").textContent="";$("metrics").replaceChildren();$("detail").textContent="";
  try{
    const w=parse($("w").value), x=parse($("x").value), r=analyze(w,x);
    last={weights:w,activation:x,scale:r.scale,trits:[...r.trits],packed:[...r.packed],dot:r.dot.toString(),estimate:r.estimate,exact:r.exact,mse:r.mse};$("copy").disabled=false;
    for(const [label,val] of [["Scale",r.scale.toPrecision(7)],["Dot INT64",r.dot.toString()],["Tích FP32 tham chiếu",r.exact.toFixed(5)],["Tích xấp xỉ",r.estimate.toFixed(5)],["MSE trọng số",r.mse.toPrecision(6)],["Payload FP32 → Trit",w.length*4+" → "+r.packed.length+" B (chưa tính scale)"]]){
      const d=document.createElement("div");d.className="metric";d.textContent=label;const b=document.createElement("b");b.textContent=val;d.append(b);$("metrics").append(d);
    }
    $("detail").textContent="Trit: "+Array.from(r.trits).join(" ")+"\nHEX: "+Array.from(r.packed,v=>v.toString(16).padStart(2,"0")).join(" ");
  }catch(e){$("error").textContent=e.message;}
}
$("copy").onclick=async()=>{if(!last)return;try{await navigator.clipboard.writeText(JSON.stringify(last,null,2));$("copy-status").textContent="Đã sao chép JSON.";}catch{$("copy-status").textContent="Trình duyệt không cấp quyền clipboard.";}};
$("w").oninput=$("x").oninput=()=>{last=null;$("copy").disabled=true;$("copy-status").textContent="Bấm Tính lượng tử hóa để cập nhật kết quả.";};
$("calc").onclick=calculate;$("reset").onclick=()=>{$("w").value="-2, 0, 2, 0.1, -0.1, 1, -1";$("x").value="-128, 3, 4, 5, 6, 7, 8";calculate();};
$("selftest").onclick=()=>{try{const cases=[[[-2,0,2,.1,-.1,1,-1],[-128,3,4,5,6,7,8]],[[0,0,0],[1,2,3]],[[1,-1],[127,-128]]];for(const [w,x] of cases){const a=analyze(w,x),b=reference(w,x);if(a.dot!==b.dot||a.scale!==b.scale||String(a.packed)!==String(b.packed)||String(a.trits)!==String(b.trits))throw Error("Sai khác");}$("test-status").textContent=engine?"PASS · 3 mẫu WASM đối chiếu JavaScript":"PASS · 3 mẫu JS (chưa kiểm WASM)";}catch(e){$("test-status").textContent="FAIL · "+e.message;}};
await init();
if(location.hostname==="127.0.0.1"||location.hostname==="localhost"){
  try{
    const res=await fetch("/api/status",{cache:"no-store"}), data=await res.json();
    if(res.ok&&data.backend==="vibeasr"&&data.ready){$("status").textContent="Backend cục bộ đã cấu hình (chưa kiểm chứng nhận dạng).";$("asr").disabled=false;}
  }catch{}
}
$("asr").onclick=async()=>{
  const f=$("audio").files[0];if(!f||f.size>16*1024*1024){$("transcript").textContent="Chọn WAV hợp lệ, tối đa 16 MB.";return;}
  $("asr").disabled=true;$("transcript").textContent="Đang nhận dạng trên máy cục bộ…";
  try{const r=await fetch("/api/transcribe",{method:"POST",headers:{"Content-Type":"audio/wav","X-Elina-Request":"1"},body:f});const j=await r.json();if(!r.ok)throw Error(j.error);$("transcript").textContent=j.text||"(Văn bản rỗng)";if(typeof j.text==="string")window.dispatchEvent(new CustomEvent("elina-transcript",{detail:{text:j.text}}));}
  catch(e){$("transcript").textContent=e.message;}finally{$("asr").disabled=false;}
};
