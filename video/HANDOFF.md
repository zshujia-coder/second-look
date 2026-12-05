# Second Look film: handoff

**Composition:** `SecondLookFilm` (1920×1080, 30 fps), code in `~/Desktop/untitled folder/codepop/src/secondlook/`, registered in `codepop/src/Root.tsx`.
**Renders:** `video/out/secondlook_draft.mp4` (preview) and `video/out/secondlook_final.mp4` (motion-blurred final). Stills go to `video/out/sheets/`.
**Docs:** `SCRIPT.md` (words, timings, the meta.json field behind every number), `STORYBOARD.md` (frames), `EARTH_STUDIO.md` (the opening zoom).

Anything not dropped in yet plays as a labelled slate, so the film always renders end to end.

## The one command

```bash
bash ~/Desktop/pg-tax-checkup/video/tools/build.sh           # data → voice → sound → FINAL render  (~15–25 min)
bash ~/Desktop/pg-tax-checkup/video/tools/build.sh --draft   # same, fast preview
bash ~/Desktop/pg-tax-checkup/video/tools/build.sh --sheet   # same, only a 24-frame contact sheet
```

It re-reads `web/public/data/meta.json`. **It fails if a spoken number no longer holds**, or if the cut runs over 2:00.
At the end it prints the output's duration and size, because a Remotion failure can exit 0.

## What the owner records → exact file names

| # | what | drop it here | how |
|---|---|---|---|
| 1 | Google Earth Studio zoom, 9 s | `video/raw/earth/*.jpeg` (the frames themselves) | `EARTH_STUDIO.md` |
| 2 | ChatGPT + Google Drive plugin reading the state PDFs | `video/raw/openai/1_drive.mov` | `docs/OPENAI_RUNBOOK.md` Task 1 |
| 2b | the numbers it read | `verify/drive_answers.json` (template in `verify/check_drive_answers.py`) | drives the match table and its ticks |
| 3 | Codex re-implementing the ratio statistics, with the test passing | `video/raw/openai/2_codex_check.mov` | Task 2 |
| 3b | Codex's numbers | `video/raw/openai/codex_values.json`: `{"in_sample": {"cod": …, "prd": …, "prb": …}, "out_of_sample": {…}}` | drives the Codex table |
| 4 | "@Second Look check <address>" inside ChatGPT | `video/raw/openai/3_chatgpt_plugin.mov` | Task 3 |
| 5 | *optional* the owner's voice, one take of SCRIPT.md | `video/raw/vo_final.wav` | see below |

Recording tips (QuickTime → New Screen Recording, 1920×1080 or larger, **no cursor highlight**, dark mode):
* Keep each one under about 30 s of the useful part. The film plays about 9 s (Drive), 4 s (Codex) and 5 s (plugin).
* Zoom ChatGPT's text to 125%.
* *Optional* trims and camera pushes: `video/raw/openai/openai.json`, for example `{"drive": {"from": 12.5, "keys": [{"t": 2, "rect": [x, y, w, h], "zoom": 1.4}]}}`. Here `from` is the second of the recording the film starts at, `t` is seconds after that, and `rect` is pixels in the recording.

The match tables are computed, not typed. A row gets ✓ only if ChatGPT's or Codex's number equals meta.json; otherwise it gets an amber ✗.
The voice says "They match our pipeline" and "Both agree", so **if any row shows ✗, change that line before recording the final voice.**

## The voice

* The voice now is the **Kokoro draft** (`am_puck` at 1.22).
* To swap it: record SCRIPT.md in one take as `video/raw/vo_final.wav`, pausing briefly between beats. Then run build.sh. `tools/vo.py` transcribes the take with Whisper, finds each beat by its first words, cuts at the pauses, masters to −16 LUFS, and re-times every on-screen element to the new words.
* Alternative: one file per beat, `video/raw/vo/<beat>.wav` (open, stakes, reveal, search, comps, appeal, homestead, replicate, backtest, flag, chase, evidence, drive, codex, plugin, close).
* A slower read can push the cut past 2:00, and vo.py will stop. The Kokoro draft is 1:48.

## Site capture (waiting on the lead: "site ready")

```bash
cd ~/Desktop/pg-tax-checkup/web && npm run build && PORT=3417 npm start     # or use the deployed URL
SITE_URL=http://localhost:3417 node ~/Desktop/pg-tax-checkup/video/tools/capture.mjs
bash ~/Desktop/pg-tax-checkup/video/tools/build.sh
```

`capture.mjs` drives Chromium with Playwright: one eased cursor, real typing, real clicks, and real slider drags. The timing is scheduled on the voice, so **re-run the capture after the final voice is in.**
It writes `video/capture/main.mp4` (search → result → slider → comps → appeal) and `video/capture/evidence.mp4` (/evidence → /map), each with a `.json` of camera pushes and clicks.
The address defaults to the site's own "Try a real example" home. `--address="…"` overrides it.

## Credits on the end card

Data: Maryland SDAT open data, SDAT and DLS reports, IAAO, U.S. Census. "Opening imagery: Google Earth".
Music: "Investigations" by Kevin MacLeod (CC BY 4.0; the credit is required, and it is also in `codepop/public/secondlook_sound/manifest.json`).
Set the site URL and team names in `video/script/film.json` (`site_url`, `team`). They appear under the title.
