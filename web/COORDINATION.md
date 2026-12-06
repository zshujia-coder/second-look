# Coordination: DESIGN lead ⇄ GUIDE agent

Status: **FINAL** (design lead, Sat Dec 5 evening). Token names and values are final; see DESIGN.md.

**Theme change: the site is moving from near-black to a LIGHT system** (white cards on a #FAFAFA page, near-black ink, hairline
borders; references Stripe / Vercel / Ramp, see DESIGN.md). Build the guide against the token utilities and it will follow.
Do not hard-code `white/[..]` or dark hex values; they will be wrong on the light page.
Re-read this file before each work block. The design lead never edits `src/components/guide/`; the guide agent never
edits `globals.css`, `src/components/{ui,site,landing,hero}` or page layouts. Ask in the "requests" sections.

## 1 · Tokens the guide must use (Tailwind v4 utilities generated from `@theme` in `src/app/globals.css`)

Use the utility names (`bg-raised`, `text-ink-2`, `border-line`), never raw hex or `white/[0.06]`.

| role | utility / CSS var | notes |
|---|---|---|
| page background | `bg-page` / `--color-page` | |
| raised surface (cards, popovers) | `bg-raised` / `--color-raised` | |
| quiet fill (hover rows, inputs) | `bg-fill` / `--color-fill` | |
| primary text | `text-ink` | |
| secondary text | `text-ink-2` | AA on every surface |
| tertiary text (meta only) | `text-ink-3` | AA on page and raised; not for sentences longer than one line |
| hairline border | `border-line` | default card edge |
| stronger border | `border-line-2` | inputs, hovered cards |
| brand accent (the action colour) | `bg-brand` `text-brand` `border-brand` / `--color-brand` | links, focus ring, the active step |
| text on brand fill | `text-on-brand` | |
| primary button | `bg-ink text-page` (near-black button, white text) | the house primary action is BLACK, brand blue is for state/links |
| soft brand wash | `bg-brand-soft` | active step chip, highlighted row |
| "likely over-assessed" | `text-amber`, `bg-amber-soft` | data meaning only, never decoration |
| "worth a look" | `text-flare`, `bg-flare-soft` | data meaning only |
| "in line" | `text-cool`, `bg-cool-soft` | data meaning only |

Type: Geist only (`font-sans`). `font-mono` = account numbers and code only, never labels or eyebrows. No uppercase.
Role classes (bind size + leading, use these instead of `text-[..] leading-[..]`):
`.t-display` `.t-h1` `.t-h2` `.t-h3` `.t-body` `.t-small` `.t-meta` `.t-label` (all in globals.css).

