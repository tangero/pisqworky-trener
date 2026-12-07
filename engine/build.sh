#!/usr/bin/env bash
# Sestaví engine Rapfi do WebAssembly pro prohlížeč (jednovláknová verze se SIMD).
# Výsledek se kopíruje do public/engine/ a je součástí repozitáře, aby nasazení
# nepotřebovalo Emscripten. Zdroj: https://github.com/dhbloo/rapfi (GPL-3.0),
# váhy: https://github.com/dhbloo/rapfi-networks (CC0-1.0).
#
# Požadavky: emcc (Emscripten), cmake, git.  macOS: brew install cmake emscripten
set -euo pipefail

RAPFI_REF="1387d11312190ec66665d361ff07a7c70221b78a"
NETWORKS_REF="7eeb19b55219a48138756293f92211a1539bab4d"

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
WORK="$HERE/.build"
OUT="$ROOT/public/engine"

mkdir -p "$WORK"
if [ ! -d "$WORK/rapfi/.git" ]; then
  git init -q "$WORK/rapfi"
  git -C "$WORK/rapfi" remote add origin https://github.com/dhbloo/rapfi.git
fi
git -C "$WORK/rapfi" fetch --depth 1 origin "$RAPFI_REF"
git -C "$WORK/rapfi" checkout -q FETCH_HEAD

# Záplata: searchoutput.h používá std::vector bez #include <vector>
# (s novějším libc++ z Emscriptenu to neprojde).
HDR="$WORK/rapfi/Rapfi/search/searchoutput.h"
grep -q '#include <vector>' "$HDR" || sed -i.bak 's|^#pragma once|#pragma once\
#include <vector>|' "$HDR"

# Closure compiler potřebuje Javu; bez něj je JS lepidlo jen o něco větší.
sed -i.bak 's|"--closure=1 "|"--closure=0 "|' "$WORK/rapfi/Rapfi/CMakeLists.txt"

NET="$WORK/rapfi/Networks"
if [ ! -d "$NET/.git" ]; then
  rm -rf "$NET"
  git init -q "$NET"
  git -C "$NET" remote add origin https://github.com/dhbloo/rapfi-networks.git
fi
git -C "$NET" fetch --depth 1 origin "$NETWORKS_REF"
git -C "$NET" checkout -q FETCH_HEAD

# Vlastní konfigurace a jen potřebné váhy (pravidlo „přesně pět“, deska 15×15).
cp "$HERE/config.toml" "$NET/trener-config.toml"
cat > "$NET/wasm_preloads.txt" <<'EOF'
trener-config.toml@config.toml
classical/model210901.bin@model210901.bin
mix9svq/mix9svqstandard_bs15.bin.lz4@mix9svqstandard_bs15.bin.lz4
EOF

BUILD="$WORK/build-single-simd"
emcmake cmake -S "$WORK/rapfi/Rapfi" -B "$BUILD" \
  -DCMAKE_BUILD_TYPE=Release \
  -DNO_MULTI_THREADING=ON \
  -DNO_COMMAND_MODULES=ON \
  -DUSE_WASM_SIMD=ON
cmake --build "$BUILD" -j"$(sysctl -n hw.ncpu 2>/dev/null || nproc)"

mkdir -p "$OUT"
cp "$BUILD/rapfi-single-simd128.js" "$BUILD/rapfi-single-simd128.wasm" "$BUILD/rapfi-single-simd128.data" "$OUT/" 2>/dev/null \
  || cp "$BUILD"/rapfi-single-simd128.* "$BUILD"/*.data "$OUT/"
echo "Hotovo: $(ls -la "$OUT")"
