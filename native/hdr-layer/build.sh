#!/usr/bin/env bash
# Builds build/hdr-layer/libplainqueues.so, the small Vulkan layer HDR films need (see plainqueues.c and
# src/main/media/hdr.ts). Needs gcc and Vulkan-Headers: native/hdr-layer/build.sh <its include folder>
set -euo pipefail
cd "$(dirname "$0")"
gcc -O2 -Wall -Wextra -Werror -shared -fPIC -fvisibility=hidden -s -Wl,--build-id=none ${1:+-I"$1"} plainqueues.c -o ../../build/hdr-layer/libplainqueues.so
