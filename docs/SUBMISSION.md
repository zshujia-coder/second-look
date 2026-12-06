# Second Look: hackathon submission answers

Copy these into the submission form. Every number below comes from the pipeline's outputs (`web/public/data/meta.json`, `pipeline/out/decision.json`, `chatgpt-app/evidence/`).

## Basics
- **Project name:** Second Look
- **Track:** AI for Social Good
- **One line:** A free second opinion on your property-tax assessment in Prince George's County, Maryland, with the evidence and the exact appeal to file.
- **Live site:** https://web-pi-plum-12.vercel.app
- **ChatGPT plugin (MCP endpoint):** https://second-look-chatgpt.vercel.app/mcp
- **Code:** https://github.com/zshujia-coder/second-look (branch `main`)
- **Demo video:** (attach `secondlook_v3.mp4`, or paste its Drive/YouTube link)

## The problem
Every home in Prince George's County gets a value from the state, and that value sets the tax bill. On 2026 sales, about one in three homes sold for less than the state's value (32.3% of 6,229 sales). Appeals are free, but the evidence a homeowner needs (comparable sales, the right appeal route and its deadline) is spread across raw state records and legal pages. Most people never check.

## What we built
Type an address. Second Look shows the state's value next to an independent estimate with an 80% range, the real nearby sales behind it, and which official appeal applies, with its deadline (for most homes, Monday, January 4, 2027). If the state's record has a fact wrong, such as living area, you can change it and re-run the model. It also checks the homestead tax credit: 38.6% of owner-occupied homes (80,822) have no application on file. A live guide walks first-time users through every step, and a printable evidence brief goes with them to the assessor.

## How it works, and how we checked it
- **Data:** Maryland SDAT's public parcel file (316,039 Prince George's parcels, public domain), the state's reassessment report, published tax rates, and the official appeal rules quoted word for word.
- **Replication first:** we rebuilt the state's own published residential total from the raw file to within 0.43%.
- **Model:** a gradient-boosted model trained on 32,919 arm's-length sales (2021–mid 2025), time-adjusted with a repeat-sales index. It never sees the state's value.
- **Backtest on 6,229 later sales it never saw:** within 10% of the sale price 66.6% of the time [95% CI 64.0–69.2], against 55.0% [52.6–57.4] for the state's value scaled to the market. Its 80% range held 82.9% of the time.
- **Flag:** when Second Look flags a home as likely over-assessed, 75.1% were (against a 32.3% base rate).
- **A finding:** on the sales the assessor had already seen, the state's accuracy score (IAAO COD) is 3.9; on later sales it is 8.9, more than double, the pattern the IAAO standard calls a sales-chasing warning sign.

## OpenAI tools
- **Codex built the ChatGPT plugin:** an MCP server with three tools (find a home, check it, test a fact), a native card widget and an evidence explorer, on branch `codex/chatgpt-integration`. It's registered in ChatGPT and used in real chats.
- **Prompt → output:** a homeowner shares a sample measurement sheet. ChatGPT reads 1,100 sq ft above grade (the record says 1,364), cites the document, and asks before using it. After confirmation the plugin re-runs our model: $443,500 → $417,300.
- **Verified:** all 12 live MCP calls returned exactly what our API returns (`chatgpt-app/evidence/mcp-http-parity.json`).

## Responsible design
- It is an estimate, not an appraisal, and says so on every result; it hands people the evidence and the official form rather than filing anything.
- No owner names, no per-home homestead status, nothing a user types is stored.
- ChatGPT words the answer, but every figure comes from the model's tool output, and it asks before using any number from a document.
- One limitation: the model works from public records, so it can't see a home's interior condition or recent renovations; that's why the "test a fact" step exists.

## Team
(add names)
