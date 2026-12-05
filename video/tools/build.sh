#!/bin/bash
# THE ONE COMMAND — rebuild Second Look's film from whatever is in video/raw/ and render it.
#   bash ~/Desktop/pg-tax-checkup/video/tools/build.sh            # data → voice → sound → final render (out/secondlook_final.mp4)
#   bash ~/Desktop/pg-tax-checkup/video/tools/build.sh --draft    # same, quick 30 fps draft (out/secondlook_draft.mp4)
#   bash ~/Desktop/pg-tax-checkup/video/tools/build.sh --sheet    # same, but only a 24-still contact sheet (out/sheets/sheet.jpg)
# Voice: raw/vo_final.wav (one take of SCRIPT.md) > raw/vo/<beat>.wav > Kokoro draft. Everything else: HANDOFF.md.
set -euo pipefail
VIDEO="$HOME/Desktop/pg-tax-checkup/video"
CODEPOP="$HOME/Desktop/untitled folder/codepop"
PY="$HOME/Desktop/untitled folder/.venv/bin/python"
export PATH="/Users/shugga/.nvm/versions/node/v24.16.0/bin:/opt/homebrew/bin:$PATH"
MODE="${1:---final}"

echo "── 1/4 data (meta.json, points, PDFs, checks, media)"; "$PY" "$VIDEO/tools/data.py"
echo "── 2/4 voice + timeline";                            "$PY" "$VIDEO/tools/vo.py"
echo "── 3/4 sound (house_butter, Investigations)"
( cd "$CODEPOP" && "$PY" scripts/soundtrack.py secondlook --palette=house_butter --loop | tail -3 )
rm -rf "$VIDEO/public/secondlook_sound" && cp -R "$CODEPOP/public/secondlook_sound" "$VIDEO/public/"
cp "$CODEPOP/public/secondlook_sound/manifest.json" "$CODEPOP/src/secondlook/data/sound.json"

echo "── 4/4 render"
cd "$CODEPOP"
case "$MODE" in
  --sheet) node "$VIDEO/tools/sheet.mjs" ;;
  --draft) nice -n 10 node "$VIDEO/tools/render.mjs" --draft ;;
  *)       nice -n 10 node "$VIDEO/tools/render.mjs" --final ;;
esac
ls -la "$VIDEO/out/"*.mp4 2>/dev/null || true
