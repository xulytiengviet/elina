// Keep the original transcript and encoded view separate; never silently reverse the original.
export function createCvnssSpeech(converter){
  if(!converter||converter.VERSION!=="5.0.0-audit-safe"||!converter.selfTest().ok)throw Error("CVNSS4.0 converter unavailable or failed audit");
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
