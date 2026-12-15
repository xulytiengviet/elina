#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
"${CLANG:-clang}" --target=wasm32 -O2 -ffreestanding -fno-builtin -nostdlib -Iwasm/include -Inative/include native/src/elina.c wasm/bridge.c -Wl,--no-entry -Wl,--export-memory -Wl,--export=elina_abi_version -Wl,--export=capacity -Wl,--export=weights_ptr -Wl,--export=activation_ptr -Wl,--export=trits_ptr -Wl,--export=packed_ptr -Wl,--export=result_scale -Wl,--export=result_dot -Wl,--export=analyze_row -Wl,--strip-all -o "${1:-docs/elina.wasm}"
