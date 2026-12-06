# Second Look: script (v2, 2026-12-05)

This is the lead's script: 18 beats in `script/beats.json`. The words are the lead's, and nothing spoken was changed in v2.

Read it as one take, with a short pause between beats. `tools/vo.py` finds each beat by its first words, cuts at the pauses and re-times the film.

- Hard cap: 2:00 (vo.py stops above it).
- The Kokoro draft runs 1:36.
- A human read at about 2.6 words/s should land near 1:55–2:00, which is tight. If vo.py stops, trim `openai` first, then `stakes`.

| beat | line | the number, and where it is checked (`tools/data.py` CLAIMS, run by every build) |
|---|---|---|
| open | This is Prince George's County, Maryland. Every home here gets a value from the state, and that value sets your tax bill. | The residential parcel file exists: 249,132 parcels, 150,000 drawn. |
| question | But what if the state got yours wrong? Would you even know? | none |
| stakes | Most people never check. The appeal is free, but the proof is buried in sales records nobody reads. | "Free" comes from the SDAT appeal page ("no fees are required"; the worksheet says "at no cost"). |
| reveal | So we built Second Look. | none |
| search | Type your address. You get the state's value next to our model's estimate, with an honest range. | Shown live in the site capture. |
| comps | Drag the slider to see what a fair value would save you each year. Below it, the real sales behind the estimate. | Shown live in the site capture. |
| appeal | Then it walks you through the free appeal. For most homes, the deadline is January fourth. | Petition-for-Review parcels are 219,895 of 316,029 (69.6%). Deadline 2027-01-04. |
| homestead | It also checks the homestead credit. Thirty-nine percent of owner-occupied homes have no application on file. | `homestead.share` 0.3856 (80,822 of 209,608). The codes are inferred, and the source line says so. |
| model | Under the hood, a gradient-boosted model learned from thirty-three thousand real sales, and every estimate gets an eighty percent range. | `backtest.train.n` 32,919 · `interval.nominal` 0.80 (coverage 82.9% on the test). The diagram reads 858 trees from the re-fit. |
| replicate | Why trust it? First, we rebuilt the state's own published total from raw records, to within half a percent. | `replication[1]`: $51,534,868,800 vs $51,757,154,800, −0.43%. `tools/replicate_points.py` re-sums all 118,647 records. |
| backtest | Then we tested it on sixty-two hundred sales it never saw. It lands within ten percent two times in three. The state's value, just over half. | Test n 6,229. Within 10%: 66.6% (ours) vs 55.0% (the state). `tools/backtest_points.py` re-fits and asserts. |
| flag | When it flags a home, it's right three times in four. It misses most, so it's a screen, not a verdict. | Precision 75.1% (462 flagged), recall 17.3%, base rate 32.3%. |
| chase | And the state's accuracy score looks almost too good, but only on sales it already saw. On later sales, its error more than doubles. | COD 3.88 (below the IAAO floor of 5) → 8.94, ×2.3. |
| openai | We used OpenAI's tools wherever the work had to be checked. ChatGPT built the part Shrub picks. | **TODO SHRUB_PART:** Shrub names the part. The line and the window's sub change with it. |
| drive | ChatGPT's Google Drive plugin read the tax rates from the state's PDFs, and they match our pipeline. | **PENDING** until `verify/drive_answers.json` exists. It fails the build if a row does not match. |
| codex | Codex rebuilt the fairness math on its own, and both agree. | **PENDING** until `raw/openai/codex_values.json` exists. It fails the build if a row does not match. |
| plugin | And Second Look works right inside ChatGPT. | Shown in the recording `3_chatgpt_plugin.mov`. |
| close | Second Look. A free second opinion, before January fourth. | Deadline 2027-01-04. |

Every on-screen number is read from the data in code (`meta.json`, `backtest.json`, `replicate.json`, `chase.json`, `summary.json`, `points.json`). The backtest and flag components recompute their shares and throw if they no longer match `meta.json`.
