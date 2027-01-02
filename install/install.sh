#!/bin/bash
# Gets the newest pistonTV, checks it and opens its setup window.
#   curl -fsSL https://raw.githubusercontent.com/hplant6/pistontv/main/install/install.sh | bash
# For SteamOS and Bazzite, in Desktop Mode. It changes nothing itself: the setup window asks first.
# Everything is inside main, so a download cut short runs nothing.
set -euo pipefail

main() {
  local api=${PISTONTV_API:-https://api.github.com/repos/hplant6/pistontv/releases/latest}
  local folder=${XDG_DOWNLOAD_DIR:-$HOME/Downloads} file part found version url sum
  say() { printf '\n  %s\n' "$*"; }
  stop() { say "$*"; exit 1; }

  [ "$(uname -s)" = Linux ] && [ "$(uname -m)" = x86_64 ] || stop "pistonTV runs on SteamOS, on a PC, a Steam Machine or a Steam Deck. This isn't one."
  [ "$(id -u)" != 0 ] || stop "Run this as yourself, without sudo."
  for tool in curl python3 sha256sum; do command -v "$tool" >/dev/null || stop "This needs $tool, which isn't here."; done

  say "Looking for the newest pistonTV…"
  found=$(curl -fsL --retry 2 "$api" | python3 -I -c '
import json, sys
release = json.load(sys.stdin)
asset = next(a for a in release["assets"] if a["name"] == "vaporTV.AppImage")
kind, value = asset["digest"].split(":")
assert kind == "sha256" and len(value) == 64
print(release["tag_name"].lstrip("v"), asset["browser_download_url"], value)' 2>/dev/null) || stop "Couldn't reach GitHub. Check the internet connection and try again."
  read -r version url sum <<<"$found"

  mkdir -p "$folder"
  file=$folder/vaporTV.AppImage
  part=$file.part
  trap "rm -f '$part'" EXIT
  say "Downloading pistonTV $version…"
  curl -fL --retry 2 --progress-bar -o "$part" "$url" || stop "The download stopped. Try again."
  echo "$sum  $part" | sha256sum --check --status || stop "The download isn't right, so it wasn't kept. Try again."
  chmod +x "$part"
  mv -f "$part" "$file"

  say "Opening the setup window…"
  setsid "$file" --setup </dev/null >/dev/null 2>&1 &
  say "Done. Choose what you want in the pistonTV window, then click Install."
}

main "$@"
