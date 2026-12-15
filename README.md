# ELINA Trit ASR / SDK v0.4.1 — experimental
Vietnamese ASR research, Long Ngo. Not a released or benchmark-certified model.
## Components
* Independent C99 trit reference library: absmean per row, threshold 0.5 scale, four trits per byte, int8 activation / int64 accumulation; not compatible with GGML I2_S byte layout. No claim this library accelerates ASR yet.
* Actual speech inference: pinned Microsoft VibeASR.cpp, which uses BitNet I2_S in its decoder and I8_S in the VAE. The WinForms UI invokes its native CLI, not a Python server. The upstream backend is not MSVC-compatible; build with MinGW-w64 on Windows x64 or GCC/Clang on Linux.
* Benchmark: pinned upstream vi-asr-bench; unchanged scoring, full/digit_free, official tables, no streaming claim. Model is upstream VibeVoice-ASR-BitNet, not a quantized Eliana checkpoint.
## Build the C ABI
```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
ctest --test-dir build -C Release --output-on-failure
```
On Windows MSVC use -A x64 or -A Win32. Build UI with dotnet publish winforms/Elina.csproj -c Release -r win-x64 --self-contained false; place matching elina.dll beside app. x86 UI/ABI is not proof of x86 backend support.
## Build real ASR
```sh
python scripts/setup_upstream.py vibeasr
cmake -S external/vibeasr -B external/vibeasr/build -DCMAKE_BUILD_TYPE=Release
cmake --build external/vibeasr/build --target asr_infer -j
```
On Windows use -G "MinGW Makefiles" and GCC/G++ per upstream README. Download official GGUF from https://huggingface.co/microsoft/VibeVoice-ASR-BitNet (record exact revision and SHA256; model license applies independently). Use files vibeasr-vae-encoder-i8_s.gguf and vibeasr-lm-i2_s-embed-q6_k.gguf. Backend build/runtime not verified by this initial commit. BitNet upstream source can also be checked out for kernel comparison: python scripts/setup_upstream.py bitnet.
## Reproducible evaluation (Python 3.12)
```sh
python scripts/setup_upstream.py benchmark
cd external/benchmark
python -m pip install -e ".[data,dev]"
python scripts/compute_frozen_hash.py --check
python -m pytest
python scripts/download_test_sets.py --suite vi-asr-dev
cd ../..
python benchmark/run.py --suite vi-asr-dev --bin /path/asr_infer --vae /path/vae.gguf --lm /path/lm.gguf --root /path/data --results /path/dev-results
```
Use separate result roots for dev and test. After freezing config on dev only, download test with the same upstream script and suite vi-asr; run the same benchmark command with --suite vi-asr --allow-test and a new results directory. Some datasets require individual access consent. Keep private-hyps private. Publish only permitted hypothesis files, generated error counts, leaderboard, run hashes and timing. Never publish restricted audio or reference texts. Baseline scores are upstream reports, not ELINA measurements.
## Acceptance
- [ ] Native tests pass on Windows x64/x86 and Linux; validate WinForms manually.
- [ ] Pinned backend builds and transcribes Vietnamese audio correctly on Windows x64; audit model revisions and actual I2_S tensors.
- [ ] All 14 test sets scored with official harness, complete group A/B, both metrics; publish reproducible tables and permitted raw outputs.
- [ ] Record actual CPU/RAM, RTF including loading and steady state, model size, peak RSS and comparison to same-model FP16; no fabricated numbers.
- [ ] If aiming at fast/streaming category, develop a <=400M native model and pass upstream streaming probe; current backend is outside that class.
- [ ] Independent rerun. Do not claim successful acceptance before evidence exists.
## Upstream
[BitNet (MIT)](https://github.com/microsoft/BitNet), [VibeASR.cpp (MIT)](https://github.com/microsoft/VibeASR.cpp), [vi-asr-bench (Apache-2.0)](https://github.com/nhathoang0110/vi-asr-bench). Their code is retrieved separately at pinned commits and retains upstream notices. This repository has no redistributed model weights or test audio.

## SDK v0.4.1
[SDK integration guide](sdk/README.md) · [Demo source](docs/index.html). Run `python sdk/local_demo.py` and open the displayed loopback URL. Enable native ASR using `--bin`, `--vae`, `--lm`. For public static hosting configure GitHub Pages from main `/docs` or use the supplied Pages workflow (GitHub Actions source). Static demo runs trit math only; no model download or online ASR. See Actions for actual test status.

## Demo UI v0.2.1
Minimal neon dark UI, responsive navigation and JSON copy. Public URL after Pages activation: https://xulytiengviet.github.io/elina/. ABI stays 1.0; no model accuracy changes.

## Browser SDK v0.4.1
Public Trit Lab: https://xulytiengviet.github.io/elina/. `docs/elina.wasm` is built from `native/src/elina.c` using `wasm/build.sh`; `docs/elina-wasm.mjs` is the JS binding. No browser speech model is included. See `sdk/tests/test_wasm.mjs` and `test_browser.mjs` for reproducibility.

## GitHub Pages entry point
Both `main / (root)` and `main /docs` serve the Neon Trit Lab. Root `index.html` mirrors `docs/index.html` with asset paths prefixed `./docs/`. The Pages workflow also publishes `docs/`. Do not use README as the entry page. Browser CI tests both routes on Ubuntu 24.04.

## Browser-first UltraLight v0.4
Chrome SpeechRecognition is the primary microphone engine, requires browser service availability and explicit consent. Native speechSynthesis, MediaRecorder, Web Audio resampling, TXT export and optional HTTPS gateway are included. No mandatory local model, DLL, FFmpeg or key. No automatic re-upload on browser failure. VibeASR local bridge remains optional. Browser recognition is not ELINA's own ASR model and WER is unmeasured.

## Dual transcript v0.4.1
Live CVNSS4.0 above Vietnamese Unicode, separate edit/read/stop/copy/TXT/clear controls. Bundled original converter v5.0.0-audit-safe, Git blob 1d9d336bf19d8aa59807761cf02f99f35718748e, SHA256 8137cdf0949444f5e7cec215befc9391d768701c9dafc5f93adcf3d0e58ba708. Vietnamese TTS uses original source when matching, canonical decode for edited codes. English/Japanese pass through. No model download. The converter has many-to-one mappings.

## v0.4.2 — preloaded real-time CVNSS4.0
Both HTML entry points embed the unmodified converter in the head. No separate converter request and no model download. The microphone button becomes available only after the synchronous converter smoke check. Full audit runs in CI, not the speech event path. Final text is cached incrementally; interim revisions are converted synchronously on each speech event. The source converter stays available as a separate SDK file for integrators. Browser service latency is not controlled by ELINA.
