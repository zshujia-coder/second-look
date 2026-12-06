# Second Look: design system ("Ledger")

Design lead, Sat Dec 5 2026. The owner's brief: remove every vibecoded sign, rebuild the hero, look like a professional
SaaS product from a major company, more prebuilt components, patterns/shapes across the site, one cohesive language.

## 1 · References (browsed and measured on 2026-12-05)

Nine live sites were screenshotted at 1440×900 with the project's Playwright and their H1 / body styles read from the
computed DOM. What each does better than the old Second Look, measured, not remembered:

| site | URL | page | H1 (computed) | what we took |
|---|---|---|---|---|
| **Stripe** | https://stripe.com | `#fff`, ink black | 48px / 1.15 / -0.96px, weight 300 | **vertical page rails** (hairlines bounding the content column) with horizontal section seams; the *live figure* above the H1 ("Global GDP running on Stripe: 1.76%") instead of a pill badge; left-aligned hero |
| **Ramp** | https://ramp.com | `#fff` | 64px / 1.0, weight 400 | **hero anatomy**: proof line with a boxed live number → H1 → one-line sub → *input + attached primary button* → product visual on a **16 px dot-grid canvas** with floating UI cards and dashed connectors |
| **Vercel** | https://vercel.com | `#FAFAFA` | Geist 64px / 1.0 / -3.84px (-0.06em), weight 400 | the `#FAFAFA` page with white cards, Geist tracking, **+ crosshair joints** where grid lines cross, black primary buttons |
| Linear | https://linear.app | `#08090A` dark | 64px / 1.0 / -1.4px, 510 | (rejected as the base: near-black + glow is exactly the template look we are leaving) product-UI-as-hero idea kept |
| Clerk | https://clerk.com | `#F7F7F8` | 56px / 64px / -1.96px, 700 | a real component (sign-in card) as the hero visual on a faint grid; tabs over product states |
| Attio | https://attio.com | white | 64px / 0.95 / -1.28px, 600 | product window under a centred hero; quiet secondary button + black primary pair |
| Mercury | https://mercury.com | photo hero | 49px, 480 | restraint: one value line, one action (photo hero not applicable: no stock imagery here) |
| Resend | https://resend.com | black | 96px serif | (rejected: display serif + 3D object is a brand move, not a product move) |
| Redfin, *What is my home worth* | https://www.redfin.com/what-is-my-home-worth | white | 50px / 56px, 600 | the domain pattern itself: **"How much is my house worth?" + one address field + one button** as the entire hero action |

**Chosen base: Stripe + Ramp + Vercel.** Why these three:
- *Type scale:* Vercel proves Geist at 60–64px with ~-0.05em tracking reads as engineered, not decorative. We set the display
  at `clamp(40px, 4.6vw, 62px)`, -0.05em, 600 (one weight heavier than Vercel because our H1 is a question a homeowner
  must read in one glance).
- *Spacing rhythm:* Stripe/Vercel run sections as bands of equal padding (96px desktop, 80px phone) separated by one
  hairline seam, never by colour blocks. That also satisfies the owner's "sections must blend" rule by construction: no
  section has its own background.
- *Hero structure:* Ramp's order (proof line → H1 → sub → input+button → product visual) is the order of a homeowner's
  questions (is this real? → is it for me? → what do I do? → what will I get?).
- *Grid / pattern backgrounds:* Ramp's dot grid for "this is product UI"; Stripe/Vercel rails + joints for page structure.
- *Card anatomy:* Vercel/Stripe: white `#fff` surface, 1px `#E6E6E9` border, a 2-layer whisper shadow, 14px radius,
  header row separated by a hairline, numbers tabular.
- *Data-viz treatment:* Redfin/Zillow result pages keep the map light and the data saturated; we flipped the maps and charts
  to light grounds with flat value-encoded fills.

We copied looks and patterns only. No logos, copy, imagery or code from any of these sites.

## 2 · The direction

The old site was a near-black Linear/Raycast clone with a glowing WebGL particle county, cursor-light borders and a grain
gradient: the most common "AI-built landing page" look of 2025–26. A property-tax checkup is a **financial document tool for
homeowners**; the companies that own that register (Stripe, Ramp, Mercury, Redfin, Zillow) are all light. So: a light,
ledger-like surface, black actions, one brand blue for state and links, and the three verdict colours reserved for data.

## 3 · Tokens (`src/app/globals.css`, `@theme`)

