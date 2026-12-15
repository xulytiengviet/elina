// Keep the original transcript and encoded view separate; never silently reverse the original.
export function createCvnssSpeech(converter){
  if(!converter||converter.VERSION!=="5.0.0-audit-safe"||typeof converter.fromCqn!=="function"||converter.fromCqn("tôi yêu việt").cvss!=="toiy iwy vidf")throw Error("CVNSS4.0 converter unavailable or failed audit");
  const isVi=lang=>/^vi(?:-|$)/i.test(lang);
  return {
    encode(text,lang="vi-VN"){return isVi(lang)?converter.fromCqn(String(text)).cvss:String(text);},
    reading(code,{original="",encoded="",language="vi-VN"}={}){
      if(!isVi(language))return String(code);
      if(code===encoded&&original)return original;
      return converter.fromCvss(String(code)).cqn;
    },version:converter.VERSION
  };
}

// Session-local cache: append only finalized text at a known whitespace boundary.
// A changed prefix (or language) always falls back to a full conversion.
export function createLiveEncoder(sdk,language="vi-VN"){
  let previous="",encoded="",priorInterim="",encodedInterim="";
  return {update(finalText,interimText){
    const f=String(finalText),i=String(interimText);
    if(f!==previous){
      if(previous&&f.startsWith(previous+" "))encoded+=" "+sdk.encode(f.slice(previous.length+1),language);
      else encoded=sdk.encode(f,language);
      previous=f;
    }
    if(i!==priorInterim){encodedInterim=sdk.encode(i,language);priorInterim=i;}
    return {final:encoded,interim:encodedInterim};
  }};
}
