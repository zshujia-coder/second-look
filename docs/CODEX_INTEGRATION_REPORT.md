# 1. Status

**Partly done.** Implementation and fixture-based MCP tests pass. HTTPS deployment, live HTTP parity, and the signed-in ChatGPT recording are being verified. A V1 filing-date blocker is listed for Claude in section 7. This report is the continuity checkpoint.

# 2. Branch and final commit hash

- Branch `codex/chatgpt-integration`, forked at `17ef90bbb0e2c6f7be909c53a8bee8387c0f9836`.
- Site commit tested `17ef90b`, verified by `GET /api/version`. [Live API version](https://second-look-flax.vercel.app/api/version)
- Initial implementation pushed as `4f8681b39ae1f8f4647a79bff6fe1cb78e7babe0`. The first MCP-only Vercel build required an explicit public output directory. This branch adds that independently of the website deployment.

# 3. What was built

- Standalone integration in `chatgpt-app/`. `api/mcp.js` serves Streamable HTTP, `src/mcp.js` registers the three tools and widget, `src/upstream.js` relays the existing API, and `src/documents.js` limits synthetic source input to actual relevant source rows.
- `src/widget.js` reuses Claude’s renderer and supplies the scenario confirmation control. The app-only tool checks the signed widget receipt and rejects the unchanged area before contacting the scorer.
- Run `npm ci`, `npm run build`, `npm test`, and `npm start` from `chatgpt-app/`. [Local, deploy, and ChatGPT setup](../chatgpt-app/README.md)

# 4. Parity results

Fixture-based MCP tests pass, including both scenarios, exact structured output, two source excerpts, and denial before a valid confirmation receipt. The first deployed HTTPS test also passed and captured twelve calls. The evidence will be regenerated after the native widget fix. [HTTPS parity trace](../chatgpt-app/evidence/mcp-http-parity.json)

# 5. Live ChatGPT run evidence

Signed-in ChatGPT Work installed the personal plugin. Sunrise search and address confirmation, the two document citations, missing date, and an explicit widget click were observed. The scenario action succeeded, but a host globals refresh restored the baseline card. The integration retains the returned scenario on host updates and is being redeployed for native retest. The first prompt response also described an arithmetic relationship between document fields, so the model instructions now disallow such reasoning explicitly and the extracted rows omit room dimensions. [Exact evaluation prompts](../chatgpt-app/evidence/PROMPTS.md)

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
- ChatGPT sign-in and personal custom plugin availability are required for the native review. Screenshots of browser or MCP simulation must be labeled as such until the real flow is seen.
- The scenario widget requires support for app-only tools and forwarding the signed request metadata. Verify on the target ChatGPT surface during registration and recording.
