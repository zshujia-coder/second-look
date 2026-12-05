# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router) + TypeScript, deployed on Vercel from `claude/second-look-v1`. Static data from `web/public/data/` plus small server routes for parcel lookup and the living-area scenario. Confirmed by the owner, 2026-12-05.

## Users

A Prince George's County, Maryland homeowner, often a first-time buyer, holding a new assessment notice or tax bill. They are at home, frequently on a phone, often with the notice in the other hand. They want to know whether the state's value is high, what they should check, and what to do next before a deadline passes. Secondary: hackathon judges (UMD × Startup Shell, AI for Social Good track) who must use it cold, from a phone, without narration.

## Product Purpose

Second Look takes one address and shows: the state's full cash value and its valuation date; an independent model estimate with an honest 80% range; up to five real nearby arm's-length sales; which official route applies (notice appeal, Petition for Review, new-owner appeal, or a property-record correction) with the official deadline and form. Success: a homeowner can say in plain words whether their value looks high, name the evidence, and know their next official step and date.

## Positioning

An independent valuation model that never sees the state's value, a published backtest that reports its failures, and appeal routing quoted word-for-word from SDAT's own pages. A homeowner can change one fact the state may have wrong (living area) and see the actual model respond.

## Operating Context

The SDAT assessment notice, the SDAT Real Property search page (which requires the account number since April 2026), the Petition for Review form 0726-A, the online appeal site, the county's tax bill. Deadlines: Petition for Review due the first working day after January 1 (January 4, 2027 this cycle); notice appeals 45 days from the notice date; new-owner appeals 60 days from transfer.

## Capabilities and Constraints

- Static public data from the pipeline; no accounts, no stored user data.
- No owner or grantor names, no per-parcel Homestead status, no control numbers in any public output.
- Market value (full cash value) is distinct from the phased-in taxable assessment; the product must say which is which.
- The ChatGPT integration (document reading, confirmation, plugin/MCP) belongs to Codex; the site must work by manual entry without it.
- Not an appraisal, not legal or tax advice, not affiliated with any government agency.

## Evidence on Hand

- `web/public/data/`: 316,039 parcels, 47 ZIP shards, comps, meta.json with the backtest, ratio study, rates, appeal routes.
- `pipeline/`: the model, tests, appeal-rule quotes checked against saved SDAT pages.
- `verify/drive_sources/`: the three SDAT source PDFs.
- No user testimonials, no appeal-outcome data (only 231 parcels carry an Appeal Board date). Do not fabricate either.

## Product Principles

1. The homeowner's next step and its official date are never hidden, whatever the model says.
2. Every number shows its source, its date, and its uncertainty.
3. Report what failed as plainly as what held; never overclaim.
4. Privacy claims match behavior exactly.
5. One-handed, phone-first, finishable without help.

## Accessibility & Inclusion

WCAG 2.2 AA. Plain language over jargon. Works with keyboard only, screen readers, 200% zoom, reduced motion, slow devices, and print.
