#!/bin/bash
# THE ONE COMMAND — rebuild Second Look's film from whatever is in video/raw/ and render it.
#   bash ~/Desktop/pg-tax-checkup/video/tools/build.sh            # data → voice → sound → final render (out/secondlook_v3.mp4)
#   bash ~/Desktop/pg-tax-checkup/video/tools/build.sh --draft    # same, quick 30 fps draft (out/secondlook_v3_draft.mp4)
#   bash ~/Desktop/pg-tax-checkup/video/tools/build.sh --sheet    # same, but only a 24-still contact sheet (out/sheets/sheet.jpg)
# v2 (2026-12-05): the globe imagery, the backtest + replicate points (pipeline venv: they re-run pipeline/model.py and assert every
# number against meta.json), then data → voice → sound → render. Each data step is cached; pass --force to the script to redo it.
# Voice (v3): raw/vo/<beat>.wav + raw/cam/<beat>.mp4 from the recorder (video/recorder, http://localhost:4500) per beat, Kokoro for any
# beat without a take; the webcam clips become the bottom-left narrator. raw/vo_final.wav is used only if there are no per-beat takes. Everything else: HANDOFF.md.
set -euo pipefail
VIDEO="$HOME/Desktop/pg-tax-checkup/video"
CODEPOP="$HOME/Desktop/untitled folder/codepop"
PY="$HOME/Desktop/untitled folder/.venv/bin/python"
export PATH="/Users/shugga/.nvm/versions/node/v24.16.0/bin:/opt/homebrew/bin:$PATH"
MODE="${1:---final}"

PIPE_PY="$HOME/Desktop/pg-tax-checkup/pipeline/.venv/bin/python"
echo "── 1/4 data: globe imagery, backtest + replicate points, meta.json, PDFs, checks, media"
"$PY" -I "$VIDEO/tools/globe.py"
"$PIPE_PY" "$VIDEO/tools/backtest_points.py"
"$PIPE_PY" "$VIDEO/tools/replicate_points.py"
"$PY" "$VIDEO/tools/data.py"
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
