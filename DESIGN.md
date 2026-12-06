---
name: Second Look
description: The county at night. Every modeled home is a point of light; the interface flies to yours.
replaces: "Drop-out ink form (paper, drop-out green, ultramarine), retired 2026-12-05 at the user's request"
inspiration: "Design principles of Google Research's Language Explorer (dark ground, particle body as the page, fly-to detail panel, bento stat cells, mono micro-labels). No Google branding or assets are used."
colors:
  night: "#060716"
  night-2: "#090b1e"
  panel: "#0d1026"
  panel-2: "#131733"
  panel-3: "#1b2042"
  line: "rgba(196,204,255,0.11)"
  line-2: "rgba(196,204,255,0.22)"
  fg: "#f5f4fc"
  fg-2: "#c8cbe2"
  fg-3: "#959cbf"
  axis: "#aab3d6"
  band: "rgba(95,240,210,0.12)"
  aqua: "#5ff0d2"  # action/link/focus (was periwinkle)
  azure: "#79a2ff"  # data: below our estimate
  aqua-2: "#a9fbe9"
  ember: "#ff6a3d"
  amber: "#ffc53d"
  beacon: "#ffe2c4"
typography:
  display:
    fontFamily: "Albert Sans (next/font, self-hosted)"
    fontSize: "clamp(2.5rem, 1.4rem + 4.6vw, 5.25rem)"
    fontWeight: 300
    lineHeight: 1.02
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Albert Sans"
    fontSize: "clamp(1.375rem, 1.15rem + 0.8vw, 1.75rem)"
    fontWeight: 400
  body:
    fontFamily: "Albert Sans"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  data:
    fontFamily: "Red Hat Mono"
    fontSize: "0.75rem to 1rem"
    use: "micro-labels, figures, addresses, dates, breadcrumbs; tabular numerals"
radii:
  control: "999px (pills: inputs, buttons, chips, zoom)"
  cell: "10px"
  panel: "16px"
---

# Second Look design system: the county at night

> **Palette "Aurora" (2026-12-05 merge):** indigo night ground, one aqua action colour, an ember/amber/white/azure data ramp (orange-vs-blue, colour-blind-safe, every text pairing WCAG AA, lowest fg-3 on panel-3 = 5.85:1). Where the prose below says periwinkle, read aqua for actions and azure for below-estimate points. The guide (journey tracker, opt-in tour, glossary terms) lives in `web/src/components/guide/`.

## Thesis
The county is the interface. A WebGL scene shows ~150,000 sampled modeled homes in Prince George's County as points of light on a dark slab of land: its rim is traced from where the homes stand (build-data writes `public/d/outline.json`; it is said on the page to be no legal boundary), a periwinkle wall fades beneath it, a faint survey grid lies far below, and towns, DC, Virginia and the neighbouring counties are labelled. Height and warmth both encode one fact: how far the state's value sits above Second Look's estimate. Searching a home flies the camera to it; its lettered sales sit on the field and can stand as price stems against an ember plane at the state's value.

## Colour roles
- **Night** (`#050608`) is the ground everywhere; panels are one step lighter (`#0b0d12`), cells another (`#10131a`). Elevation is a hairline border (`line`), never a stacked shadow. The one shadow is the floating listbox and the brief sheet.
- **Points:** cool white = in line; soft blue = below our estimate; **gold** = worth a look; **ember** = state value well above our estimate (the published flag thresholds 0.985 and 1.0725). The same ember and gold colour verdict headlines and the value line's state tick.
- **Periwinkle** (`#8fb0ff`) is the only action/link/focus colour, and the scenario's colour on the value line.
- **Beacon** (`#ffd2b0`) marks "this home": the vertical light, the "This home" tag, the next-step strip and the deadline label.
- The printable brief is a white `.paper` sheet: the same token names re-declared light. `@media print` re-declares them for any printed page.

## Type
Albert Sans in light weights for display (300) and regular body; Red Hat Mono for micro-labels, figures and addresses only (data, not costume). Headings balance; no eyebrows above headings.

## Components
- **Masthead:** wordmark with a beacon ring, centred text nav with a periwinkle underline that scales in for the current page, mono data date at right. Floats transparent over the home scene.
- **Pill search:** 60px pill with a drawn search glyph; listbox is a 16px-radius panel beneath the hint.
- **Example chips:** pills with a verdict-coloured dot.
- **Panels and cells:** result parts are panels; record facts are a bento of cells with a mono label on top and the value below.
- **Next-step strip:** beacon-edged rounded strip that links to part B.
- **Deadline:** large light date, mono route label, "days left" pill (ember when within 14 days).
- **Sales:** lettered white pins; rows stack by container width; hovering or focusing a row lights its point in the scene.
- **Scene chrome:** zoom pill (bottom-left), legend (bottom-left), mono caption (bottom-centre), mono county overview (bottom-right), percent loader.

## Page structures (layout variation)
- **Home: a scroll story.** One fixed scene behind eight chapters; each sets a camera shot (orbit, plan with north up, ember-only emphasis, a fly-in to one home, its sales as heights). Cards alternate left and right over the county; bands (the 45-day clock, the parts bento, ChatGPT flow, proof bento) run full width over a scrim. A numbered chapter rail sits at the right edge on wide screens.
- **Inner pages** open with `PageHead`: title and lede left, the county silhouette (`CountyMark`, same traced outline, towns as dots, optional ZIP highlight) or a live tool right, then a ruled strip of key figures.
- **Reading pages** (method) use `DocShell`: a sticky numbered contents list beside the article.
- **Tools inside pages:** the deadline calculator (appeal guide), ZIP comparison bars (ZIP pages), the gap equation and range comparison (`EvidenceMath`, shared with the ChatGPT explorer's math).
- **Paper props:** the synthetic demo documents and the printable brief are white sheets floating on the night ground.

## Motion
On the home page the particles settle from above while the headline, lede, search and chips settle in sequence (blur-and-rise, exponential ease-out); then scrolling drives the camera from shot to shot, and each chapter reveals as it arrives (cards slide in from their own side, grid items stagger). Inner pages trace the county rim once and grow their bars. On a result, the camera flies from high over the county to the home while a ring pulses outward from it. The other motion is state feedback: the scenario stamp, the median flash and the nav underline. `prefers-reduced-motion` gives a static scene, no orbit and an instant camera; the CSS transitions collapse.

## Rules
- The scene is decoration plus evidence, never the only carrier of a fact: every figure it shows is also in text (legend, overview, sales table).
- Touch never rotates the scene (the page scrolls); mouse and pen drag. The scene pauses offscreen and in hidden tabs.
- No gradients as decoration. Only functional scrims behind text over the field and the beacon wash on the deadline.
- The card renderer (`/card/second-look-card.js`) keeps its data contract with ChatGPT; its colours and type now follow this world (night panel, periwinkle range, gold scenario, ember state), as does the ChatGPT evidence explorer.
