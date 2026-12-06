# Second Look v2: per-scene checklist

Written before the stills (2026-12-05), as the reelgorithm process requires. Every scene is checked against the house rules from
codepop `VIDEO_STANDARD.md` and memory: KHABIB / MESSI3 chart bar, words land elements, one push, calm emphasis, fixed axes,
clean labels, numbers read from data, the logo ramp + GREY + the white diamond, lowercase solid-white text with proper nouns capitalised (lead review 12-05), and one sound per motion.

Code lives in `codepop/src/secondlook/v2/`: `Film2.tsx` (assembly), `Hook.tsx`, `Screens.tsx`, `Charts.tsx`, `Model.tsx`, `common.tsx`.
The kit additions are additive only: `kit/wide.tsx`, `kit/asciiGrid.tsx`, and LeadLab `fw/fh`.

Status key: **✓** met · **⚠** met with a caveat (stated) · **✗** not met (stated) · **⏳** waits on an owner asset.

| # | scene (beat) | the rule it has to meet | status |
|---|---|---|---|
| 1 | **hook** (open, question, stakes) | The voice starts on frame 0 (vo.py trims lead to 4 ms). The globe is moving at frame 0: a 75° spin decelerating over 1.5 s plus one geometric zoom. The imagery is full green/blue (Blue Marble July + Sentinel-2 cloudless) on the house pixel field + lens. | ✓ |
| | | The county outline draws on "Prince George's". On "every" the homes rise inside the outline with no cut. Colour = state ÷ our estimate on the ramp, with its key. One push on "never". Sales light up on "sales". | ✓ |
| | | The sub carries the counts (150,000 of 249,132; 12,165 sales), read from points.json / summary.json. | ✓ |
| | | The bed enters at scene 2 ("every"). Before that, voice + SFX only. | ✓ |
| 2 | **reveal** | "second look" lands on "second", house title rise, over the dimmed map. | ✓ |
| 3 | **site** (search, comps, appeal) | The real capture of the live site (capture.mjs), numbers blurred. One push inside the window (Z 1.3 on "state"), then pans. Subs swap on "drag", "below" and "walks". Taps on the two real clicks. | ✓ |
| | | Typing has no sound: house_butter has no `type` kind, and the owner excluded typing. | ⚠ |
| | | The capture must be re-shot once the redesigned site is final (the coordinator froze capture). | ⏳ |
| 4 | **homestead** | Every ZIP is filled on the ramp by the share with no application, clipped to the county, cascading in on "checks". The sub swaps to the county figure (38.6%, 80,822 of 209,608) on "39". One push on "owner-occupied". | ✓ |
| | | Three diamonds + LeadLabs on "application": the highest and lowest share (≥ 2,000 homes) and the ZIP with the most homes. | ✓ |
| | | Codes are inferred, not verified (meta `codes_verified:false`). The source line says so. | ⚠ |
| 5 | **model** | ASCII diagram (kit AsciiGrid): sales → inputs → model → output, plus the check. Every cell decodes in through 1/0/X/■. Stage colours on frames and arrows, white text. Decode lands on "hood", "gradient", "33,000", "every" and "80". | ✓ |
| | | Numbers come from the fit (858 trees, ≤ 63 leaves, 15 inputs, 32,919 sales) and meta (10,244 pairs, 3,779 calibration, 82.9% of 6,229). Calm emphasis walks the spoken stage. One ×1.08 push. | ✓ |
| 6 | **replicate** | The real PDF page with the published row highlighted on "published". The running total of 118,647 records draws on "rebuilt", coloured by value on the ramp. The published hairline is in the key. | ✓ |
| | | One domain push on "within" (axes fixed, data rescales). A diamond + LeadLab gives $51.53B (−0.43%). | ✓ |
| 7 | **backtest** | All 6,229 test sales in two panels (ours vs the state × market factor), coloured by |error| on the ramp. A ±10% band on "within". One y-domain push (log). LeadLabs on "two" / "state" give 66.6% (4,148) and 55.0% (3,429). | ✓ |
| | | The shares are recomputed in code and asserted against meta (the component throws if they don't match). | ✓ |
| 8 | **flag** | Same 6,229 sales: x = state ÷ our estimate, y = state ÷ time-adjusted sale. The flag line is at 1.0725 (from data). Over-assessed sales are on the ramp, the rest GREY. One push on "flags". | ✓ |
| | | LeadLabs: precision 75.1% vs base 32.3% on "right", missed 82.7% (recall 17.3%) on "misses". The sub swaps to "a screen, not a verdict". All numbers are recomputed and asserted. | ✓ |
| 9 | **chase** | Sina strips of in-sample (3,341) vs later (2,937) ratios, IAAO-trimmed. A COD ruler with the IAAO 5–15 band. Diamonds + LeadLabs show 3.9 ("too good") and 8.9 (×2.3) on "doubles". The IAAO page is highlighted on "already". | ✓ |
| | | No camera push: the strips are two rows that must stay comparable, so this scene breaks the one-push pattern on purpose. | ⚠ |
| 10 | **openai** (build) | A house window with a PENDING slot for `0_chatgpt_build.mov`. The sub reads "chatgpt built the part shrub picks". | ⏳ |
| | | SHRUB_PART TODO: the line and the sub change when Shrub names the part. | ⏳ |
| 11 | **drive** | Window + PENDING slot (runbook prompt) + match table (our side from meta, their column "—"). A tick appears only where data.py finds equality. | ⏳ |
| | | "they match our pipeline" stays PENDING in data.py until `verify/drive_answers.json` exists. | ⏳ |
| 12 | **codex** | Same as drive, with six rows (COD/PRD/PRB × in/later). "both agree" stays PENDING until `raw/openai/codex_values.json` exists. | ⏳ |
| 13 | **plugin** | A full window with a PENDING slot (the in-ChatGPT question from the runbook). | ⏳ |
| 14 | **close** | "second look", then "a free second opinion, before january 4", the URL, and the team (TODO). Credits cover the data, NASA BMNG, Sentinel-2 EOX CC BY 4.0, Census TIGER and the music. The wordmark is hidden. No "follow for more". | ⏳ team names |
| all | chrome | ParchmentGround once. The "second look" wordmark sits in the watermark slot (no reelgorithm logo). Title + sub swap on words. The key row and the source line are on every chart. | ✓ |
| all | palette | Data colours come only from the logo RAMP, neutral is GREY, and the white curved diamond is the only highlight. The product's blue/amber are not in the film's graphics; the site's own colours show only inside the recorded window. | ✓ |
| all | sound | Investigations (Kevin MacLeod, CC BY 4.0) on house_butter, one event per real motion, a loudness mix. Master is two-pass −14 LUFS with TP ≤ −1 (render.mjs). | ✓ |
| all | length | Kokoro draft ≈ 96 s. With a human read at ~2.6 w/s the estimate is ≈ 2:00, which is tight; vo.py keeps the 120 s hard cap. | ⚠ |

## Sweep of the delivered render (`out/secondlook_v2.mp4`, 2026-12-05)

- **File:** 95.97 s, 1920×1080 at 30 fps, with audio, motion-blurred.
- **Loudness:** −14.1 LUFS integrated, true peak −1.3 dBTP. The audio was re-mastered once from the render; `render.mjs` now targets TP −1.5 so the AAC encode lands ≤ −1.
- **Frame 0:** the globe is moving and the voice is in from the first frame (audio max −7.4 dB in the first 0.2 s).
- **jank.py:** 3 small pops remain, all inside the site recording itself, at 17.3 s, 18.0 s and 18.9 s. They are the address autocomplete snapping open as letters are typed, on the live site. They go away with the recapture of the redesigned site, or a dissolve can be added once that footage exists.
- **jank.py fixes:**
  - Sub swaps are now crossfades (`kit/wide.tsx` TitleWide).
  - Replicate's two tick sets crossfade.
  - The page navigation inside the capture is dissolved: data.py finds the recording's hard cuts and HouseWindow dissolves across each one.
