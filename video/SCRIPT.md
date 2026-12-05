# Second Look: the film script

1920×1080, 30 fps, **1:48.2** on the Kokoro draft voice (hard max 2:00; `tools/vo.py` refuses to build anything longer).
289 words. Source of truth for the words: `script/beats.json`. Timings below come from `codepop/src/secondlook/data/timeline.json`.
They move when the owner's take replaces the draft, and every on-screen element moves with them, because each one is keyed to a spoken word.

**Numbers rule.** Every number on screen is read from `web/public/data/meta.json` when the film is built. Nothing is typed in.
The voice says rounded numbers in words. `tools/data.py` checks each spoken phrase against meta.json (13 checks) and **fails the build** if a pipeline re-run makes one false.

| deck section | film |
|---|---|
| 0:00–0:20 the problem | open, stakes |
| 0:20–1:30 the walkthrough | reveal → evidence (the site, then why you can trust it) |
| 1:30–2:00 the OpenAI tools | drive, codex, plugin, close (starts 1:22.9; the proof beats run a little long) |

---

## The voice, beat by beat

| t | beat | VO | on screen | numbers behind it (meta.json) |
|---|---|---|---|---|
| 0:00 | open | *This is Prince George's County, Maryland. Every home here has a value set by the state, and a tax bill that follows from it.* | Google Earth Studio zoom: Earth → Maryland → Prince George's → College Park. **Match cut on "every"** to the same street drawn as parcels. The camera pulls back to the whole county. | parcel count note: `points.json count / downsampled_from` |
| 0:13 | stakes | *If that value is too high, you overpay every year, and checking it means digging through sales records most people never see.* | On "too high", a wave from College Park turns the flagged parcels amber, with a key. On "sales records", 12,165 real sales appear as rings. | amber = `ratio > backtest.flag.threshold_flag2` (shown as "more than 7.3% above our estimate"); sales from the parcel shards |
| 0:20 | reveal | *So we built Second Look.* | "Second Look" title over the dimmed field. | — |
| 0:23 | search | *Type your address. It puts the state's value next to our model's estimate, with an honest range.* | The real site in a window. One cursor types the address and picks it from the list. Result page. Camera pushes to the gauge on "state's value", then to the range on "range". | the site's own numbers (capture) |
| 0:29 | comps | *Drag the slider to see what a fair value would save you each year. Below are the real sales behind the estimate.* | Real drag of the what-if slider on "drag". Scroll to Comparable sales on "below". | capture |
| 0:35 | appeal | *Then it walks you through a free appeal. For most homes here, the deadline is January fourth.* | Scroll to "How to appeal, for this home". Push in on the deadline. | `tax.appeal.deadline` (2027-01-04; "most homes": 219,895 of 316,029 parcels are on the Petition for Review route, `tax.appeal.who_can_appeal_now`) |
| 0:40 | homestead | *It also checks the homestead credit: thirty-nine percent of owner-occupied homes have no application on file.* | Zip-code map fills by share with no application. "38.6%" with the count and the note that codes are inferred. | `homestead.share`, `.no_application`, `.owner_occupied`; zips from `zips.json` |
| 0:47 | replicate | *Why trust it? We rebuilt the state's own published total from raw records, to within half a percent.* | The real SDAT press-release page (PDF p.3). A marker highlights the Prince George's row on "rebuilt" and the published number on "published". Two bars: $51.76B published, $51.53B rebuilt. **−0.43%**. | `replication[1].published / .ours / .diff_pct / .source_page` |
| 0:53 | backtest | *On sixty-two hundred sales it never saw, our model lands within ten percent two times in three. The state's value, just over half. And its eighty percent ranges cover eighty-three percent.* | "6,229 sales it never saw". Bars: model 66.6%, state value × market factor 55.0%, coverage 82.9% against an "80% promised" line. | `backtest.test.n`, `.model.within10`, `.baseline.within10`, `.interval.nominal / .empirical_coverage`, train/test labels |
| 1:03 | flag | *When it flags a home, it's right three times in four, against one in three by chance. It misses most, so it's a screen, not a verdict.* | Bars: flags that were right 75.1% (462 flagged), right by chance 32.3%, over-assessed homes it flags 17.3%. "A screen, not a verdict." | `backtest.flag.precision / .base_rate / .recall / .n_flagged` |
| 1:10 | chase | *And the state's accuracy score looks almost too good, but only on sales the assessor already saw. On later sales, its error more than doubles.* | COD axis with the IAAO 5–15 band. Amber 3.9 lands below the floor on "already". The IAAO standard page is highlighted: "a diagnostic warning … sales chasing". White 8.9 on "later". "×2.3" on "doubles". | `ratio_study.in_sample.cod / .n`, `.out_of_sample.cod / .n`, `.iaao_targets.cod_range_residential` |
| 1:18 | evidence | *Every number, and every limitation, is on the evidence page.* | The real /evidence page scrolls, then a click to /map. | capture |
| 1:23 | drive | *We used OpenAI's tools for three jobs, and checked their work. ChatGPT's Google Drive plugin read the tax rates and appeal rules from the state's PDFs. They match our pipeline.* | "OpenAI's tools, checked". **Owner's recording 1** in a window. Beside it, a match table (ChatGPT + Drive vs our pipeline). The ticks draw on "match". | `verify/drive_answers.json` vs `replication`, `tax.rates`, `tax.appeal.deadline` |
| 1:33 | codex | *Codex rebuilt the ratio statistics on its own. Both agree.* | **Owner's recording 2**, plus a table of COD, PRD and PRB, in-sample and later. Ticks on "agree". | `raw/openai/codex_values.json` vs `ratio_study.*.cod/prd/prb` |
| 1:37 | plugin | *And Second Look works inside ChatGPT.* | **Owner's recording 3**: "@Second Look check <address>". | — |
| 1:42 | close | *Second Look. A free second opinion, before January fourth.* | "Second Look / A free second opinion, / before January 4." with the county field on the right. Credits: data sources, "Opening imagery: Google Earth", and the CC BY music credit. Fade to black. | `tax.appeal.deadline` |