| token | value | use |
|---|---|---|
| `page` | `#FAFAFA` | page |
| `raised` | `#FFFFFF` | cards, popovers, inputs |
| `fill` / `deep` | `#F4F4F5` / `#EDEDEF` | quiet fills, hover rows / tracks |
| `ink` / `ink-2` / `ink-3` | `#0B0B0C` / `#3D3D45` / `#5F5F68` | text; ink-3 ≥ 5.3:1 on page, meta only |
| `line` / `line-2` | `#E6E6E9` / `#D4D4DA` | hairlines / inputs + hovered edges |
| `brand` / `brand-2` / `brand-soft` | `#2346D8` / `#1A36AD` / `#EEF1FD` | links, focus ring, active step, slider |
| `cool` (in line) | `#0C7469` on `#E8F4F1` | verdict colour only |
| `flare` (worth a look) | `#966400` on `#FBF4E2` | verdict colour only |
| `amber` (likely over-assessed) | `#C2410C` on `#FDF0E8` | verdict colour only; also the state's series in charts |
| radius | `sm 6 · md 8 · lg 10 · xl 14 · 2xl 20` | chips · inputs/buttons · — · cards · hero/product frames |
| shadow | `card` (1px+1px whisper) · `pop` (popovers) · `float` (hero card, dropdown) | |
| motion | `--ease-out cubic-bezier(.33,1,.68,1)` · `--dur-1 120ms` · `--dur-2 200ms` · `--dur-3 320ms` | hover · popovers · panels |

**Type roles** (size + leading + tracking bound in one class; no `text-[..] leading-[..]` pairs at call sites for new work):
`.t-display` (hero) · `.t-h1` (page titles) · `.t-h2` (sections) · `.t-h3` · `.t-card-title` (15/600) · `.t-lede` (18) ·
`.t-body` (15) · `.t-small` (13) · `.t-meta` (12, ink-3) · `.t-label` (13/500) · `.t-stat` (big tabular figures).
Geist only; Geist Mono only for the ASCII county and the tax formula. No uppercase anywhere, no monospace labels.

**Buttons:** primary = black (`bg-ink text-white`, 8px radius, inset top highlight); secondary = white with `line-2` border.
Brand blue is never a big button: it marks *state* (the active step, focus, links), so the black CTA stays the one bold thing.

## 4 · The hero (rebuilt)

Left: a proof line with a boxed live figure ("Typical error vs. the state's own value, on 2026 sales: **23% smaller**", read
from `meta.backtest`) → H1 "Is your home assessed too high?" → one-sentence sub → **"Start with your street"** label + the
address field with an attached black **Search** button (does what Enter does) → "Try a real example" + privacy line → the
guide's journey line → three ticked trust facts, each computed from `meta.json` (replication max |diff| of the USD rows,
train/test n, the appeal deadline).

Right: **the product itself**, not an illustration. A white frame with a toolbar, a 16px dot-grid canvas, the county drawn
from the real Census zip polygons (`zips.geojson`) shaded by each zip's share of homes flagged (`zips.json`, flat fill per
zip), a pin on the live "Try a real example" home with a dashed leader to a floating **result card** that shows that home's
real verdict, state's value, our estimate, the model range, the estimated excess tax and its comparable-sales median. The
card is loaded on idle from the same shard the example button uses (so the button then opens instantly). The house number
is dropped from the card (street + zip only): a landing page should not advertise one person's home as over-assessed.
A deadline chip floats top-right. On phones the card sits under the map instead of over it.

The WebGL parcel field is gone: in headless/software GL it was a bright speckle that read as noise, it sat under the text, and
it cost a 1.8 MB `points.bin` on first load. The new hero loads `zips.geojson` (111 KB) + `zips.json`.

## 5 · Pattern language (one family, three members)

1. **Rails + joints** (`.rails`, `.seam`, `<Joints/>`, `<Band/>`): two vertical hairlines bound the 1200px column on every
   page; each section opens with a hairline seam and a small **+** where it meets the rails. This is the page's skeleton.
2. **Dot grid** (`.bg-dots`, 16px): only inside things that are *product* (the hero canvas, the how-it-works vignettes, the
   "check another home" box, the ASCII frames). Dots = "this is the app".
3. **The county** (`components/site/county.tsx`): Prince George's real zip boundaries are the brand motif, in three
   renderings: the shaded product map (hero), hairline line art (closing band), and an **ASCII choropleth** where each zip is
   drawn in a glyph by its real share of homes flagged (`/evidence` intro, 404). Every shape on the site is the county's own
   geometry; nothing is decorative noise.

Plus one faint 48px line grid behind the hero, feathered to nothing at every edge (`.bg-grid .fade-edges`) so it never draws
a seam.

## 6 · Components

