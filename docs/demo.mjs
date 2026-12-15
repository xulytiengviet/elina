import {analyze} from "./elina.mjs";
const $=id=>document.getElementById(id);
function parse(s){
  const parts=s.trim().split(/[\s,;]+/);if(parts.length>100000||parts.some(v=>v===""||!Number.isFinite(Number(v))))throw Error("Nhập dãy số hữu hạn, tối đa 100.000 phần tử.");
  return parts.map(Number);
}
function calculate(){
  $("error").textContent="";$("metrics").replaceChildren();$("detail").textContent="";
  try{
    const w=parse($("w").value), x=parse($("x").value), r=analyze(w,x);
    for(const [label,val] of [["Scale",r.scale.toPrecision(7)],["Dot INT64",r.dot.toString()],["Tích FP32 tham chiếu",r.exact.toFixed(5)],["Tích xấp xỉ",r.estimate.toFixed(5)],["MSE trọng số",r.mse.toPrecision(6)],["Payload FP32 → Trit",w.length*4+" → "+r.packed.length+" B (chưa tính scale)"]]){
      const d=document.createElement("div");d.className="metric";d.textContent=label;const b=document.createElement("b");b.textContent=val;d.append(b);$("metrics").append(d);
    }
    $("detail").textContent="Trit: "+Array.from(r.trits).join(" ")+"\nHEX: "+Array.from(r.packed,v=>v.toString(16).padStart(2,"0")).join(" ");
  }catch(e){$("error").textContent=e.message;}
}
$("calc").onclick=calculate;$("reset").onclick=()=>{$("w").value="-2, 0, 2, 0.1, -0.1, 1, -1";$("x").value="-128, 3, 4, 5, 6, 7, 8";calculate();};calculate();
if(location.hostname==="127.0.0.1"||location.hostname==="localhost"){
  try{
    const res=await fetch("/api/status",{cache:"no-store"}), data=await res.json();
    if(res.ok&&data.backend==="vibeasr"&&data.ready){$("status").textContent="Backend cục bộ đã cấu hình (chưa kiểm chứng nhận dạng).";$("asr").disabled=false;}
  }catch{}
}
$("asr").onclick=async()=>{
  const f=$("audio").files[0];if(!f||f.size>16*1024*1024){$("transcript").textContent="Chọn WAV hợp lệ, tối đa 16 MB.";return;}
  $("asr").disabled=true;$("transcript").textContent="Đang nhận dạng trên máy cục bộ…";
  try{const r=await fetch("/api/transcribe",{method:"POST",headers:{"Content-Type":"audio/wav","X-Elina-Request":"1"},body:f});const j=await r.json();if(!r.ok)throw Error(j.error);$("transcript").textContent=j.text||"(Văn bản rỗng)";}
  catch(e){$("transcript").textContent=e.message;}finally{$("asr").disabled=false;}
};
