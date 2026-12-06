# Second Look: the guide

How the site tells a homeowner what this is, what to type, what each number means and what to do next, from the
landing page to a filed appeal. Owner's brief (Dec 5): "a guide/tutorial telling the user how it works and what to click
next and what to type throughout the full workflow", following how major SaaS products do it.

All code: `src/components/guide/`. Mount points outside it are listed in `COORDINATION.md` §8.

## 1 · What we borrowed, and from whom

| pattern | seen in | used here as |
|---|---|---|
| Persistent progress / section tracker | TurboTax's left-rail sections, Stripe onboarding steps, Linear's setup list | `JourneySteps`: 1 Find your home → 2 Read the verdict → 3 Check the evidence → 4 File the appeal. Grid variant under the hero search; sticky bar on the result page (scroll-spy picks the step, click jumps to it); compact strip on the packet page |
| Setup checklist with saved progress | Stripe's account checklist ("the state of each checkbox is stored within your browser"), Appcues/Userpilot checklists ("short, finite, each item a visible outcome") | `AppealChecklist` at the end of the result: check the SDAT facts, print the packet, get the form, file by the deadline, bring the packet. Ticks persist per home in localStorage; progress bar; deadline countdown |
| Pull, not push, help | NN/g "Onboarding tutorials vs contextual help": launch-time tutorials get skipped and forgotten; show help next to the step, easy to dismiss and easy to get back | The tour is **opt-in** ("Show me how it works" on the landing card and the result bar) with a single, dismissible first-visit offer in the corner (never a modal, never steals focus, remembered either way). Everything the tour says is also on the page as inline coaching |
| Coach-mark tour with spotlight | Shepherd.js, driver.js, Intercom/Appcues product tours, Onborda / NextStep for Next.js | `Tour.tsx`: spotlight ring + dim around one element, a card anchored to it with step n of N, Back/Next, ←/→, Esc. Short: 3 landing stops, 9 result stops, one or two sentences each. Hands over from the landing tour to the result tour ("Open an example" → tour continues) |
| Inline "what to type" | Stripe Checkout field hints, Google Places autocomplete, Linear's ⌘K footer | `SearchCoach`: a live line under the box that changes with the step (street → house number), a "Step 2" prompt at the top of the house list, a keyboard footer (↑ ↓ ↵ Esc), and empty states that say exactly what to try next |
| "What now" at the end of a section | Stripe docs "Next steps", Linear changelog CTAs, Vercel's deploy screen | `NextStep`: one line + one action at the end of the verdict, comps, homestead and appeal panels |
| Jargon on hover/tap | Mercury and Ramp dashboards (dotted-underline terms), Stripe docs glossary | `Term` (Base UI Popover, hover or tap), `TermRow` chips under a section, `GlossarySheet` from the result bar. One source of truth: `glossary.ts` |

## 2 · Library choice: our own tour on Base UI Popover

Evaluated: **driver.js** (vanilla, ships its own CSS theme, keyboard nav, but its own focus/ARIA model and styling we'd
fight), **Onborda / NextStep** (Next.js-native, need `motion`, card styling is theirs, no documented focus trap / ARIA /
reduced-motion), **Shepherd.js** (solid a11y, but a second popover engine next to Base UI and a larger bundle).

Chosen: a ~300-line tour on **`@base-ui/react` Popover**, already in the app. Its `Positioner` takes an `anchor`
element (or a virtual one), `Popup` has `initialFocus` / `finalFocus`, Esc handling, `role="dialog"` with
`Title`/`Description` wiring, collision handling and `sticky`. That gives a tour that:

- passes the strict CSP (no CDN, no injected stylesheet, no eval) and React 19 / Next 16 with zero new dependencies;
- is styled only with the design system's tokens (`bg-raised`, `border-line`, `shadow-pop`, `rounded-xl`, `bg-brand`),
  so it follows whatever the design lands on;
- is keyboard-first: focus moves to the card's primary button, ← / → step, Esc or the × ends it, focus returns to
  where it was; each step change is announced in a polite live region;
- never blocks: non-modal, the spotlight is `pointer-events: none`, clicking the page (to try the slider) keeps the
  tour open;
- respects `prefers-reduced-motion` (instant scroll, no spotlight glide, no card transition);
- docks to the bottom edge on phones (virtual anchor) with the target scrolled above it.

## 3 · Rules the guide keeps

- **No invented facts.** Every figure, rule, link and date the guide shows is read from `public/data/meta.json` at
  render time (the 80% range and its measured coverage, the flag cut-offs, the homestead cap, SDAT's deadline wording,
  the petition deadline, the comps rule) or reuses copy already on the site. Without meta, sentences drop the figure.
  The search example street (Baltimore Ave, 20740) is checked against `streets.json` by a unit test; no house number is
  ever suggested.
- **"Not an appraisal" stays visible**: the result banner is untouched, and the checklist's footer repeats it.
- **No per-parcel homestead status, no owner names**: the guide only links to SDAT's own search.
- **Automation is never blocked**: no auto-offer when `navigator.webdriver` is true (Playwright, the demo-film capture,
  the e2e suite) or with `?tour=0`; `?tour=0` also stops a tour carried over from the landing page. `?tour=1` starts
  the tour for the page (handy for demos).
- **Capture selectors unchanged**: search placeholder with "address", "Try a real example", the two headings, the
  slider label, `#appeal`, the "Map" nav link, `[cmdk-item]`.

## 4 · State (localStorage `secondlook.guide.v1`)

`offer` (first-visit offer answered), `seen` (tours finished/closed), `pending` (tour to continue on the next page),
`last` (zip/acct of the last home, for "continue where you left off" on the landing card), `homes[zip/acct]` =
`{ visited steps, checked checklist items }`, capped at 20 homes. Malformed storage falls back field by field.
Pure model + reducer in `model.ts`; `store.ts` is a `useSyncExternalStore` wrapper that syncs across tabs.

## 5 · Files

| file | what |
|---|---|
| `model.ts` | journey, tours, persisted state + reducer, `shouldAutoOffer`, `shouldContinue`, `tourParam` (pure, unit-tested) |
| `store.ts` | localStorage store, `useGuideState`, `useHydrated`, `readEnv` |
| `glossary.ts` | plain definitions built from meta.json |
| `GuideProvider.tsx` | mounted once in the layout: runs the tour, continues hand-overs, shows the offer |
| `Tour.tsx` | spotlight + coach mark, step copy |
| `TourOffer.tsx` | the one-time first-visit offer |
| `Journey.tsx` | `JourneySteps`, `LandingGuide`, `JourneyBar` (result), `PacketGuide` |
| `SearchCoach.tsx` | search coaching line, house-number prompt, keyboard footer, empty states |
| `NextStep.tsx` | end-of-section "what now" |
| `AppealChecklist.tsx` | end-of-flow checklist |
| `Term.tsx` | `Term`, `TermRow`, `GlossarySheet` |
| `bits.tsx` | `Kbd`, media-query hooks, `scrollToTarget` (accounts for the sticky bar) |

Tests: `src/components/guide/__tests__/guide.test.ts` (steps, persistence, webdriver/`?tour=0` skip, tour targets exist
in source, glossary reads meta) and the guided walk in `tests/e2e/smoke.mjs`.
