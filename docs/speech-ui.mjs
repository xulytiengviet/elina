import {BrowserSpeech,BrowserRecorder,capabilities,toWav16,transcribeGateway,gatewayURL} from "./elina-speech.mjs";
import {createCvnssSpeech,createLiveEncoder} from "./cvnss-speech.mjs";
const $=id=>document.getElementById(id), speech=new BrowserSpeech(), recorder=new BrowserRecorder(), caps=capabilities();
let listening=false, recording=false, busy=false, playing=false, recorded=null, prefix="", lastError="";
let liveEncoder=null,cvn=null,cvnPrefix="",finalVi="",finalCvn="",sourcePair={original:"",encoded:"",language:"vi-VN"},sessionLanguage="vi-VN",playingPane="";
try{cvn=createCvnssSpeech(globalThis.CVNSSConverter);$("cvn-status").textContent="Converter "+cvn.version+" · sẵn sàng · nhúng sẵn";}catch(e){$("cvn-status").textContent=e.message;}
const join=(a,b)=>[a,b].filter(Boolean).join(" ");
const encode=(text,lang=sessionLanguage)=>cvn?cvn.encode(text,lang):"";
function pairFromText(text,lang=$("language").value){
  $("speech-text").value=text;$("cvn-text").value=encode(text,lang);
  sourcePair={original:text,encoded:$("cvn-text").value,language:lang};
}
function updateLive(r){
  const converted=liveEncoder.update(r.text,r.interim);
  finalVi=join(prefix,r.text);finalCvn=join(cvnPrefix,converted.final);
  $("speech-text").value=join(finalVi,r.interim);
  $("cvn-text").value=join(finalCvn,converted.interim);
  $("interim").textContent=r.interim?"Đang nhận dạng (tạm thời): "+r.interim:"";
}
window.addEventListener("elina-transcript",e=>{if(!listening&&!recording&&!playing&&typeof e.detail?.text==="string"){sessionLanguage=$("language").value;pairFromText(e.detail.text,sessionLanguage);}});

