#!/bin/bash
# Package the current verified build. Requires dmgbuild and the Xcode tools.
set -euo pipefail
cd "$(dirname "$0")/.."
export APP="$PWD/随身诗-Mac/dist/随身诗.app"
version="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$APP/Contents/Info.plist")"
out="$PWD/随身诗-$version-Mac.dmg"
if [[ -e "$out" ]];then echo "保留已有文件 $out";exit 1;fi
codesign --verify --strict --deep "$APP"
export T="$(mktemp -d /tmp/poem-install.XXXXXXXX)"
settings="$PWD/随身诗-Mac/Packaging"
(
  cd "$T"
  swift "$settings/Installer.swift"
  dmgbuild -s "$settings/dmg.py" '安装随身诗' "$T/Installer.dmg"
)
hdiutil verify "$T/Installer.dmg" >/dev/null
mkdir -p "$T/mount" "$T/staged" "$T/check"
hdiutil attach "$T/Installer.dmg" -nobrowse -readonly -mountpoint "$T/mount"
trap 'hdiutil detach "$T/mount" >/dev/null' EXIT
test "$(readlink "$T/mount/Applications")" = "/Applications"
ditto "$T/mount/随身诗.app" "$T/staged/随身诗.app"
codesign --verify --strict --deep "$T/staged/随身诗.app"
diff -r "$APP/Contents" "$T/staged/随身诗.app/Contents"
hdiutil detach "$T/mount"
trap - EXIT
open -n -W "$T/staged/随身诗.app" --args --check "$T/check"
tail -7 "$T/check/result.txt"
grep -qx 'PASS' "$T/check/result.txt"
cp -n "$T/Installer.dmg" "$out"
cmp "$T/Installer.dmg" "$out"
echo "$out"
echo "$T"
