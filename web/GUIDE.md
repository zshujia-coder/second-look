# The live guide

`src/components/guide/` — owned by the guide agent. One next action at a time: a pulsing beacon + ring on the target and a compact callout. It advances on the reader's real actions, never on "Next".

| step | page | target (`data-guide`, then fallback) | advances when |
|---|---|---|---|
| type | `/` | `search-input` / `input[role=combobox]` | the match list appears (options > 0) |
| pick | `/` | `search-option` / first `[role=option]` | route changes to `/home/…` (list empties → back to type) |
| verdict | result | `verdict` / `section[aria-labelledby=pa]` | part C scrolls into view (IntersectionObserver, 1.2 s dwell) |
| sales | result | `sales` / `…pc` | part D scrolls into view |
| sqft | result | `sqft` / `#sqft` | an `input` event on `#sqft` |
| rerun | result | `rerun` / part D submit button | click or form submit |
| next | result | `next-step` / `…pb` | the brief link scrolls into view |
| brief | result | `brief` / part F `/brief/` link | click, or route to `/brief/…` |
| done | — | — | Start over resets |

Skip / Back on every result step (Back never crosses pages). Progress: `<Journey />` (Find → Verdict → Sales → Fix a fact → Appeal) reads the same state.

Rules (`model.ts`, tested in `tests/guide.test.ts`): on by default for a first visit; Hide persists (`secondlook.guide.v3` = `{open, step}` only, never an address or account); `navigator.webdriver` or `?guide=0`/`?tour=0` → nothing renders; `?guide=1`/`?tour=1` forces it on even under webdriver (kept across client navigation), but the reader's own Hide wins for the visit. Callout never takes focus, is `aria-live="polite"`, docks to the bottom under 640 px or when the target is off screen ("Show me" scrolls to it), honours reduced motion, and the beacon/ring are `pointer-events: none`.

Mount points and requests to design: `COORDINATION.md`.