Kept / restyled (shadcn base-nova on **Base UI**): `button`, `card`, `badge`, `popover` (now z-70, xl radius, `shadow-pop`),
`tooltip` (z-70), `tabs` (map metric switcher), `table` (comps, replication, ratio study), `accordion` (appeal fine print),
`slider` (what-if, brand range), `command` / cmdk (address search), `chart` (Recharts, tooltip values no longer monospace),
`sheet`, `dialog`, `skeleton`. New site primitives in `components/site/chrome.tsx`: `Band`, `Joints`, `Panel` (the one
card), `Eyebrow` (sentence case), `PageShell` (rails). New: `components/site/county.tsx` (`useCounty`, `CountyLines`,
`AsciiCounty`), `components/hero/HeroVisual.tsx`. The `.kbd` key-cap class is shared with the guide.

Removed (each was a template tell, see §7): `site/spotlight.tsx` (cursor light on borders), `hero/ParcelField.tsx`
(WebGL particles), `ui/border-beam.tsx`, `ui/number-ticker.tsx` + `Figure` (count-up numbers), `bits/DecryptedText.tsx`
(scrambling the tax figure), `bits/ASCIIText.tsx` (a three.js ASCII renderer; replaced by the data-driven ASCII county),
the `GrainGradient` shader band. `three` and `@paper-design/shaders-react` are now unused dependencies (left in
`package.json` for the lead to prune).

The guide agent's tour, journey bar, next-step links, glossary terms and appeal checklist (`components/guide/`) are built
on these tokens; see `COORDINATION.md`.

## 7 · Vibecoded tells: audit and fixes (every route)

| tell | where | fix |
|---|---|---|
| Near-black page + glowing accent ("Linear clone") | all | light Ledger system (§2–3) |
| Over-bright WebGL particle hero that reads as noise, under the text | `/` | product composition from real data (§4) |
| Pill badge above the H1 ("TESTED" chip in a rounded-full) | `/` | Stripe/Ramp proof line with a boxed live figure |
| Radial glow blobs behind the hero, the tax card and the evidence intro | `/`, result, `/evidence` | removed; emphasis = a 4px amber top rule on the excess-tax card |
| Grain-gradient shader band behind the closing CTA | `/` | white card, dot grid, county line art |
| Cursor spotlight on every card border | all | removed (`SpotlightField` unmounted, `.spot` is inert) |
| Monospace uppercase eyebrows ("HOW IT WORKS", "WHY TRUST IT", "RATIO 1.192", "SDAT 2026 REPORT") | all | sentence-case `t-label` / `t-meta`; brand square glyph on section labels |
| "FIG 01 · BACKTEST" figure labels | `/`, `/evidence` | landing: plain labels; evidence: numbered tile + sentence-case name (still citable as "figure 3") |
| Generic three-card "how it works" with icons in tinted squares | `/` | four connected steps, each with a real interface vignette (the search box, the street chip, the three verdicts, the petition with its real deadline) + a CTA |
| Count-up ticker numbers, scrambling "decrypt" on the tax figure | `/`, result | static numbers |
| Two-tone grey headline ("Assessments drive the tax bill. *Most owners…*" in grey) | `/` | one-colour H2 + body sentence |
| Low-contrast grey text walls (`ink-3` paragraphs) | `/`, result, method | body copy on `ink-2`; `ink-3` only for one-line meta |
| Card-in-card nesting (stat tiles inside the homestead card, ratio tiles) | result, `/` | divided stat rows (`divide-x` inside one bordered strip) |
| Inconsistent radii (10/12/14/16/20/22px + rounded-full buttons) | all | 6/8/10/14/20 scale; buttons 8px, chips 6px, pills only for verdict badges |
| Every section the same bordered panel on the same black | `/` | bands separated by seams; panels only where content is a unit |
| Sticky blurred header bar | all | no bar (owner rule): nav sits in the rails, no fill, no border |
| Amber glow `box-shadow` on badges, dots and the gauge marker | result, search | flat colour |
| Dark maps with neon dots | result mini-map, `/map` | light basemap `#F6F6F7`, white zip borders, flat value fills |
| Cool-blue on dark charts (validated on the dark surface) | `/evidence` | brand blue = our model, amber = the state, light grid |
| 404 box-drawing doodle | 404 | the ASCII county + two clear actions |

## 8 · Rules for future work

- Use the role classes and token utilities; never `white/[..]`, raw hex in Tailwind classes, or a `text-[..]` + `leading-[..]` pair.
- Verdict colours mean verdicts. Decoration is ink, line or brand only.
- Any new shape must come from the county's real geometry or the dot/rail system.
- Every number on screen is read from `/data/*` (CONTRACT.md); a missing one says "not measured".
- The black button is the one bold thing per view.
