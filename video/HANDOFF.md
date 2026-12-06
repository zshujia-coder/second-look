# Second Look film: handoff (v3, 2026-12-05 late)

**Composition:** `SecondLookFilm` (1920×1080, 30 fps). The id is unchanged, but it now renders **v2**: `codepop/src/secondlook/v2/Film2.tsx`, registered via `src/secondlook/register.tsx`. v1 is kept in `src/secondlook/Film.tsx`.

**Renders:**
- `video/out/secondlook_v3.mp4`: the final (v2 kept as `secondlook_v2.mp4`), with motion blur (4 sub-frames over a 180° shutter), mastered with two-pass loudnorm to −14 LUFS, TP ≤ −1.
- `video/out/secondlook_v3_draft.mp4`: the plain 30 fps draft (Kokoro voice).
- Stills: `video/out/sheets/` (`v2_stills.jpg` = 24 film stills with KHABIB/MESSI3 reference frames under them).

**Docs:**
- `SCRIPT.md`: the words, and the check behind every number.
- `STORYBOARD.md`: what is on screen, and the word each element lands on.
- `CHECKLIST.md`: the per-scene rules, and what is still open.

**How it was built:** the reelgorithm process (owner, 2026-12-05).
- The house kit on a 16:9 frame. The kit additions are additive only: `kit/wide.tsx`, `kit/asciiGrid.tsx`, and LeadLab `fw/fh`.
- The logo ramp, GREY, and the white diamond.
- The globe hook on the house pixel field, the model drawn in ASCII, and Investigations on house_butter.

## The one command

```bash
bash ~/Desktop/pg-tax-checkup/video/tools/build.sh           # data → voice → sound → FINAL render → out/secondlook_v3.mp4
bash ~/Desktop/pg-tax-checkup/video/tools/build.sh --draft   # same, 30 fps draft → out/secondlook_v3_draft.mp4
bash ~/Desktop/pg-tax-checkup/video/tools/build.sh --sheet   # same, a 24-still sheet
```

The steps, in order (each data step is cached; pass `--force` to a script to redo it):

1. `globe.py` builds the imagery and the county outline.
2. `backtest_points.py` and `replicate_points.py` run on the pipeline venv. They re-run `pipeline/model.py` and the replication, and **assert every number against meta.json**.
3. `data.py` checks 15 spoken claims. It fails on a broken claim, and prints PENDING for the two OpenAI lines until their answers exist.
4. `vo.py` writes the voice and the timeline (hard cap 2:00).
5. `soundtrack.py secondlook --palette=house_butter` builds the sound.
6. `render.mjs` renders (nice 10, concurrency 6, one at a time, `gl=angle` for the three.js globe). It checks the output's duration, size and audio, because a Remotion failure can exit 0.

## v3 (11 PM round): new script, the narrator, Shrub's ChatGPT work

- **Script:** the lead's v3, 294 words, in `script/beats.json`. `data.py` checks 23 spoken claims against meta.json and the ChatGPT-app evidence.
- **Voice + webcam:** record each beat at http://localhost:4500 (`video/recorder`). It writes `raw/vo/<beat>.wav` and `raw/cam/<beat>.mp4` with the same trim.
  - `vo.py` uses each take as is: filtered and levelled, never trimmed or time-stretched, so the clip stays in sync. Beats without a take fall back to Kokoro.
  - The clip plays bottom-left, 320×180, mirrored, in a house frame, from the beat's voice start. It is hidden on beats without a clip.
  - While the narrator is on screen, the key row and source line centre in the space to its right, and the site window moves to x 440.
- **OpenAI beats:** every figure is read from `~/Desktop/pg-tax-checkup-final` (`chatgpt-app/evidence/*`, `docs/CODEX_INTEGRATION_REPORT.md`) by `data.py`, then written to `data/openai.json`. Set `SL_EVIDENCE_ROOT` if that worktree moves.
  - **openai:** the Codex build (branch, endpoint, tools, model).
  - **drive:** the real prompts, house number blurred, plus 1,364 → 1,100 sq ft.
  - **codex:** the before → after ranges, $443,500 → $417,300, with the 12/12 parity table.
  - **plugin:** the limits over the two real card captures; the comparable sale's address is blurred.
  - A recording at `raw/openai/{0_chatgpt_build,1_drive,2_codex_check,3_chatgpt_plugin}.mov` replaces each window's replica.
- **Team names:** `script/film.json` → `team`. The close card still shows "team: TODO".

## Site capture: FROZEN until the lead says the site is final

The site is being redesigned. Do **not** re-run the capture until the lead says so; the film uses the existing `video/capture/main.mp4` (live site, 2026-12-05).

When the lead says the site is final, run:

```bash
node ~/Desktop/pg-tax-checkup/video/tools/capture.mjs     # live site, real typing/clicks/slider, numbers blurred, timed on the voice
bash ~/Desktop/pg-tax-checkup/video/tools/build.sh
```

- The capture timing follows the voice, so re-capture after the final voice is in.
- Selectors are the accessible names. Any change is listed in `web/COORDINATION.md` → "capture selectors".
- The guided tour stays off under webdriver (or with `?tour=0`).

## Credits on the end card

- **Data:** Maryland SDAT open data, SDAT + DLS reports, IAAO Standard on Ratio Studies, U.S. Census TIGER.
- **Imagery:** NASA Blue Marble NG, and Sentinel-2 cloudless 2016 by EOX (CC BY 4.0).
- **Music:** "Investigations" by Kevin MacLeod (CC BY 4.0, credit required).
- **URL:** `web-pi-plum-12.vercel.app` (`film.json` `site_url`).

## Final v3 (23:37): `video/out/secondlook_v3.mp4`

- **Length:** 1:59.5 (119.50 s), 1920×1080 at 30 fps, motion blur.
- **Loudness:** −14.0 LUFS, TP −2.9.
- **Voice:** all 18 of the owner's takes, no Kokoro.
  - `vo.py` butts the takes together with no gaps. If they run over 119.5 s, it cuts every take's silence to 0.1 s and applies the same cut to its webcam clip on the clip's frame grid.
  - Only the first beat's lead was cut, for the voice on frame 0.
- **Narrator card:** tiles in on frame 0 and tiles out over the final fade.
  - Uses the DRAGONFLY hook B spiral: 3×3 tiles, 83 ms apart, each flashing white for 67 ms.
  - One `tick_opt6.wav` tick per tile.
  - The effect is ported into `codepop/src/kit/tileIn.tsx`.
- **To rebuild:** `bash ~/Desktop/pg-tax-checkup/video/tools/build.sh`
