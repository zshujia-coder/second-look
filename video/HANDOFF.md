# Second Look film: handoff (v2, 2026-12-05)

**Composition:** `SecondLookFilm` (1920×1080, 30 fps). The id is unchanged, but it now renders **v2**: `codepop/src/secondlook/v2/Film2.tsx`, registered via `src/secondlook/register.tsx`. v1 is kept in `src/secondlook/Film.tsx`.

**Renders:**
- `video/out/secondlook_v2.mp4`: the final, with motion blur (4 sub-frames over a 180° shutter), mastered with two-pass loudnorm to −14 LUFS, TP ≤ −1.
- `video/out/secondlook_v2_draft.mp4`: the plain 30 fps draft.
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
bash ~/Desktop/pg-tax-checkup/video/tools/build.sh           # data → voice → sound → FINAL render → out/secondlook_v2.mp4
bash ~/Desktop/pg-tax-checkup/video/tools/build.sh --draft   # same, 30 fps draft → out/secondlook_v2_draft.mp4
bash ~/Desktop/pg-tax-checkup/video/tools/build.sh --sheet   # same, a 24-still sheet
```

The steps, in order (each data step is cached; pass `--force` to a script to redo it):

1. `globe.py` builds the imagery and the county outline.
2. `backtest_points.py` and `replicate_points.py` run on the pipeline venv. They re-run `pipeline/model.py` and the replication, and **assert every number against meta.json**.
3. `data.py` checks 15 spoken claims. It fails on a broken claim, and prints PENDING for the two OpenAI lines until their answers exist.
4. `vo.py` writes the voice and the timeline (hard cap 2:00).
5. `soundtrack.py secondlook --palette=house_butter` builds the sound.
6. `render.mjs` renders (nice 10, concurrency 6, one at a time, `gl=angle` for the three.js globe). It checks the output's duration, size and audio, because a Remotion failure can exit 0.

## Still to drop in (each has a labelled slot in the film; nothing is mocked)

| what | file | notes |
|---|---|---|
| ChatGPT building the part Shrub picks | `video/raw/openai/0_chatgpt_build.mov` | **SHRUB_PART TODO.** Also change the `openai` line in `script/beats.json` and the sub in `Film2.tsx` (`meta.build`). |
| ChatGPT + Google Drive reading the state PDFs | `video/raw/openai/1_drive.mov` + `verify/drive_answers.json` | The match table and ticks come from data.py. |
| Codex rebuilding the ratio statistics | `video/raw/openai/2_codex_check.mov` + `video/raw/openai/codex_values.json` | `{"in_sample": {"cod","prd","prb"}, "out_of_sample": {…}}` |
| Second Look inside ChatGPT | `video/raw/openai/3_chatgpt_plugin.mov` | |
| The final voice | `video/raw/vo_final.wav` (one take of SCRIPT.md) | It replaces the Kokoro draft and re-times every element. |
| Team names | `video/script/film.json` → `team` | The close card shows "team: TODO" in grey until this is set. |

- Prompts: `docs/OPENAI_RUNBOOK.md`. The pending slots show the same prompts.
- Optional trims and camera pushes per recording: `video/raw/openai/openai.json`.
- A ✗ in a table means the spoken line ("they match", "both agree") is wrong. **data.py then fails the build:** change the line before the final voice.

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
