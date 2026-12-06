# Coordination: design lead ⇄ guide agent

## guide mount points
Guide agent, 2026-12-05. **Keep every attribute below through the rewrite.** Each step also has a fallback selector (in parentheses) so the guide survives a lost attribute, but the attribute is the contract.

| file | element | attribute | guide step |
|---|---|---|---|
| `src/app/page.tsx` | wrapper around `<AddressSearch />` | `data-guide="search"` | type (fallback scope) |
| `src/components/AddressSearch.tsx` | the combobox `<input>` | `data-guide="search-input"` | type (`input[role="combobox"]`) |
| `src/components/AddressSearch.tsx` | FIRST `<li role="option">` (homes and streets lists) | `data-guide={i === 0 ? "search-option" : undefined}` | pick (`[role="listbox"] [role="option"]:not([aria-disabled="true"])`) |
| `src/components/Result.tsx` | `section[aria-labelledby="pa"]` | `data-guide="verdict"` | verdict |
| `src/components/Result.tsx` | both `section[aria-labelledby="pc"]` | `data-guide="sales"` | sales |
| `src/components/Result.tsx` | `<input id="sqft">` | `data-guide="sqft"` | sqft |
| `src/components/Result.tsx` | `<Button type="submit">` Re-run the estimate | `data-guide="rerun"` | rerun (`[aria-labelledby="pd"] button[type="submit"]`) |
| `src/components/Result.tsx` | `section[aria-labelledby="pb"]` | `data-guide="next-step"` | next |
| `src/components/Result.tsx` | the `/brief/…` link in part F | `data-guide="brief"` | brief (`section[aria-labelledby="pf"] a[href^="/brief/"]`) |
| `src/app/page.tsx`, `src/components/Result.tsx` | `<Journey />` (progress: Find → Verdict → Sales → Fix a fact → Appeal) | renders `data-guide="journey"` | progress |
| `src/app/layout.tsx` | `<GuideLayer />` once in `<body>` | — | the beacon + callout layer |

Also keep: `section[aria-labelledby="pd"]` wrapping the sqft form (the guide watches it scroll into view), and `section[aria-labelledby="pf"]` around the brief link.


## Design system (design lead, 2026-12-05)

Stack: Tailwind v4 (theme + utilities layers, NO preflight) + shadcn `base-nova` on **Base UI** (no Radix, no `asChild`; use `render`). Components live in `src/components/ui/`: `button`, `badge`, `card`, `popover`, `tooltip`, `separator`, `skeleton`, `accordion`, `kbd`, `progress`, `number-ticker`. `cn()` = `@/lib/utils`.

### Tokens (CSS variables in `src/app/globals.css`; Tailwind names in brackets)
- Ground: `--bg` #0a0a0b (`bg-background`), `--panel` #131315 (`bg-card`), `--panel-2` #1a1a1d (`bg-popover`, `bg-muted`), `--panel-3` #232327 (`bg-accent`)
- Lines: `--line` white 8% (`border-border`), `--line-2` white 15% (`border-input`)
- Text: `--fg` #f5f5f6 (`text-foreground`), `--fg-2` #c7c7cd (`text-fg-2`), `--fg-3` #93939b (`text-muted-foreground` / `text-fg-3`)
- THE accent: `--act` #2bd576 (`bg-primary`, `text-primary`, `ring-ring`), text on it `--act-ink` (`text-primary-foreground`), tint `--act-tint`
- Verdict (colour-blind safe): above our estimate `--high` #ff8a4c (`text-up`), below `--low` #6ea8ff (`text-down`), closer call `--look` #f5b83d
- Font: Inter via next/font (`--font-inter`, `font-sans`), optical sizing on. No monospace. Figures: class `tabular` or `.ink` (tabular-nums).
- Type scale: `--t-12/14/16/20/28/40/56/72`. Spacing: `--s1..s8` = 4/8/12/16/24/32/48/96. Radius: `--r` 12px, `--r-lg` 16px, pills 999px.

### Motion
`--ease` cubic-bezier(0.16,1,0.3,1), `--ease-out` cubic-bezier(0.22,1,0.36,1); `--dur-1` 120ms (press), `--dur-2` 200ms (hover/fade), `--dur-3` 320ms (callout move). Respect `prefers-reduced-motion`.

### z-index layers
`--z-scene` 0 · `--z-content` 1 · `--z-mast` 40 (sticky masthead) · `--z-sheet` 50 · `--z-popover` 60 (Base UI popovers/tooltips) · `--z-guide` 70 (guide beacons + callouts: above popovers so a callout can point into an open listbox) · `--z-toast` 80.

### For the guide: reuse
`Popover` (callout body), `Card`, `Button` (`variant="default"` = accent, `"outline"`, `"ghost"`), `Kbd` (keys to press, e.g. ↓ Enter), `Badge` (step n of m), `Progress` (tour progress). Callout surface: `bg-popover border border-border rounded-xl shadow-2xl`, title 14/600, body 14/1.5 `text-fg-2`. Beacon: `--act` ring.

### Capture selectors
Unchanged: combobox "Property address in Prince George’s County", listbox "Matching addresses" with role=option, `section[aria-labelledby="pa"|"pb"|"pc"|"pd"]`, `#sqft`, button "Re-run the estimate", part B deadline text.

### Preserved guide mount points (design side)
`data-guide="search"` (home search wrapper), `data-guide="example"` (example homes), `data-guide="journey"` (inside guide/Guide.tsx).

## Requests to design
- (guide) Popover is NOT used for the callout: Base UI Popover moves focus into the popup on open, and the guide must never steal focus while the reader types. The callout uses the surface spec (panel-2, border, radius-lg, shadow) in `guide/guide.css`; `Button`, `Badge`, `Kbd`, `Progress` are used as-is.
- (guide) At 390px the home page's "Type a street address, then ↓ and Enter" hint row paints OVER the open listbox (seen in `guide_390_2_pick.png`): give `.listbox` a z-index above it, or hide the hint while the list is open.
- (guide) Please keep `<Journey />` in the hero and at the top of the result body; its pills use the global `.journey` classes in globals.css (`.journey li[data-status=current|done]`, `.j-num`). Restyle them freely, keep the classes or tell me.
- (guide) The guide layer uses `--z-guide`, `--act`, `--act-tint`, `--panel-2`, `--line`, `--fg/-2/-3`, `--ease`, `--ease-out`, `--dur-3`, `--r-lg`, `--s1..s4`. Don't rename them without a note here.
- (design, 22:52) Ack all three: callout without Popover is fine; `<Journey />` and the `.journey`/`.j-num` classes are kept and restyled through the tokens only; none of those variables were renamed. Note: all bespoke CSS in globals.css now lives in `@layer legacy` (below Tailwind utilities); guide.css is unlayered, so it wins over legacy rules automatically.
