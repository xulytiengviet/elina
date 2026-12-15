// ELINA Browser Speech SDK 0.4.0. No model or third-party SDK bundled.
export const VERSION="0.4.0";
export function capabilities(env=globalThis){
  return {recognition:!!(env.SpeechRecognition||env.webkitSpeechRecognition),tts:!!(env.speechSynthesis&&env.SpeechSynthesisUtterance),recording:!!(env.navigator?.mediaDevices?.getUserMedia&&env.MediaRecorder),audio:!!(env.AudioContext||env.webkitAudioContext)};
}
export class BrowserSpeech {
  constructor({language="vi-VN",env=globalThis}={}){this.language=language;this.env=env;this.active=null;}
  start({onResult=()=>{},onState=()=>{},onError=()=>{}}={}){
    if(this.active)throw Error("Recognition already active");
    const R=this.env.SpeechRecognition||this.env.webkitSpeechRecognition;if(!R)throw Error("SpeechRecognition unavailable");
    const rec=new R();rec.lang=this.language;rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=1;
    const finals=new Map();let failed=false;
    this.active=rec;
    rec.onstart=()=>onState("listening");
    rec.onresult=e=>{let interim=[];for(let i=0;i<e.results.length;i++){const v=e.results[i];const t=v[0]?.transcript||"";if(v.isFinal)finals.set(i,t);else interim.push(t);}onResult({text:[...finals.entries()].sort((a,b)=>a[0]-b[0]).map(v=>v[1].trim()).filter(Boolean).join(" "),interim:interim.join(" ").trim(),engine:"browser"});};
    rec.onerror=e=>{failed=true;onError(e.error||"unknown");};
    rec.onend=()=>{if(this.active===rec)this.active=null;onState(failed?"error":"ended");};
    try{rec.start();}catch(e){this.active=null;throw e;}
  }
  stop(){this.active?.stop();}
  abort(){this.active?.abort();}
  speak(text,{onEnd=()=>{},onError=()=>{}}={}){
    if(!capabilities(this.env).tts)throw Error("Speech synthesis unavailable");
    if(this.active)throw Error("Stop recognition before playback");
    if(!String(text).trim())throw Error("Empty text");
    const u=new this.env.SpeechSynthesisUtterance(String(text));u.lang=this.language;
    const voices=this.env.speechSynthesis.getVoices();const voice=voices.find(v=>v.lang.toLowerCase()===this.language.toLowerCase())||voices.find(v=>v.lang.toLowerCase().startsWith(this.language.split("-")[0].toLowerCase()+"-"));
    if(voice)u.voice=voice;u.onend=onEnd;u.onerror=onError;this.env.speechSynthesis.cancel();this.env.speechSynthesis.speak(u);
    return voice?.name||"browser default";
  }
  stopSpeaking(){this.env.speechSynthesis?.cancel();}
}
export class BrowserRecorder {
  constructor(env=globalThis){this.env=env;this.stream=null;this.rec=null;this.busy=false;}
  async start(){
    if(this.busy||this.rec)throw Error("Recorder busy");
    this.busy=true;
    try{
      if(!capabilities(this.env).recording)throw Error("MediaRecorder unavailable");
      this.stream=await this.env.navigator.mediaDevices.getUserMedia({audio:true});
      this.rec=new this.env.MediaRecorder(this.stream);this.chunks=[];
      this.rec.ondataavailable=e=>{if(e.data.size)this.chunks.push(e.data);};
      this.done=new Promise((resolve,reject)=>{this.rec.onstop=()=>resolve(new Blob(this.chunks,{type:this.rec.mimeType}));this.rec.onerror=e=>reject(e.error||Error("Recording error"));});
      this.done.catch(()=>{});
      this.rec.start();
    }catch(e){this.release();throw e;}finally{this.busy=false;}
  }
  async stop(){if(!this.rec)throw Error("No recording");try{if(this.rec.state!=="inactive")this.rec.stop();return await this.done;}finally{this.release();}}
  release(){this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.rec=null;}
}
// Browser decode + resample, bounded input/output. No FFmpeg download.
export async function toWav16(blob,env=globalThis){
  if(!(blob instanceof Blob)||!blob.size||blob.size>16*1024*1024)throw Error("Audio must be 1 byte–16 MiB");
  const AC=env.AudioContext||env.webkitAudioContext;const OC=env.OfflineAudioContext||env.webkitOfflineAudioContext;
  if(!AC||!OC)throw Error("Web Audio unavailable");
  const ctx=new AC();let decoded;
  try{decoded=await ctx.decodeAudioData(await blob.arrayBuffer());}finally{await ctx.close();}
  const n=Math.ceil(decoded.duration*16000);if(n<1||n>Math.floor((16*1024*1024-44)/2))throw Error("Decoded audio exceeds 16 MiB WAV limit");
  const off=new OC(1,n,16000);const src=off.createBufferSource();src.buffer=decoded;src.connect(off.destination);src.start();
  const mono=(await off.startRendering()).getChannelData(0);
  const buf=new ArrayBuffer(44+2*n),v=new DataView(buf);
  const tag=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
  tag(0,"RIFF");v.setUint32(4,36+2*n,true);tag(8,"WAVE");tag(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,"data");v.setUint32(40,2*n,true);
  for(let i=0;i<n;i++){const x=Math.max(-1,Math.min(1,mono[i]));v.setInt16(44+2*i,Math.round(x*(x<0?32768:32767)),true);}
  return new Blob([buf],{type:"audio/wav"});
}
export function gatewayURL(endpoint,origin=globalThis.location?.origin){
  const u=new URL(endpoint,origin);
  if(u.username||u.password||u.hash)throw Error("Invalid gateway URL");
  const loop=u.protocol==="http:"&&u.hostname==="127.0.0.1"&&u.origin===origin;
  if(u.protocol!=="https:"&&!loop)throw Error("Gateway must use HTTPS (same-origin loopback HTTP permitted)");
  return u;
}
export async function transcribeGateway(blob,{endpoint,consent=false,origin=globalThis.location?.origin,fetcher=globalThis.fetch,signal}={}){
  if(!consent)throw Error("Audio upload requires explicit consent");
  if(!(blob instanceof Blob)||blob.type!=="audio/wav"||!blob.size||blob.size>16*1024*1024)throw Error("Expected WAV up to 16 MiB");
  const url=gatewayURL(endpoint,origin);
  const r=await fetcher(url.href,{method:"POST",headers:{"Content-Type":"audio/wav","X-Elina-Request":"1"},body:blob,credentials:"omit",redirect:"error",signal});
  if(!r.ok)throw Error("Gateway HTTP "+r.status);
  const j=await r.json();if(typeof j.text!=="string")throw Error("Invalid gateway response");
  return {text:j.text,engine:typeof j.backend==="string"?j.backend:"gateway",streaming:false};
}
