---
name: Second Look
description: The county at night. Every modeled home is a point of light; the interface flies to yours.
replaces: "Drop-out ink form (paper, drop-out green, ultramarine), retired 2026-12-05 at the user's request"
inspiration: "Design principles of Google Research's Language Explorer (dark ground, particle body as the page, fly-to detail panel, bento stat cells, mono micro-labels). No Google branding or assets are used."
colors:
  night: "#050608"
  night-2: "#08090d"
  panel: "#0b0d12"
  panel-2: "#10131a"
  panel-3: "#161a23"
  line: "rgba(222,230,245,0.10)"
  line-2: "rgba(222,230,245,0.20)"
  fg: "#eef1f6"
  fg-2: "#bcc3cf"
  fg-3: "#8d96a6"
  axis: "#a9b5ca"
  band: "rgba(143,176,255,0.14)"
  periwinkle: "#8fb0ff"
  periwinkle-2: "#b9ccff"
  ember: "#ff7a45"
  gold: "#f2c46b"
  beacon: "#ffd2b0"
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

## Thesis
The county is the interface. A full-bleed WebGL field shows ~150,000 sampled modeled homes in Prince George's County as points of light on a near-black ground, with ZIP lines drawn faintly beneath. Height and warmth both encode one fact: how far the state's value sits above Second Look's estimate. Searching a home flies the camera to it; its lettered sales sit on the field.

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

## Motion
One authored moment per page: on the home page the particles settle from above while the headline, lede, search and chips settle in sequence (blur-and-rise, exponential ease-out), then the county orbits slowly. On a result, the camera flies from high over the county to the home while a ring pulses outward from it. The other motion is state feedback: the scenario stamp, the median flash and the nav underline. `prefers-reduced-motion` gives a static scene, no orbit and an instant camera; the CSS transitions collapse.

## Rules
- The scene is decoration plus evidence, never the only carrier of a fact: every figure it shows is also in text (legend, overview, sales table).
- Touch never rotates the scene (the page scrolls); mouse and pen drag. The scene pauses offscreen and in hidden tabs.
- No gradients as decoration. Only functional scrims behind text over the field and the beacon wash on the deadline.
- The card renderer (`/card/second-look-card.js`) keeps its own styles; it is a contract with ChatGPT and is not part of this world.