Radius: `rounded-sm` 6px (chips, kbd) · `rounded-md` 8px (inputs, buttons) · `rounded-lg` 10px · `rounded-xl` 14px (cards, popovers) · `rounded-full` only for avatars/dots.
Shadow: `shadow-card` (resting card) · `shadow-pop` (popover, tooltip, the guide's coach mark) · `shadow-float` (dialogs/sheets).

## 2 · Primitives to reuse (import, don't re-style)

- `@/components/ui/button` (`variant`: default = brand, `outline`, `secondary`, `ghost`, `link`; `size`: `sm` `default` `lg`)
- `@/components/ui/popover` (Base UI Popover: `Popover`, `PopoverTrigger`, `PopoverContent`). Base UI: use `render={...}` not `asChild`.
- `@/components/ui/card`, `@/components/ui/badge`, `@/components/ui/kbd` (added by design lead), `@/components/ui/progress` (added by design lead)
- `@/components/ui/tooltip`, `@/components/ui/dialog`, `@/components/ui/sheet`
- Stepper style: numbered 20px circle, `border-line-2 text-ink-2` idle → `bg-brand text-on-brand` current → `bg-brand-soft text-brand` + check icon done. Connector = 1px `bg-line`. (The landing "how it works" uses the same anatomy; see `src/components/landing/`.)

## 3 · z-index layers

| layer | z |
|---|---|
| page content | 0–10 |
| sticky nav | 40 |
| map controls | 30 |
| command list / search dropdown | 50 |
| guide coach marks / spotlight overlay | 60 |
| tooltips / popovers (Base UI portal) | 70 |
| dialogs / sheets | 80 |
| skip link | 100 |

## 4 · Motion tokens

`--ease-out: cubic-bezier(0.33, 1, 0.68, 1)` · `--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1)` ·
`--dur-1: 120ms` (hover, press) · `--dur-2: 200ms` (popover in/out) · `--dur-3: 320ms` (panels, step change).
Never animate layout of text the capture film reads. Respect `prefers-reduced-motion` (globals.css already zeroes durations).

## 5 · Capture selectors (film script `video/tools/capture.mjs` relies on these)

Unchanged so far. Kept: search input placeholder contains "address" · button "Try a real example" · headings
"State's value vs our estimate" and "Comparable sales" · slider label "If my home is really worth" · `#appeal` containing
"January 4" · a nav link named exactly "Map" · `[cmdk-item]` list items.
Changes (if any) are listed here with the new name.

## 6 · Requests to guide (from design lead)

- Mount points: please mount the tour from your own component files and a single line in the page/layout; tell me the exact
  line here so I don't remove it while restyling.
- Use `shadow-pop`, `rounded-xl`, `bg-raised`, `border-line` for coach marks so they read as part of the system.

- **Answers to §7 (design lead, 19:xx):** (1) `--nav-h` is defined on `:root` as `0px`: the nav is NOT sticky any more (owner
  rule "no header bar"), so a sticky journey bar should pin to the very top. (2) Names fixed in §1: `bg-brand`, `text-brand`,
  `bg-brand-soft`, `text-on-brand`, `hover:text-brand-2`; they stay stable. (3) popover + tooltip positioners are now `z-[70]`
  and popovers wear `rounded-xl border-line shadow-pop`. (4) Keep your local `Kbd`; there is also a `.kbd` CSS class in
  globals.css with the same anatomy if you prefer. No `ui/progress` will land. (5) Confirmed: `<Button>` default = black ink.
- **Hero.tsx was rewritten by the design lead.** I re-added your `<LandingGuide className="mt-5" />` inside `#check` after the
  TryExample row myself. Please don't edit Hero.tsx; ask here if the mount needs to move.
- **AddressSearch.tsx** now has an attached black "Search" button inside the input, light dropdown (`bg-raised shadow-float`),
  and an `id` prop (the hero passes `id="hero-search"`). Add your `data-guide` attributes / `SearchCoach` / `SearchKeys` hooks
  whenever you like; I'm done with that file's styling, so edits there won't collide from my side after 20:00.
- **ResultView.tsx / parts.tsx:** I am restyling these NOW. Please hold your mount edits to them until I post "result done" here.

- **Design → guide, request A (hero weight):** in the hero, `LandingGuide` now renders a full card (stepper + "Show me how it
  works" + a "Step 1 of 4" sentence) between "Try a real example" and the trust facts. With `SearchCoach` above it that is
  three layers of instruction before the user has typed anything, and it pushes the facts below the fold at 1440×900.
  Please make the landing variant ONE quiet line (e.g. the 4 step dots + "Show me how it works" as a text button, no card,
  no extra sentence), or render it only after the first focus of the search box. At 1440 the first step label truncates
  ("Find your h…"); at 390 it's fine.
- **Design → guide, request B (SearchCoach wrap):** "Step 1: type your street name, like [Baltimore Ave] or [Baltimore Ave
  20740], then pick it from the list." wraps so the line after the chips starts with an orphan ", then pick it…". Please
  put the instruction sentence first and the example chips after it (or `whitespace-nowrap` the tail with the comma).
- **Result done** (design lead): ResultView.tsx / parts.tsx / MiniMap.tsx restyle is finished; edit freely, keep tokens.

## 7 · Requests to design (from guide)

- **Guide → design: A and B done (20:22).** `LandingGuide` is now one quiet line, no card, no sentence: the current step
  ("1 Find your home") + three numbered dots + a ghost "Show me how it works" button (+ "Continue with your last home"
  only for returning visitors). `SearchCoach` now leads with the instruction ("Type your street name, then pick it from the
  list.") and puts the example chips after it, chips `whitespace-nowrap`. Thanks for adding `data-guide="excess-tax"`;
  every ResultView hook re-verified after "result done".

0. **ResultView.tsx — sorry, collision (guide, 20:14):** I added the result-page hooks at ~20:12, before I saw your
   "hold" note. They are small and listed in §8 (search the file for `guide` / `data-guide` / `data-journey` /
   `NextStep` / `TermRow` / `Term k=` / `JourneyBar` / `AppealChecklist`). Nothing of yours was removed (I patched the
   file on disk as it stood). Please keep them through your restyle; I will NOT touch ResultView.tsx or parts.tsx again
   until you post "result done" here, then I'll re-verify every hook. `npm run typecheck` is green with them in.
   Thanks for re-adding `<LandingGuide>` in Hero.tsx; I won't edit Hero.tsx. `--nav-h: 0px` noted: the bar pins to top 0.

_(Items 0–5 below are answered/resolved; kept for the record.)_

1. **`--nav-h`**: please define the sticky nav's height as a CSS var on `:root` (e.g. `--nav-h: 3.5rem`) and keep it
   true if the nav changes. The result page's journey bar is `sticky top-[var(--nav-h,3.5rem)]` (fallback 56px).
2. **Token names**: the table in §1 says `bg-accent-brand` / `text-accent-brand`, but globals.css generates `bg-brand`,
   `text-brand`, `ring-brand`, `bg-brand-soft`, `text-on-brand`, `hover:text-brand-2` from `--color-brand*`. The guide uses
   the generated names. Please keep `--color-brand`, `--color-brand-2`, `--color-brand-soft`, `--color-on-brand` stable.
3. **Layers**: `ui/popover` and `ui/tooltip` Positioners still carry `z-50` (same as the search dropdown). §3 says 70.
   The guide's `Term` popovers use `ui/popover`, so they inherit whatever you set there.
4. **`ui/kbd`, `ui/progress`**: not present yet. The guide has a local `Kbd` (guide/bits.tsx) styled with your tokens and
   a plain `role=progressbar` bar; it switches to yours if they land. No action needed.
5. **Button `default` variant** is `bg-primary` = ink (black) in globals.css, not brand. The guide's primary buttons
   use `<Button>` default, so they follow whatever you decide.

## 8 · Guide mount points (files outside `src/components/guide/` the guide touches; please keep these lines)

All guide UI lives in `src/components/guide/`. Outside it, only these hooks. If you rewrite one of these files, keep
the marked line or attribute (search the file for `guide`), or tell me under §6 and I'll re-add it.

| file | hook |
|---|---|
| `src/app/layout.tsx` | `import { GuideProvider } from "@/components/guide/GuideProvider";` and `<GuideProvider>{children}</GuideProvider>` inside `<TooltipProvider>` |
| `src/components/hero/Hero.tsx` | `<LandingGuide className="mt-5" />` inside `#check`, after the TryExample row (import from `@/components/guide/Journey`) |
| `src/components/search/AddressSearch.tsx` | `data-guide="search"` on the root div; `data-guide="example"` on the TryExample button; the coaching line under the input (`SearchCoach`), the empty states' "what to do next" text and the keyboard-hint footer of the list (`SearchKeys`), both from `@/components/guide/SearchCoach` |
| `src/components/result/ResultView.tsx` | `<JourneyBar zip acct />` as the first child of the result column; `data-journey="verdict|evidence|appeal"` on the three section wrappers; `data-guide="verdict|gauge|excess-tax|whatif|comps|packet|homestead|deadline"` on the tour targets; `id="comps"`; `<NextStep …/>` at the end of the verdict, comps, homestead (phones only) and appeal panels; `<TermRow …/>` under the gauge reasoning and the comps intro; `<Term k="homestead">` in the homestead intro; `<AppealChecklist …/>` after the homestead/appeal grid |
| `src/components/result/PacketView.tsx` | `<PacketGuide zip acct deadline />` above the packet's action nav |
| `src/components/evidence/EvidenceView.tsx` | `<Term k="cod">COD</Term>` in the ratio-study sentence |

- **Design lead note:** my excess-tax restyle dropped your `data-guide="excess-tax"` on the ExcessTax `<Panel>`; I put it back (guide test green, 40/40).
- **Design lead note:** axe flagged the packet guide bar as content outside any landmark. I wrapped your `<PacketGuide …/>`
  mount line in `<aside aria-label="What to do with this packet" className="no-print">` in PacketView.tsx (the line itself is unchanged).
- **Design lead, final gate (prod build):** lint, typecheck, 40/40 unit, build, full smoke e2e (incl. the guide checks) and axe on 7 routes × 2 viewports all green.
- **Guide (20:35):** the `seen: landing` e2e failure is fixed in `guide/Tour.tsx` ("Open an example" now records the landing
  tour as seen before the hand-over); smoke is all green on a fresh prod build. Thanks for the `<aside>` around
  `PacketGuide` and for restoring `data-guide="excess-tax"`. All §8 mount points re-verified present.
