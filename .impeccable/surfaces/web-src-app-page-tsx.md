---
version: 1
slug: "web-src-app-page-tsx"
primary_target: "web/src/app/page.tsx"
related_targets: ["web/src/app/home"]
---

Scope: the whole web app (home/search, result, print brief, method, county, demo). Mode: Operate (home front door leans Persuade). Replaces the "drop-out ink form" world at the user's request.
Audience/job: PG County homeowner with a notice in hand, often on a phone, plus hackathon judges on laptops: is the state's value high, what evidence, what official step by when.
Must stay: every URL, the API, /card renderer and fixtures, all product logic and copy truth, privacy text, keyboard and screen-reader paths, a light printable brief.

## Direction contract
THESIS: the county is the interface. Every modeled home is a point of light in a live 3D field of Prince George's County; searching a home flies the camera to it and lights its sales. Refuses the civic form, the SaaS card dashboard and a flat map with pins.
OWN-WORLD: near-black night ground (#050608) with panels a step lighter, hairline 1px white-alpha borders, 16px panel radius and pill controls. Points cool white; homes the state values well above our estimate burn ember (#ff7a45), worth-a-look homes gold (#f2c46b). One periwinkle (#8fb0ff) for links and focus. Albert Sans (light display, regular body) with Red Hat Mono for tiny data labels and figures.
STORY: the visitor sees the whole county glowing, understands the ember points are likely over-assessed homes, types an address, rides the camera to their home, reads the verdict, route and date, tests a fact, prints the brief.
FIRST VIEWPORT: home: full-bleed WebGL county field behind a centred light headline at ~5rem, one-line lede, pill search at 640px as the primary action, example homes as pills beneath; corner readouts: zoom controls and legend bottom-left, mono county overview bottom-right, mono caption bottom-centre. Result: scene on the left, camera flown to the home with beacon and lettered sales; right column of black panels with mono breadcrumb, address, next-step strip, bento fact cells.
FORM: seed: none (pinned) — "use https://sites.research.google/languages/language-explorer as a VERY TIGHT inspiration, mimick the design principles used in that website to essentially do a full frontend redesign". Signature interaction: camera fly-to from county overview to the home, with sales rows linked to their points (hover a row, its point flares). Motion grammar: particles assemble on load with a percent counter, slow orbit, exponential ease-out fly-to; reduced motion = static.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