const state=t=>$("speech-status").textContent=t;
const sync=()=>{const locked=listening||busy||recording;$("speech-text").readOnly=locked;$("cvn-text").readOnly=locked||!cvn;for(const id of ["copy-speech","download-speech","clear-speech","cvn-copy","cvn-download","cvn-clear"])$(id).disabled=locked||(id.startsWith("cvn-")&&!cvn);$("cvn-speak").disabled=!cvn||!caps.tts||locked||playing;$("cvn-stop").disabled=!playing||playingPane!=="cvn";$("listen").disabled=!cvn||!caps.recognition||listening||recording||busy||playing;$("stop-listen").disabled=!listening;$("record").disabled=!caps.recording||recording||listening||busy||playing;$("stop-record").disabled=!recording||busy;$("speak").disabled=!caps.tts||listening||recording||busy||playing;$("stop-speak").disabled=!playing||playingPane!=="vi";$("gateway-send").disabled=busy||listening||recording||playing||!$("consent").checked||!$("gateway").value.trim()||!($("gateway-file").files[0]||recorded);};
$("speech-cap").textContent="STT: "+(caps.recognition?"Có API":"Không hỗ trợ")+" · TTS: "+(caps.tts?"Có API":"Không hỗ trợ")+" · Thu âm: "+(caps.recording?"Có API":"Không hỗ trợ");
state(caps.recognition?"Sẵn sàng dùng SpeechRecognition · có thể cần Internet":"Trình duyệt không hỗ trợ STT; dùng Chrome hoặc backend tùy chọn.");
const errors={"not-allowed":"Chưa cấp quyền microphone hoặc dịch vụ bị chặn.","service-not-allowed":"Dịch vụ nhận dạng bị chặn.","network":"Lỗi mạng/dịch vụ nhận dạng.","no-speech":"Không phát hiện tiếng nói.","audio-capture":"Không truy cập được microphone.","aborted":"Đã hủy nhận dạng."};
$("listen").onclick=()=>{if(!$("browser-consent").checked){state("Xác nhận sử dụng dịch vụ nhận dạng của trình duyệt trước khi bắt đầu.");return;}try{prefix=$("speech-text").value.trim();cvnPrefix=$("cvn-text").value.trim();finalVi=prefix;finalCvn=cvnPrefix;lastError="";sessionLanguage=$("language").value;liveEncoder=createLiveEncoder(cvn,sessionLanguage);speech.language=sessionLanguage;listening=true;sync();state("Đang yêu cầu microphone…");speech.start({onResult:updateLive,onState:s=>{if(s==="listening"){state("Đang nghe…");}else{listening=false;$("speech-text").value=finalVi;$("cvn-text").value=finalCvn;if(cvn&&encode(finalVi)===finalCvn)sourcePair={original:finalVi,encoded:finalCvn,language:sessionLanguage};else sourcePair={original:"",encoded:"",language:sessionLanguage};$("interim").textContent="";state(lastError||"Đã kết thúc. Bấm Bắt đầu để tiếp tục.");sync();}},onError:e=>{lastError=errors[e]||("Lỗi nhận dạng: "+e);state(lastError+" Có thể thu âm và gửi backend tùy chọn.");}});}catch(e){listening=false;state(e.message);sync();}};
$("stop-listen").onclick=()=>{try{speech.stop();}catch(e){state(e.message);}};
$("record").onclick=async()=>{busy=true;sync();try{await recorder.start();recorded=null;recording=true;state("Đang thu âm cục bộ…");}catch(e){state(e.message);}finally{busy=false;sync();}};
$("stop-record").onclick=async()=>{busy=true;sync();try{recorded=await recorder.stop();state("Đã thu "+recorded.size+" byte. Chưa gửi âm thanh đi đâu.");}catch(e){state(e.message);}finally{recording=false;busy=false;sync();}};
$("speak").onclick=()=>{try{speech.language=$("language").value;playing=true;playingPane="vi";sync();const end=()=>{playing=false;playingPane="";sync();};const voice=speech.speak($("speech-text").value,{onEnd:end,onError:()=>{end();state("Không phát được giọng đọc.");}});state("Đọc bằng "+voice);}catch(e){playing=false;state(e.message);sync();}};
const stopPlayback=()=>{speech.stopSpeaking();playing=false;playingPane="";sync();};
$("stop-speak").onclick=stopPlayback;
$("cvn-stop").onclick=stopPlayback;
$("cvn-speak").onclick=()=>{try{
  const text=cvn.reading($("cvn-text").value,{...sourcePair,language:sessionLanguage});
  speech.language=sessionLanguage;playing=true;playingPane="cvn";sync();
  const end=()=>{playing=false;playingPane="";sync();};
  const voice=speech.speak(text,{onEnd:end,onError:()=>{end();state("Không phát được giọng đọc CVNSS4.0.");}});
  state("Đọc CVNSS4.0 bằng "+voice);
}catch(e){playing=false;playingPane="";state(e.message);sync();}};
$("cvn-clear").onclick=()=>{$("cvn-text").value="";};
$("cvn-copy").onclick=async()=>{try{await navigator.clipboard.writeText($("cvn-text").value);state("Đã sao chép CVNSS4.0.");}catch{state("Không được cấp quyền clipboard.");}};
$("cvn-download").onclick=()=>{const u=URL.createObjectURL(new Blob([$("cvn-text").value],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download="elina-cvnss4.0.txt";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};

$("clear-speech").onclick=()=>{if(listening||busy||recording)return;$("speech-text").value="";$("interim").textContent="";};
$("copy-speech").onclick=async()=>{try{await navigator.clipboard.writeText($("speech-text").value);state("Đã sao chép văn bản.");}catch{state("Không được cấp quyền clipboard.");}};
$("download-speech").onclick=()=>{const u=URL.createObjectURL(new Blob([$("speech-text").value],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download="elina-transcript.txt";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
$("gateway").oninput=$("gateway-file").onchange=$("consent").onchange=sync;
$("gateway-send").onclick=async()=>{if(!$("consent").checked)return;busy=true;sync();try{const endpoint=gatewayURL($("gateway").value.trim()).href;const src=$("gateway-file").files[0]||recorded;state("Đang chuyển audio sang WAV 16 kHz…");const wav=await toWav16(src);state("Đang gửi tới "+new URL(endpoint).origin+"…");const result=await transcribeGateway(wav,{endpoint,consent:$("consent").checked,signal:AbortSignal.timeout(120000)});sessionLanguage=$("language").value;pairFromText(result.text,sessionLanguage);state("Hoàn thành · "+result.engine);}catch(e){state(e.message);}finally{busy=false;sync();}};
sync();