## Lines that must be true in the recordings

* **"They match our pipeline."** The ticks are drawn by the build, not by hand: a row gets a green check only if the plugin's number equals meta.json (`tools/data.py`). If any row is an amber ✗, change the line before the final take.
* **"Both agree."** The same rule applies to Codex's COD, PRD and PRB (tolerances 0.01 / 0.001 / 0.001).
* **"works inside ChatGPT"** has to be the real plugin answering in recording 3.

## Deliberately NOT in the film (lead's corrections, 2026-12-05)

* There is no regressivity claim and no "cheap homes are over-assessed". PRB is +0.013 [0.004, 0.022] on later sales, and the film does not use it.
* There is no equity claim of any kind (see the note to the lead in HANDOFF.md).
* Flag recall is said plainly ("it misses most"), so the flag is framed as a screen.
* Homestead says "on file", and the screen says the codes are inferred.

## Shot list

1. Earth Studio zoom, 9 s render (EARTH_STUDIO.md). Cut at 8.6 s.
2. Parcel field: match cut, pull back to the county, amber wave, sales rings.
3. Title "Second Look".
4. Site, capture "main": search, typing, pick, result gauge, range, slider drag, comps, appeal, deadline.
5. Homestead map by zip.
6. Replicate: SDAT PDF page and marker, then bars and −0.43%.
7. Backtest bars.
8. Flag bars and "A screen, not a verdict."
9. Chase: COD axis, IAAO page and marker, ×2.3.
10. Site, capture "evidence": /evidence scroll, click to /map.
11. "Built with OpenAI's tools" → recording 1 and the Drive match table.
12. Recording 2 and the Codex match table.
13. Recording 3, the ChatGPT plugin.
14. Close card and credits.

Style notes: one text style (Geist, white, per-letter smear-in), the product's own palette (page #07080a, cool #a8dcff, amber #f2a65a) instead of the channel's pink, cubic in-out motion, the six-stage chart build with fixed axes, and every element landing on its spoken word. Music: "Investigations" by Kevin MacLeod (CC BY 4.0, credited on the end card). Effects come from the house_butter kit.
