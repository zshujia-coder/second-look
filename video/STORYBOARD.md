# Second Look: storyboard

Contact sheet: **`video/out/sheets/storyboard.jpg`** has one frame per beat, at the moment the beat's main element has landed.
Rebuild it with `cd ~/Desktop/untitled\ folder/codepop && node ~/Desktop/pg-tax-checkup/video/tools/sheet.mjs --times=<…> --tile=1 --name=storyboard`.
For the full film at even spacing: `bash video/tools/build.sh --sheet` → `out/sheets/sheet.jpg`.
Frames marked SLATE are waiting on a recording (HANDOFF.md).

| # | beat | frame | camera / motion | lands on |
|---|---|---|---|---|
| 1 | open | Earth Studio zoom, full frame (SLATE until rendered) | Earth Studio camera: Earth → Maryland → PG → College Park, top-down | — |
| 2 | open | the same street as parcels: cool dots on near-black | match cut, then the camera pulls back over 5 s (log zoom, cubic in-out) to the whole county | "every" (cut) |
| 3 | stakes | county field; flagged parcels turn amber in a wave from College Park; key bottom-left | slow 6% push | "too high" |
| 4 | stakes | 12,165 real sales appear as white rings, then recede | — | "sales records", fade on "never" |
| 5 | reveal | "Second Look" over the dimmed field | per-letter smear-in | "Second" |
| 6 | search → appeal | the real site in a window (SLATE until capture) | the window rises; camera pushes follow the capture's focus keys (gauge, range, slider, comps, appeal, deadline) | each click on its word |
| 7 | homestead | zip map fills by share with no homestead application, with "38.6%" | outlines draw on, fills cascade | "homestead", "thirty-nine" |
| 8 | replicate | the SDAT press-release page, big, with a yellow marker over PG's row and the published total | the page glides left; two bars grow; −0.43% | "rebuilt", "published", "records", "half" |
| 9 | backtest | "6,229 sales it never saw": model 66.6%, state 55.0%, coverage 82.9% against an 80% line | bars grow on their words | "within", "state", "ranges" |
| 10 | flag | precision 75.1% (amber) / chance 32.3% / recall 17.3%; "A screen, not a verdict." | — | "right", "against", "misses", "screen" |
| 11 | chase | COD axis 0–16 with the IAAO 5–15 band; amber 3.9 below the floor; IAAO page with "sales chasing" marked; white 8.9; ×2.3 | the diamond glides 3.9 → 8.9 | "already", "later", "doubles" |
| 12 | evidence | /evidence page scrolling, then a click to /map (SLATE until capture) | the window rises | "evidence", click on "limitation" |
| 13 | drive | "OpenAI's tools, checked" → recording 1, with the match table beside it | the window rises; ticks draw one by one | "match" |
| 14 | codex | recording 2 + the COD/PRD/PRB table | — | "agree" |
| 15 | plugin | recording 3, large | — | "inside ChatGPT" |
| 16 | close | "Second Look / A free second opinion, / before January 4." left, county field right, credits | slow push; fade to black | "Second", "free" |

Design decisions:
* **The product's palette, not the channel's pink.** This is Second Look's film, so it uses the site's own colours: cool #a8dcff = in line, amber #f2a65a = likely over-assessed.
* One text style (Geist, white, per-letter smear-in). No cards, pills or chips.
* Every chart follows the viz rules: fixed axes, six-stage build, the source line on screen, calm emphasis (a white diamond), and labels that ease in.
* Real documents, never redrawn. The SDAT and IAAO pages are rendered from the actual PDFs, and the marker sits on the text's real bounding boxes.
