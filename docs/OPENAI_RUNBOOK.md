# OpenAI tools runbook: the part the judges weight most

The hosts said it out loud: *"This is an OpenAI hackathon… try to stick with OpenAI's resources."* They also said Overall
Best Hack goes to *"the best representation of all the tools OpenAI is giving you."* So each task below is REAL work that you
do in ChatGPT or Codex, and you screen-record it. Every task ends with a check that you also record, because the deck says:
*"Show a prompt and output, verify one result, and explain one limitation."*

Record at 1920×1080 (QuickTime → File → New Screen Recording). Use dark mode in ChatGPT, close everything else, and keep
notifications off. Save the recordings as `video/raw/openai/1_drive.mov`, `2_codex_check.mov` and `3_chatgpt_plugin.mov`.

---

## Verification status

- Tasks 1 and 2 remain pending as recorded demonstrations. The examples below are plans.
- Task 3 ran in signed-in ChatGPT Work on Dec. 5, 2026. Sunrise and Edgewood rendered on the native card after confirmation, including the Edgewood warning. Native screenshots were captured in the Codex browser session. A separate ChatGPT Work run verified the added 2D range and 3D comparable views. The final film clip remains pending. The [Codex report](./CODEX_INTEGRATION_REPORT.md) links the live chats, exact prompts and HTTPS tool traces.

## Task 1: the ChatGPT Google Drive plugin reads the state's own PDFs (about 10 min)

**Job:** pull the facts the product depends on (the tax rates, the published county total, and the appeal deadline rule)
straight from the official documents, as a second read that's independent of our parser.
**Feature it improved:** the excess-tax estimate and the appeal deadline on every result page are used only because two
independent reads agree.

1. Upload the 3 PDFs in `verify/drive_sources/` to a Google Drive folder called **Second Look sources**.
2. In ChatGPT, open Plugins, connect **Google Drive**, start a new chat and type `@Google Drive`, then:

   > In my Drive folder "Second Look sources", read the three SDAT PDFs. Report, quoting the file name and page for each:
   > 1) Prince George's County residential full cash value, base and new, and the % change (2026 Reassessment Report, Table R-1);
   > 2) the 2026-27 real property tax rate per $100 for Prince George's County and for the State of Maryland (Tax Rates PDF);
   > 3) the exact sentence saying when a Petition for Review must be filed (Petition form).
   > Flag anything you could not find. Do not estimate.

3. Copy its numbers into `verify/drive_answers.json` (the template is in `verify/check_drive_answers.py`), then run
   `python3 verify/check_drive_answers.py`. **Record the YES/YES/YES table**: that is your "how we checked it" shot.
4. Limitation to say on camera: the plugin can misread a table. That's why nothing ships until it matches our parser,
   and if they disagree, a person reads the page.

## Task 2: Codex independently re-implements the assessment-fairness statistics (about 15 min)

**Job:** an independent implementation of the IAAO ratio-study statistics (median ratio, COD, PRD, PRB). It must agree with our
pipeline on the exact same sales, or we don't trust either.
**Decision it improved:** whether we're allowed to make the claim *"the state's accuracy looks perfect only on sales it already saw"* (COD 3.9 vs 8.9).

Codex needs the repo: either Codex in the ChatGPT app/web connected to the GitHub repo, or the CLI (`npm i -g @openai/codex`, then
`codex` in the repo folder). Prompt:

