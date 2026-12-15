# ELINA SDK v0.3.0 (experimental)
## Capability boundary
Trit SDK performs actual absmean quantization, unpack and integer dot product. The browser module is a JS reference with float32 rounding and BigInt accumulation, not the C DLL or WASM. ASR is an optional local adapter around the pinned Microsoft VibeASR CLI; the SDK's own trit operators are not yet part of ASR inference. No WER or streaming claim. Model and data licenses apply separately.
## C/C++
Build and install using cmake -S . -B build; cmake --build build --config Release; cmake --install build --config Release --prefix dist. Link elina (C ABI) and include elina.h. Windows DLL architecture must match process. See c/example.c. CMake consumer: find_package(Elina CONFIG REQUIRED); target_link_libraries(your_target PRIVATE Elina::elina). Use -DCMAKE_PREFIX_PATH=/path/to/dist.
## Python
Add sdk/python to PYTHONPATH. Example:
```python
from elina_sdk import Trit, Asr
t = Trit("path/to/elina.dll")
p, scale = t.quantize([-2,0,2])
print(t.unpack(p,3), t.dot_i8(p,[5,6,7])*scale)
asr = Asr("asr_infer.exe","vae.gguf","lm.gguf",threads=4)
print(asr.transcribe_wav("input.wav"))
```
Linux: use libelina.so. ASR requires real upstream CLI and compatible models; input WAV PCM16 mono 16 kHz. Offline only.
## C# / WinForms
Copy csharp/ElinaSdk.cs into your project and matching elina.dll beside the executable. Call Elina.Trit.Quantize, Unpack and DotI8. For ASR reuse the native process wrapper in winforms/Program.cs, or the Python local bridge for a local web UI. The C# SDK currently exposes trit only, not a C ABI ASR session.
## Browser
Copy docs/elina.mjs to an ES module project. import { analyze } from "./elina.mjs"; analyze([-2,0,2],[5,6,7]); dot is BigInt (convert to string before JSON serialization). Run python sdk/local_demo.py for the demo without ASR. To enable real inference, supply --bin, --vae, --lm. The local bridge binds 127.0.0.1 only, accepts PCM16 mono 16 kHz WAV up to 16 MB, serializes requests. Never expose to the public internet. The static site cannot execute Windows DLL or infer speech.
## Uses
Ternary numerical research, matrix row experiments, comparing quantization error, offline file transcription prototypes with backend, benchmark integration. Not yet production dictation, live subtitles, streaming assistant, or medical transcription.
## Evaluation
Advantages: portable ABI, compact payload, no network dependency for trit demo, transparent calculations, independent benchmark approach. Limitations: scalar loops, row-scale overhead, format incompatible with I2_S, no model-specific QAT, per-file model reload, no proven WER, no full x86 backend, no installer. CI validates math and bindings, not speech accuracy.

## WebAssembly C99
`import {createElinaWasm} from './elina-wasm.mjs'; const sdk=await createElinaWasm(); sdk.analyze([-2,0,2],[5,6,7]);` Host both elina-wasm.mjs and elina.wasm together. Rebuild with `sh wasm/build.sh` (clang + wasm-ld). Native row capacity 100000. JS reference remains available as fallback; no ASR model inside WASM.

## Browser Speech SDK v0.4
Import `BrowserSpeech`, `BrowserRecorder`, `toWav16`, `transcribeGateway`, `capabilities` from `docs/elina-speech.mjs`. `new BrowserSpeech({language:'vi-VN'}).start({onResult:r=>console.log(r.text,r.interim),onError:console.error})` from a user gesture after disclosure/consent. Call stop() to end. Browser may send audio to its speech service. For optional gateway use `transcribeGateway(await toWav16(file),{endpoint,consent:true})` after explicit user approval. Contract: POST raw audio/wav PCM16 mono 16kHz, X-Elina-Request: 1, JSON {text,backend}; HTTPS and exact-origin CORS for public site; credentials omitted; no provider secret in frontend. Implement auth, quota and retention on gateway before public exposure. No actual cloud endpoint supplied. Browser errors do not silently trigger upload. See tests; real microphone/cloud quality requires manual testing.

## CVNSS4.0 dual transcript
Load `docs/cvnss-converter.js` as a classic script, then `createCvnssSpeech(globalThis.CVNSSConverter)` from `docs/cvnss-speech.mjs`. `encode(text,'vi-VN')` uses the exact provided converter fromCqn(...).cvss. `reading(code,{original,encoded,language})` preserves original when matched; edited codes use canonical decoding, which is not universally reversible. User edits and clear are separate after stopping speech. Both panes display tentative and final results; tentative text is discarded on session end. Non-Vietnamese input passes through.

## v0.4.2 low-latency mode
`createLiveEncoder(sdk,language).update(finalText,interimText)` returns `{final,interim}` synchronously, caching stable finalized prefixes. Start a new instance per recognition session. The website embeds the exact converter in both entry points; do not edit that embedded code separately. CI verifies exact source equality and tests browser operation with separate converter network requests blocked.
