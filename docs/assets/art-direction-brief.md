# SpaceStudy — Art Direction Brief

Locked visual system for the focus-room game art. Every new asset must follow this
brief or it won't belong in the scene. All art is original placeholder work authored
in-repo; each asset lives in its own file under `apps/web/public/game/` so it can be
swapped with no code changes.

## Game frame

- **Player fantasy:** You pilot a chibi astronaut inside your own study ship. You walk
  around, start a focus timer at the desk, rest on the sofa, and study alongside a
  couple of AI companions. The room should read as a cozy little game, not a dashboard.
- **Core verbs:** walk (WASD), interact (E at desk/sofa/globe), start a Pomodoro session.
- **Engine / renderer:** Phaser 3, 2D sprites, client-only. SVG textures loaded via
  `this.load.image`, rendered with antialias ON, `pixelArt` OFF.
- **Target platform:** desktop browser (Windows dev), responsive web canvas.
- **Camera / view:** side-on 2.5D room, one static screen, depth-sorted by world Y.
  No rotation, no tilemap.
- **Native viewport:** 1600×900 world (`layout.ts` WORLD). Canvas is scaled to fit.
- **Typical asset size on screen:** characters ~80×100 world units; props 200–480 wide.

## Visual system

- **Shape language:** chibi, super-deformed. Big rounded heads, small rounded bodies,
  stubby limbs, soft pill/teardrop silhouettes. Everything round, no sharp corners.
- **Silhouette priorities:** (1) the bubble helmet must read instantly, (2) the suit
  colour separates one character from another, (3) boots/limbs read at the bottom.
- **Value structure:** low-key dark room (values 8–20%) so mid-bright characters (50–85%)
  pop. One warm or cool glow accent per prop, never flat black.
- **Palette roles:**
  - Background hull: `#0a0e1f` base, `#0d1120` bands, `#1a2340` raised panels.
  - Glow accent (cool): `#35e0ff` / `#60a5fa` (windows, floor pools, seams, holograms).
  - Glow accent (warm): `#f97316` / `#fb923c` (secondary floor pool, cozy props).
  - Character suit colours come from `layout.ts` `SUIT_COLORS` — six fixed palettes
    (blue / purple / green / orange / pink / cyan). Do not invent new suits.
  - Skin (behind glass): `#ffe0c2`. Glass: `#ffffff` at low alpha over a faint cyan.
- **Materials / surface cues:** matte soft plastic + brushed dark metal. Rounded bevel
  highlights (a lighter top-edge stroke), subtle inner shadows on recesses.
- **Edge / line treatment:** no visible 1px outlines on props (dark-on-dark). Characters
  may use a very soft dark rim (`#0a0e1f` at ~30%) only where it helps separate from
  background. Rounded caps everywhere.
- **Lighting:** soft top-light, a single glow source per element (window light from top,
  floor pools from below). No hard cast shadows in the asset — the scene draws a blob
  shadow under each character.
- **Detail density:** medium. One focal accent per prop (a screen, a plant, a hologram);
  the rest is quiet. Focal point should survive at 2× smaller.
- **Motion character:** idle bob / squash only (driven in code). Props get gentle
  twinkle/pulse. Nothing fast or bouncy.
- **Explicit exclusions:**
  - **No text, labels, or baked UI chrome inside assets.** Names, timers, XP and room
    labels are drawn by React/Phaser at runtime. An asset containing `<text>` fails review.
  - No light-mode palettes. No light backgrounds.
  - No copied silhouettes/characters from existing games.

## Technical contract

- **Asset dimensions:** keep the exact dimensions listed in `asset-manifest.json`
  (per file). Do not rescale — the scene places and scales by these sizes.
- **Alpha/background:** characters and props = transparent background (no full-canvas
  rect). `room_bg` = opaque full-bleed background. `floor_glow_*` = transparent, radial.
- **Grid/frame:** single static frame per asset (`frames: 1`). Animation is code-driven.
- **Anchor / pivot:** character pivot at bottom-centre of feet; the body image is
  centred (origin 0.5,0.5) and the scene draws the blob shadow at y+18 and the name tag
  above the head. Reserve the **face port** (see below) at a stable spot so an avatar
  image can be composited over it later.
- **Face port (avatar slot):** inside each helmet glass, reserve a circular area of
  radius ≈13u for suits (centred at 40,32 on the 80×100 canvas) and ≈10u for NPCs
  (centred at 30,34 on the 60×90 canvas). The scene's `face` image (the user's chosen
  avatar) will be placed there; until then a neutral default face is drawn so the slot
  isn't empty. Keep this spot stable across all six suits.
- **Filtering / compression:** antialiased, sRGB, no mipmaps. SVG vector, no raster.
- **Naming / folders:** one file per asset, `<key>.svg`, in `apps/web/public/game/`.
  Key names are fixed by `RoomScene.preload()` and `layout.ts` — do not rename.

## Visual target

- **Reference:** `apps/web/references/focus-room-reference.webp` — the approved target
  composition (central planet hologram dais, desk+monitors, sofa, rocket, two chibi
  companions, one purple player).
- **Do:** rounded chibi bubble-helmet characters with visible arms + boots and a
  reserved face port; dark hull interior with one cool central glow.
- **Don't:** greybox debug labels, baked text, flat single-colour rectangles standing
  in for art, light backgrounds.
- **Approval owner / date:** Aryan (project owner) — hero set approved 2026-12-20.