> Write `verify/codex_ratio_stats.py` from scratch using ONLY the IAAO Standard on Ratio Studies
> (https://www.iaao.org/wp-content/uploads/Standard_on_Ratio_Studies.pdf). Do NOT open or import anything in `pipeline/`.
> Implement: ratio = assessed / sale_price_adj; outlier trim that keeps ratios within Q1 − 3·IQR … Q3 + 3·IQR; then
> median ratio, COD, PRD, and PRB (Gloudemans: regress (ratio − median)/median on log2 of the value proxy
> 0.5·sale + 0.5·assessed/median, OLS with intercept, slope = PRB).
> Run it on `verify/ratio_sample_in.csv` and `verify/ratio_sample_oos.csv` and print n, median ratio, COD, PRD, PRB for each.
> Then write `verify/test_cross_check.py` asserting your numbers match `web/public/data/meta.json` → `ratio_study.in_sample`
> and `ratio_study.out_of_sample` within 0.001. Run the test and show me the output.

Record the prompt, the diff Codex writes, and the passing test. (Our own replay on the same CSVs: in-sample n 3,341, COD 3.884;
out-of-sample n 2,937, COD 8.935.) If Codex disagrees, that's a real finding: dig in before you film.
Limitation to say: both implementations follow the same IAAO definitions, so if the definitions are wrong, both are wrong. They check the code, not the method.

## Task 3: Codex turns Second Look INTO a ChatGPT plugin (about 45–60 min, the biggest win)

**Job:** a homeowner never has to leave ChatGPT. *"@Second Look is 4321 Example Rd over-assessed, and how do I appeal?"* returns the
verdict, the range, the comps and the right deadline, all read from our verified data files.
**This is the strongest single move for "Plugin & Codex use" and Overall Best Hack:** Codex builds the plugin, and the plugin is the product.

> **Read first (added 2026-12-05 by Claude, V1 site owner):** this prompt predates the deployed V1 site. Where it disagrees with
> `docs/V1_CONTRACT.md`, the contract wins: call `/api/search` instead of re-implementing address matching; take routes and
> deadlines from `/api/parcel` (not from `val_date` alone); the tax figure is **not** a lower bound and not a saving; reuse
> `/card/second-look-card.js` for the widget instead of designing a new one; keep the MCP server outside `web/` unless the owner
> says otherwise. Everything below is kept as the original plan.

Prompt for Codex (in the repo):

> Add a remote MCP server to the Next.js app in `web/` so ChatGPT can use Second Look as a connector/plugin.
> Route: `web/src/app/mcp/route.ts`, using the `mcp-handler` package and `@modelcontextprotocol/sdk` (Streamable HTTP).
> Tools (read-only, no auth, no writes):
> 1. `find_home(address: string)`: normalise the address the same way the site does (`web/src/lib`), find the street in
>    `/data/streets.json`, load `/data/parcels/<zip>.json`, return up to 5 matches with `acct` and `addr`.
> 2. `check_home(acct: string)`: return assessment, model value with its 80% interval, ratio, flag (0/1/2 with its meaning),
>    the estimated excess tax per year (labelled a lower bound), up to 5 comps, `val_date`, and WHICH appeal route applies
>    (`meta.tax.appeal.routes`: Petition for Review by the deadline if val_date is 2025 or 2026; the 45-day notice appeal if 2024).
> 3. `county_facts()`: the replication, backtest, flag precision/recall and limitations from `/data/meta.json`.
> Fetch the data files over HTTP from the deployment's own origin (public/ files are not in the serverless bundle).
> Never return owner names or any homestead status per parcel. Every response must include "not an appraisal".
> Add vitest tests for the address matcher and the appeal-route logic. Run them and `npm run build`.

Then:
1. Deploy (ask Claude or run `vercel --prod` in `web/`). The plugin needs a public HTTPS URL.
2. In ChatGPT, go to **Settings → Apps & Connectors → Advanced → Developer mode**, then **Create** a connector with URL `https://<your-deploy>/mcp`.
   Menu names move; look for "custom connector" or "developer mode".
3. In a new chat: `@Second Look is <a real flagged address from the site's "Try a real example"> over-assessed, and what's my deadline?`
4. **Check it on camera:** open the same address on the website side by side. The same model value, flag and deadline means VERIFIED.
5. Limitation to say: ChatGPT words the answer, but every number comes from the tool output. You can see the raw tool output in developer mode.

## After the three tasks
Fill `web/content/openai-tools.json`. The /method page renders it with the prompt, what it changed, how it was checked,
and the limitation. Then drop the `.mov` files into `video/raw/openai/` and re-render the film (`video/HANDOFF.md`).

## Honesty line for the video
Say what's true: the data pipeline, model and site were built with AI coding help, and the OpenAI tools did the jobs above.
Don't claim Codex wrote code it didn't write. The judges asked "what did Codex change, and how did you verify it?" These three tasks answer that with receipts.
