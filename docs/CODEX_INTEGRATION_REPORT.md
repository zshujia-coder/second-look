# 1. Status

**Done for the native ChatGPT integration.** Both native scenario cards, document confirmation, search edge cases, and the added 2D and 3D evidence views passed. Four local tests and live HTTPS parity also passed. **Claude's remaining release work includes the end-to-end OpenAI document workflow on the public website.** Section 7 links the implementation and acceptance plan and records the filing-date finding from the audited site commit.

# 2. Branch and final commit hash

- Branch `codex/chatgpt-integration`, forked at `17ef90bbb0e2c6f7be909c53a8bee8387c0f9836`.
- Site commit tested `17ef90b`, verified by `GET /api/version`. [Live API version](https://second-look-flax.vercel.app/api/version)
- Final deployed integration implementation commit `e8f6c2bcfb0c75963c61530f8070a1fc03f9b7e1`. Native core workflow evidence was initially captured on `525eddb2286b1d401bff249e871f9b8f4073745d`. The evidence/report commit is at the [integration branch tip](https://github.com/zshujia-coder/second-look/tree/codex/chatgpt-integration). This file records the implementation SHA because Git incorporates the report contents into the hash of the evidence commit itself.

# 3. What was built

- Standalone integration in `chatgpt-app/`. `api/mcp.js` serves Streamable HTTP, `src/mcp.js` registers the three tools and widget, `src/upstream.js` relays the existing API, and `src/documents.js` limits synthetic source input to actual relevant source rows.
- `src/widget.js` reuses Claude’s renderer and supplies the scenario confirmation control. The app-only tool checks the signed widget receipt and rejects the unchanged area before contacting the scorer.
- Run `npm ci`, `npm run build`, `npm test`, and `npm start` from `chatgpt-app/`. [Local, deploy, and ChatGPT setup](../chatgpt-app/README.md)
- Registered the dedicated HTTPS endpoint `https://second-look-chatgpt.vercel.app/mcp` as the personal Second Look plugin in ChatGPT. [ChatGPT plugin listing](https://chatgpt.com/plugins/plugin_asdk_app_6b148e545aac8191b7702d095bcf4fd9) · [Vercel deployment](https://vercel.com/suhrudh-chivukulas-projects/second-look-chatgpt/HbrQaxpZ5uPsTFUi3UgfMmnnpgWH)
- The follow-up adds an optional evidence explorer to the ChatGPT wrapper. Its aligned 2D intervals and rotating 3D sale view use the original evidence/scenario response, including the actual sale locations and prices at the valuation date. The normal card, tool shapes, and website remain the same. [Design rationale and deployed references](../chatgpt-app/evidence/VISUAL_DESIGN.md)

# 4. Parity results

Four local tests and twelve deployed Streamable HTTP calls passed on Dec. 5, 2026 with `today=2026-12-05`. Each successful tool result is structurally equal to the corresponding direct API response. State value, model version, valuation date and baseline parity are also checked before the integration renders an accepted scenario. [Request and response JSON](../chatgpt-app/evidence/mcp-http-parity.json)

| Case | Field | Expected | Observed from live API/MCP and native card where displayed | Result |
| --- | --- | --- | --- | --- |
| Sunrise | Account / ZIP | `17020093997` / `20706` | `17020093997` / `20706` | Pass |
| Sunrise | Area | 1,364 → 1,100 sq ft | 1,364 → 1,100 sq ft | Pass |
| Sunrise | Estimate | $443,500 → $417,300 | $443,500 → $417,300 | Pass |
| Sunrise | Change | −$26,200 and −5.9% | −$26,200 and −5.9% | Pass |
| Sunrise | Range | $379,700–$517,900 → $357,300–$487,300 | $379,700–$517,900 → $357,300–$487,300 | Pass |
| Sunrise | State value | $446,900 in both states | $446,900 in both states | Pass |
| Sunrise | State minus estimate | $3,400 → $29,600 | $3,400 → $29,600 | Pass |
| Sunrise | Reading / hint / baseline / model | `material` / `error_review` / `true` / `avm-a-2026-12-05` | Same, with the official correction route name and exact reading visible | Pass |
| Sunrise | Missing notice date | Notice deadline `null` and exact request for printed date | `null`; card asked “What date is printed on your assessment notice?” | Pass |
| Edgewood | Account / ZIP | `17010004275` / `20740` | `17010004275` / `20740` | Pass |
| Edgewood | Area | 816 → 760 sq ft | 816 → 760 sq ft | Pass |
| Edgewood | Estimate | $422,100 → $422,900 | $422,100 → $422,900 | Pass |
| Edgewood | Change | +$800 and +0.2% | +$800 and +0.2% | Pass |
| Edgewood | Range | $361,500–$493,000 → $362,100–$493,900 | $361,500–$493,000 → $362,100–$493,900 | Pass |
| Edgewood | State value | $430,900 in both states | $430,900 in both states | Pass |
| Edgewood | State minus estimate | $8,800 → $8,000 | $8,800 → $8,000 | Pass |
| Edgewood | Reading / hint / baseline / model | `small` / `null` / `true` / `avm-a-2026-12-05` | Same; native card renders the complete “moved the other way” warning verbatim | Pass |
| Search | Westchester Park condo | Several choices and an explicit unit question | Ten candidates, `more:true` and a unit question; no candidate chosen in ChatGPT | Pass |
| Search | Washington, DC | No candidates; `outside:true`; original note | No results and “That address looks outside Prince George's County. Second Look covers Prince George's County, Maryland only.” | Pass |
| Guard and conflict | No consent, unchanged area, malformed notice | Deny the scenario before an upstream scorer call; surface the source conflict | Missing or wrong receipt and recorded 1,364 all rejected. A malformed date passes through API conflicts and the exact next question. | Pass |

In the existing card the scenario bounds are readable via the plot’s accessible name. The optional 2D explorer now also shows exact numeric endpoints visibly in ChatGPT. The same improvement in the shared Claude renderer remains a request below.

# 5. Live ChatGPT run evidence

On Dec. 5, 2026, approximately 5:22–5:28 p.m. ET, signed-in **ChatGPT Work on the web** registered, connected and ran the personal plugin. The first native run exposed a host refresh that overwrote the scenario and model prose that did arithmetic on document figures. After the patch and tool metadata refresh, fresh native chats reproduced both scenarios. ChatGPT cited both Sunrise sources, preserved the stated 1,364, 1,100 and 264 figures, asked before scoring, and asked for the printed notice date. Edgewood stated `interior` and asked to use it only as a hypothetical. The scenario cards appeared after the user confirmations and displayed the same values and warning as the direct API. The scenario remained visible after host refresh and after the Edgewood sidebar was toggled.

- [Sunrise native chat and card](https://chatgpt.com/c/6b148f8f-07c8-83ea-a712-627c78906297) · [Edgewood native chat and card](https://chatgpt.com/c/6b148f8f-3e8c-83ea-b83c-223a316cd328) · [Multi-candidate and out-of-county native chat](https://chatgpt.com/c/6b148f5d-1478-83ea-a374-ed6163adda73)
- Around 5:42 p.m. ET, the refreshed personal plugin reproduced the Sunrise scenario in a fresh ChatGPT Work chat. The 2D ranges showed exact endpoints, gaps, and the state marker inside both ranges. The 3D evidence view confirmed rotation, top-down mode and Sale B’s two source prices, $381,000 at sale and $374,100 at the valuation date. [Native charts chat](https://chatgpt.com/c/6b1492f7-53bc-83e9-a1ed-6adf1f6351e8) · [2D preview](../chatgpt-app/evidence/visual-ranges.png) · [3D preview](../chatgpt-app/evidence/visual-sales.png)
- The live chat links are owner-accessible. Screenshots were captured in the Codex browser session. The text evidence quotes the rendered cards and links the transcripts. [Native evidence record](../chatgpt-app/evidence/NATIVE.md) · [Exact prompts used](../chatgpt-app/evidence/PROMPTS.md) · [HTTPS tool input/output JSON](../chatgpt-app/evidence/mcp-http-parity.json)

# 6. Judge passes

Independent cold reviews used deployed V1 `17ef90b`. Scores are internal practice scores. Plugin scores reflect API and card readiness at review time. Native ChatGPT was unobserved.

| Judge | Problem & track fit | Originality & impact | Execution | Plugin & Codex | Responsible design & clarity | Evidence and what keeps it from first |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Homeowner | 8 | 9 | 8 | 4 | 8 | Cold live HTML and API showed search selection, dates, evidence and the brief. A first-time owner can miss the age of the Sunrise assessment and the required date. There is no observed first-use task time. |
| Design & accessibility | 9 | 8 | 8 | 4 | 9 | Live Chromium at 320, 360 and 1440 px covered keyboard search, reduced motion and print. The narrow comparison and missing-date shortcut still add friction. |
| Engineering | 9 | 8 | 8 | 7 | 7 | Eight saved fixtures matched API body bytes, normal and invalid requests returned the expected statuses, and the card rendered in a separate DOM. Premature weekend closure is a release risk. |
| Maryland evidence | 9 | 9 | 7 | 5 | 7 | The ordinary notice and petition matched the cited rules. Synthetic documents agreed with each other. Holiday closure and transfer-date wording are material risks. |
| OpenAI & demo | 9 | 8 | 8 | 5 | 8 | Both scenarios and the native-independent card matched direct API data. The public synthetic documents reveal the solved example, and the integration needs a native run showing the actual consent and trace. |

| ID and judge | Severity | Steps | Expected | Observed and evidence |
| --- | --- | --- | --- | --- |
| J1 homeowner | Major | Open Sunrise without a date. | The first next-step message shows the API’s missing-date question and date of the state value. | The summary leads with the appeal and the stale-value note appears farther down. [Live result](https://second-look-flax.vercel.app/home/20706/17020093997) · [API](https://second-look-flax.vercel.app/api/parcel?acct=17020093997&zip=20706&today=2026-12-05) |
| J2 homeowner | Minor | Open Sunrise and scroll to the test-a-fact section. | Someone without a worksheet can request a free copy. | The comparison input appears without a worksheet link in that section. [Owner rights](https://dat.maryland.gov/realproperty/pages/bill-of-rights.aspx) |
| J3 homeowner | Minor | Follow the method page and read the site progress notes. | A measured first-time owner task is shown with a sample count. | Historical model metrics and judge tests are available. Uncoached resident timing is pending. [Progress notes](./V1_PROGRESS.md) |
| J4 design | Minor | At 320 CSS px, load Sunrise or Edgewood with a scenario and scroll to the comparison. | The scenario table fits the viewport. | Chromium measured a 331 px document on both URLs. [Sunrise scenario](https://second-look-flax.vercel.app/home/20706/17020093997?sqft=1100) |
| J5 design | Minor | On a 320×780 viewport, activate the Sunrise “Your next step” shortcut without a notice date. | The required input is visible and keyboard focus follows. | The anchor scrolls to the section, focus stays on the body, and the notice input is initially below the viewport at y=808. [Live result](https://second-look-flax.vercel.app/home/20706/17020093997) |
| J6 design | Minor | Print the full Sunrise scenario brief on US Letter. | The numbers and material-change interpretation stay together. | The numbers ended page 1 and the explanation started page 2. [Brief](https://second-look-flax.vercel.app/brief/20706/17020093997?sqft=1100) |
| J7 engineering and Maryland | **Blocker** | On Sunrise pass `notice_date=2026-12-02&today=2027-01-19`. Also try `notice_date=2026-10-21&today=2026-12-06`. | Evaluate applicable weekend and holiday rules before marking an appeal closed. | The first case is marked closed on Saturday Jan. 16 despite Monday Jan. 18 being a state holiday, and the second is marked closed on Saturday Dec. 5. Both promote a later petition. [January API repro](https://second-look-flax.vercel.app/api/parcel?acct=17020093997&zip=20706&notice_date=2026-12-02&today=2027-01-19) · [December API repro](https://second-look-flax.vercel.app/api/parcel?acct=17020093997&zip=20706&notice_date=2026-10-21&today=2026-12-06) · [Tax–Property §1-303](https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?archived=false&article=gtp&enactments=false&section=1-303) · [State calendar](https://dbm.maryland.gov/employees/Pages/StateHolidays2027-a.aspx) |
| J8 engineering | Minor | Render the Sunrise card with a confirmed notice date and scenario. Open the full check. | The result link preserves the confirmed facts and scenario. | The renderer carries the scenario area alone. The site asks for the date again. [Renderer](https://github.com/zshujia-coder/second-look/blob/17ef90b/web/public/card/second-look-card.js#L176) |
| J9 engineering and OpenAI | Minor | Render either full card or inspect at 390 px. | Numeric bounds for both intervals are visible. | The alternative bounds appear in the SVG accessible name. They have no visible numeric row. [Renderer](https://github.com/zshujia-coder/second-look/blob/17ef90b/web/public/card/second-look-card.js#L185) |
| J10 Maryland | Major | Inspect the new-owner date prompt. | Ask for the deed recording date unless an instrument establishes another transfer date. | The UI and contract say transfer or settlement date. The official form defines transfer using deed recording by default. [Official form](https://dat.maryland.gov/Documents/Accessible%20Documents/Real%20Property%20Miscellaneous%20Forms/Petition%20for%20Review%20or%20New%20Owner%20Appeal%20of%20Real%20Property_0726-A.pdf) |
| J11 Maryland | Minor | Compare the result’s 82.9% explanation to the pipeline’s production and historical train windows. | Describe the coverage as an earlier model backtest and identify the refit separately. | The result says the model had never seen the 6,229 sales, but the production fit includes part of the 2026 test window of the earlier recipe. [Pipeline report](https://github.com/zshujia-coder/second-look/blob/17ef90b/pipeline/REPORT.md) |
| J12 OpenAI | Major | Read the two original Sunrise documents before a demo. | Demonstrate uncued extraction from independent source tables. | Both public documents supply solution text or a pre-filled scenario link. The integration feeds only the original relevant table rows, but the public demonstration copies still give away the answer. [Worksheet](https://second-look-flax.vercel.app/demo-docs/sunrise-dr-measurement.html) · [Appraisal excerpt](https://second-look-flax.vercel.app/demo-docs/sunrise-dr-appraisal-excerpt.html) |
| J13 OpenAI | Minor | Run Sunrise 1,100 and inspect the related correction route on the card. | The correction route offers the official instructions or office link. | It renders the route name as text while the API already provides the details. [Renderer](https://github.com/zshujia-coder/second-look/blob/17ef90b/web/public/card/second-look-card.js#L194) |

# 7. Requests for Claude

**Required for the combined release.** On the public Second Look site, let the homeowner use OpenAI to read a document, compare cited measurements with the state record, explicitly confirm a proposed living area, and see the API-backed scenario, charts and next step on the same site. Make this flow discoverable on the result and accessible from the public demo without a ChatGPT sign-in. Preserve the native plugin as an additional entry point. [Claude's implementation and acceptance plan](./CLAUDE_V1_HANDOFF.md#8-finish-the-in-website-openai-workflow)

1. **J7 blocker.** Verify §1-303 treatment with SDAT and correct both notice and new-owner deadlines in `web/src/lib/routes.ts` before computing the status, days left or primary route. Roll raw dates over applicable weekends and holidays, show the authority, and add the January notice and a new-owner regression. The integration currently relays the source route unchanged.
2. **J10 major.** In `web/src/components/Result.tsx` and the date error and route copy in `web/src/lib/routes.ts`, ask for the recorded deed date, with the supporting-instrument exception. Update `docs/V1_CONTRACT.md` wording while preserving `purchase_date` as the API key.
3. **J1 and J5.** In the result’s next-step strip, show `routes.ask.question` first and move focus to the required date input when present. Lift the stale-assessment caution next to the value, and put filing instructions after the missing-date prompt.
4. **J2.** Add an official “Get your free property record card from SDAT” link in the test-a-fact section of `web/src/components/Result.tsx`.
5. **J4 and J6.** Make scenario comparison rows wrap or stack at 320 px and add a no-overflow check. In brief print styles, keep scenario interpretation with its figures or put a short interpretation on page 1.
6. **J8, J9 and J13.** In `web/public/card/second-look-card.js`, preserve validated date context in the full-check link, display both ranges visibly from the supplied API fields, and show `error_review.how` plus the official link when the scenario asks for record correction. Keep displayed integer values exact by formatting them directly.
7. **J11.** Correct the historical backtest language in `web/src/lib/evidence.ts` and `web/src/components/Result.tsx`. The production estimate was refit and separately calibrated.
8. **J12.** Offer unsolved recording copies in `web/public/demo-docs/`. Keep the source rows and synthetic labels, and remove the explanatory answers and prefilled scenario links.
9. **J3.** Collect a small first-use observation without tracking identities. Report completion, actual sample size and time to identify the assessment date and next step on the methods page if a test can be run.

# 8. Known limitations and any external action still needed from the owner

- The health and correctness of the site API are upstream requirements. The integration performs no valuation or deadline arithmetic. Keep public distribution pending for the filing-date blocker.
- The owner’s signed-in ChatGPT Work account already has the personal plugin. A second account or judge needs its own custom plugin registration. No OpenAI API key was needed for this native Work test. No public plugin listing or review was requested.
- The demo deployment intentionally pins Dec. 5, 2026 for fixture parity. Remove `SL_DEMO_TODAY` for live use after the filing-date fix. The owner still needs to record the final film clip if the hackathon requires a video asset separate from the live chat evidence.
- The scenario widget uses an app-only tool and forwards signed request metadata. This was tested in ChatGPT Work. Other hosts require their own test. The host’s settings may warn that a private tool cannot launch a separate widget. The scenario intentionally updates the existing result card, which worked in the tested host.
