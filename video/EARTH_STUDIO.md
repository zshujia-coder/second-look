# Google Earth Studio: the opening zoom (owner renders, ~15 min)

Earth Studio needs your Google sign-in, so this one is yours: **earth.google.com/studio**.
The film's first 9 seconds play your frames. On the word "every", at 8.6 s, it match-cuts to the same street drawn as parcels.
For the cut to land, **the last frame must look straight down, north up, centred on 39.003, −76.922, about 1,400 m wide.**

I'm giving you a keyframe table and no `.esp` file. Google doesn't document the `.esp` format, and a guessed file that opens wrong would cost more time than typing 5 keyframes.

## 1 · New project

1. **New Project → Blank Project.**
2. Settings: **1920 × 1080**, **30 fps**, duration **00:09:00** (270 frames).
3. Leave Field of View at the default **20°** (Camera Position panel → ⋯ → Field of View). The altitude below assumes it.

## 2 · Keyframes (Camera Position + Camera Rotation)

Type each row into the attribute panel at that time and press the keyframe diamond on every attribute.
Altitude is in metres and **relative to ground** (the default in the altitude dropdown).
Times are **seconds:frames** at 30 fps, as Earth Studio's timeline shows them: 2:15 = 2.5 s, 8:18 = 8.6 s.

| time | longitude | latitude | altitude (m) | heading (rot. Y) | tilt (rot. X) | what you see |
|---|---|---|---|---|---|---|
| 0:00 | −70.000 | 36.000 | 14,000,000 | 0° | 0° | the whole Earth, US east coast |
| 2:15 | −76.800 | 38.900 | 420,000 | 0° | 12° | Maryland and the Chesapeake |
| 4:15 | −76.850 | 38.830 | 90,000 | 0° | 8° | Prince George's County |
| 6:15 | −76.925 | 39.000 | 12,000 | 0° | 0° | College Park |
| 8:18 (8.6 s) | **−76.922** | **39.003** | **2,233** | **0°** | **0°** | **the cut frame: one neighbourhood, top-down** |
| 9:00 | −76.922 | 39.003 | 2,233 | 0° | 0° | hold, still for the crossfade |

* Easing: select all keyframes, then right-click → **Ease In/Out**. For an even zoom, open the altitude curve in the graph editor and make the 0:00 → 6:15 part look like a smooth exponential drop. A straight line rushes the start and crawls at the end.
* Tilt must be back to 0° by 6:15 and heading must stay 0° the whole way, because the parcel field is drawn north-up, top-down.
* Optional: **Clouds off**. **Time of Day** about 11:00 local gives even light with short shadows. Avoid low sun.

### Check the cut frame (important)

Earth Studio doesn't say whether the 20° FOV is horizontal or vertical, so check the frame at 8:18.

* The width should be about **1,400 m**: left edge ≈ lon **−76.9301**, right edge ≈ lon **−76.9139**.
* If your width comes out different, that's fine. Don't fight it. Write the real width into `video/script/film.json → earth.end_view.ground_width_m` and the parcel field will match it.
  (Hover the cursor at the left and right edges and read the lon off the status bar. Width ≈ Δlon × 86,750 m.)

## 3 · Render

**Render → Advanced**: 1920×1080, **JPEG**, quality max, **include attribution ON** (leave it on; see below). Render the full 0:00–9:00.
Earth Studio downloads a zip of `<project>_000.jpeg`, `_001`, …

## 4 · Drop the frames

Unzip **straight into** `~/Desktop/pg-tax-checkup/video/raw/earth/` (the files themselves, not a folder inside it).
`tools/data.py` sorts them by name. Any `.jpg/.jpeg/.png` names work. Then run:

```bash
bash ~/Desktop/pg-tax-checkup/video/tools/build.sh
```

## Attribution (Google's rules)

Earth Studio burns the required attribution (Google Earth plus the imagery providers) into the bottom of each frame. **Keep it visible and don't crop it.**
The film shows your frames full-frame and uncropped, and the end card also credits "Opening imagery: Google Earth".
Google allows Earth Studio renders in videos with that attribution. Before submitting, check the current Earth Studio FAQ / Google Earth brand permissions page in case the terms changed.
