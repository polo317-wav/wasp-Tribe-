#!/bin/sh
# Builds machine.wasm. Needs clang with the wasm32 target and wasm-ld (LLVM 14 or newer).
cd "$(dirname "$0")" && ${CC:-clang} --target=wasm32 -O3 -mbulk-memory -mnontrapping-fptoint -nostdlib -ffreestanding -fno-builtin-memset \
  -Wall -Wextra -Wl,--no-entry -Wl,--strip-all -o machine.wasm cpu.c machine.c
