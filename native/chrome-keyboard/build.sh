#!/bin/sh
# Builds build/chrome-keyboard/im-pistontv.so (x86_64) with gcc alone: GTK and GLib are only named as
# needed, through empty stand-ins, and Chrome's own copies are used when it loads.
set -eu
cd "$(dirname "$0")"
OUT=../../build/chrome-keyboard; STUBS=$(mktemp -d); trap 'rm -rf "$STUBS"' EXIT
mkdir -p "$OUT"
for lib in gtk-3 gdk-3 gobject-2.0 glib-2.0; do
  echo | gcc -shared -Wl,-soname,lib$lib.so.0 -x c - -o "$STUBS/lib$lib.so"
done
gcc -std=c11 -O2 -Wall -Wextra -Werror -fPIC -shared -s im-pistontv.c -o "$OUT/im-pistontv.so" \
  -L"$STUBS" -Wl,--no-as-needed -lgtk-3 -lgdk-3 -lgobject-2.0 -lglib-2.0
echo "$OUT/im-pistontv.so"
