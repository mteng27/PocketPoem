#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../随身诗-Mac"
MODE="${1:-run}"
OUT="$PWD/dist/随身诗.app"
CONTENTS="$OUT/Contents"
ID=local.suishenshi.PocketPoem
EXE=PocketPoem
# Only restart our built copy of the app.
if [[ -f "$CONTENTS/MacOS/$EXE" ]]; then
  for pid in $(pgrep -x "$EXE" || true); do
    case "$(ps -p "$pid" -o command= || true)" in
      "$CONTENTS/MacOS/$EXE"*) kill -TERM "$pid" || true ;;
    esac
  done
fi
swift build -c release
mkdir -p "$CONTENTS"/{MacOS,Resources}
cp "$(swift build -c release --show-bin-path)/$EXE" "$CONTENTS/MacOS/$EXE"
# SwiftPM leaves absolute source paths in the debug map. Strip before signing.
if [[ "$MODE" != --debug ]]; then
  xcrun strip -S -no_code_signature_warning "$CONTENTS/MacOS/$EXE"
fi
node pack.mjs "$CONTENTS/Resources"
cp Render/OFL.txt "$CONTENTS/Resources/"
if [[ ! -e .build/Poem.icns || Icon.swift -nt .build/Poem.icns ]]; then
  swift Icon.swift .build/Poem.iconset
  iconutil -c icns .build/Poem.iconset -o .build/Poem.icns
fi
cp .build/Poem.icns "$CONTENTS/Resources/"
cat > "$CONTENTS/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>$ID</string>
<key>CFBundleExecutable</key><string>$EXE</string>
<key>CFBundleName</key><string>随身诗</string>
<key>CFBundleDisplayName</key><string>随身诗</string>
<key>CFBundleIconFile</key><string>Poem.icns</string>
<key>CFBundleVersion</key><string>3</string>
<key>CFBundleShortVersionString</key><string>1.2</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>NSPrincipalClass</key><string>NSApplication</string>
<key>LSUIElement</key><true/>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
/usr/bin/codesign --force --sign - "$OUT"
/usr/bin/codesign --verify --strict "$OUT"
case "$MODE" in
  run) /usr/bin/open -n "$OUT";;
  --verify) /usr/bin/open -n "$OUT"; sleep 2; pgrep -x "$EXE";;
  --check)
    mkdir -p .build/QA
    rm -f .build/QA/result.txt
    /usr/bin/open -n -W "$OUT" --args --check "$PWD/.build/QA"
    cat .build/QA/result.txt
    grep -q '^PASS$' .build/QA/result.txt ;;
  --debug) lldb -- "$CONTENTS/MacOS/$EXE";;
  --logs|--telemetry) /usr/bin/open -n "$OUT"; /usr/bin/log stream --info --style compact --predicate "process == \"$EXE\"";;
  *) echo "usage: $0 [run|--verify|--check|--debug|--logs|--telemetry]"; exit 2;;
esac
