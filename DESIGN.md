---
name: Second Look
description: Drop-out ink form. The state's paperwork, re-set so a homeowner can check it.
colors:
  paper: "#fbfcfa"
  paper-2: "#f1f5f2"
  field: "#e7f0eb"
  field-2: "#d6e6dd"
  drop-out-green: "#1e6b50"
  drop-out-green-2: "#2f7d61"
  green-rule: "#9cc2b1"
  green-hair: "#c9ddd3"
  ink: "#14181a"
  ink-2: "#3b4447"
  ink-3: "#5a6467"
  press: "#2340c8"
  press-deep: "#1a31a0"
  press-tint: "#e6eafb"
  above-range: "#b42a1b"
  above-range-tint: "#fbe9e5"
  worth-a-look: "#8a5a00"
  worth-a-look-tint: "#fbf1dc"
typography:
  display:
    fontFamily: "Libre Franklin, Franklin Gothic Medium, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(2rem, 1.35rem + 3vw, 3.5rem)"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Libre Franklin, sans-serif"
    fontSize: "clamp(1.25rem, 1.05rem + 0.9vw, 1.625rem)"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Libre Franklin, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Libre Franklin, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.3
  ink-data:
    fontFamily: "Red Hat Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.35
    fontFeature: "tnum"
rounded:
  sm: "3px"
  lg: "6px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "24px"
  s6: "32px"
  s7: "48px"
  s8: "72px"
components:
  button-primary:
    backgroundColor: "{colors.press}"
    textColor: "{colors.paper}"
    rounded: "{rounded.sm}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.press-deep}"
  input:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "12px 16px"
    height: "52px"
  form-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  part-marker:
    backgroundColor: "{colors.drop-out-green}"
    textColor: "{colors.paper}"
    rounded: "{rounded.sm}"
    size: "28px"
---

## Overview

Second Look is set like a government assessment form whose printed furniture has been "dropped out" to a single green, the way OCR forms print their boxes in a color the scanner ignores. Everything the state or the model *says* is filled into those boxes in black monospaced ink. The page reads as the official paperwork, re-set so that a homeowner can check it: green is the form, black is the data, blue is the only thing you press.

The one signature element is the **value line**: a single horizontal axis that holds the state's value (a heavy tick), Second Look's likely range (a bracket), the five nearby sales (diamonds), and, after a scenario, a dashed second bracket. Every number on that line is stated at the same valuation date.

Motion is limited to one moment: the county dot field inks in on the home page (and is static under reduced motion). Interaction feedback (a scenario re-stamping the bracket, a sale dimming when unticked) shows what changed and nothing else moves.

## Colors

- **Drop-out green** is the form itself: rules, part markers (A–F), field labels, table headers, the range bracket. Never used for data or for anything pressable.
- **Ink** (near-black) is the data: every number, address and date a homeowner might copy. **Ink-2/ink-3** are secondary prose and captions (both ≥ 5.9:1 on paper).
- **Press** (ultramarine) is reserved for links, buttons, focus rings and the scenario bracket — the user's own action.
- **Above-range** (vermilion) appears only when the state's value is above the model's likely range. **Worth-a-look** (amber ink) only for the flag-1 tier. Neither is decoration.
- **Paper / field** are the surfaces: paper for the page, field tints for form boxes and the county map's lowest class.

**The Drop-out Rule.** If it's structure, it's green; if it's a fact, it's black ink; if you can press it, it's blue. A fourth color needs a verdict behind it.

## Typography

Two families, clearly distinct. **Libre Franklin** carries the form: headings in weight 700 with negative tracking (−0.02 to −0.03em), labels at 600, body at 400 with a 68-character measure. **Red Hat Mono** with tabular figures is the ink: dollar amounts, square feet, dates, account numbers and comparable-sale addresses.

**The Filled-in Rule.** A value the state or the model produced is set in mono; the words that explain it are set in Franklin. Never set prose in mono or numbers-for-comparison in proportional figures.

Labels are sentence case, never tracked-out capitals.

## Layout

A single 1,120px page column with 16px side padding on phones and 32px from 768px. The result page is a lettered sequence of parts (A value, B next step, C sales, D test a fact, E bill, F take it with you), because it genuinely is a sequence: the order is the argument. Below 1,100px the sales map stacks under the table; below 640px the sales table becomes stacked rows; below 420px the masthead becomes two rows. Every tap target is at least 44px. No horizontal scroll at 360px.

**The One-Column Argument Rule.** The page argues top to bottom; side-by-side only where two things are compared (table and map, record and scenario).

## Elevation & Depth

Flat. Depth comes from the form's rules and tinted fields, not shadows. White fills mark "write here" boxes (inputs, the check bar, the scenario table) against the paper.

## Shapes

Barely rounded corners: 3px on fields and buttons, 6px on boxed tables and the check bar. Rules are 1px hairlines inside a part and a 2px green rule under each part heading. Map pins are circles; the home is a square — the only square on the map.

## Components

- **Part heading**: green square letter marker (A–F) + heading + a right-aligned muted note, on a 2px green rule.
- **Form fields grid**: label in green Franklin above a mono value, in a hairline-ruled grid (the property facts).
- **Value line** (SVG): described in Overview; legend below; the state tick's color follows the verdict.
- **Address combobox**: ARIA combobox with a listbox of homes or streets; arrow keys, Enter, Escape; announces match counts.
- **Sales table**: letter pin, address with reasons, sold date, sold price, price at the valuation date, living area, a "Use" checkbox per sale; stacked rows on phones.
- **Check bar**: the comparable-sales median with a "only similar sizes" toggle, in a white box with a 2px green border.
- **Scenario compare table**: record vs scenario rows, the changed row tinted press-tint and suffixed "(changed)".
- **Result card** (`/card/second-look-card.js`): the same language at card size for the ChatGPT widget.

## Do's and Don'ts

- Do keep every number traceable: a value on screen has a date and a source within one glance.
- Do keep blue for things you can press, and only those.
- Don't add gradients, glows, shadows, glassmorphism, or a second accent.
- Don't put numbers in Franklin or prose in mono.
- Don't use red or amber for decoration; they are verdicts.
- Don't add entrance animations to sections; the county field is the one motion moment.
