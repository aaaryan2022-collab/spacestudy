---
name: SpaceStudy
description: Gamified focus app with server-authoritative timer and unlockable spaceship rooms
colors:
  space:
    50: "#f0f4f8"
    100: "#d9e2ec"
    200: "#bcccdc"
    300: "#9fb3c8"
    400: "#829ab1"
    500: "#627d98"
    600: "#486581"
    700: "#334e68"
    800: "#243b53"
    900: "#102a43"
    950: "#0c1e35"
  accent:
    50: "#fef7ee"
    100: "#fdedd6"
    200: "#fad9ac"
    300: "#f6bb73"
    400: "#f2973d"
    500: "#ed7515"
    600: "#de5d0e"
    700: "#bc420c"
    800: "#943610"
    900: "#763012"
    950: "#3e1406"
  success:
    50: "#f0fdf4"
    100: "#dcfce7"
    200: "#bbf7d0"
    300: "#86efac"
    400: "#4ade80"
    500: "#22c55e"
    600: "#16a34a"
    700: "#15803d"
    800: "#166534"
    900: "#14532d"
  warning:
    50: "#fffbeb"
    100: "#fef3c7"
    200: "#fde68a"
    300: "#fcd34d"
    400: "#fbbf24"
    500: "#f59e0b"
    600: "#d97706"
    700: "#b45309"
    800: "#92400e"
    900: "#78350f"
  danger:
    50: "#fef2f2"
    100: "#fee2e2"
    200: "#fecaca"
    300: "#fca5a5"
    400: "#f87171"
    500: "#ef4444"
    600: "#dc2626"
    700: "#b91c1c"
    800: "#991c1c"
    900: "#7f1d1d"
typography:
  display:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "clamp(2rem, 5vw, 3rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
  mono:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  "2xl": "48px"
components:
  button-primary:
    backgroundColor: "{colors.accent.500}"
    textColor: "#ffffff"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.accent.600}"
  button-secondary:
    backgroundColor: "{colors.space.100}"
    textColor: "{colors.space.900}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
    height: "40px"
  button-secondary-hover:
    backgroundColor: "{colors.space.200}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.space.600}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
    height: "40px"
  button-ghost-hover:
    backgroundColor: "{colors.space.100}"
  button-danger:
    backgroundColor: "{colors.danger.500}"
    textColor: "#ffffff"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
    height: "40px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.space.700}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
    height: "40px"
    borderColor: "{colors.space.300}"
    borderWidth: "1px"
  card-default:
    backgroundColor: "#ffffff"
    borderColor: "{colors.space.200}"
    borderWidth: "1px"
    rounded: "{rounded.xl}"
    padding: "24px"
    shadow: "0 1px 2px 0 rgb(0 0 0 / 0.05)"
  card-hover:
    backgroundColor: "#ffffff"
    borderColor: "{colors.accent.300}"
    borderWidth: "1px"
    rounded: "{rounded.xl}"
    padding: "24px"
    shadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)"
  input-default:
    backgroundColor: "#ffffff"
    borderColor: "{colors.space.300}"
    borderWidth: "1px"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
    height: "40px"
    textColor: "{colors.space.900}"
  input-focus:
    borderColor: "{colors.accent.500}"
    ringColor: "rgba(237, 117, 21, 0.2)"
  badge-default:
    backgroundColor: "{colors.space.100}"
    textColor: "{colors.space.700}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  badge-success:
    backgroundColor: "{colors.success.100}"
    textColor: "{colors.success.800}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  badge-warning:
    backgroundColor: "{colors.warning.100}"
    textColor: "{colors.warning.800}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  badge-info:
    backgroundColor: "#dbeafe"
    textColor: "#1e40af"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  badge-danger:
    backgroundColor: "{colors.danger.100}"
    textColor: "{colors.danger.800}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
---

# Design System: SpaceStudy

## Overview

**Creative North Star: "The Mission Control Pod"**

SpaceStudy's visual language is a dark, immersive mission-control environment — deep space blues (#0c1e35 to #102a43) punctuated by a warm, energetic amber-orange accent (#ed7515) that feels like a thruster glow. The aesthetic is purposeful and calm: the UI recedes during focus so the Phaser-rendered spaceship pod and HUD take center stage. Heroicons outline provides consistent, lightweight iconography. Every surface uses tonal layering (space-950/900/800/700) rather than shadows for depth, creating a cohesive "instrument panel" feel.

**Visual anti-references:** No bright backgrounds, no pastel palettes, no rounded-everything Material Design softness, no marketing illustrations. The product is a tool, not a toy — even the gamification is grounded in the spaceship metaphor.

**Key Characteristics:**
- Dark-first: space-950 background, space-900 cards, space-700 borders
- Single accent: amber-orange (#ed7515) for primary actions, progress, focus states
- Three type roles: Space Grotesk (display/headline/title), Inter (body/label), JetBrains Mono (timer/mono)
- Tonal layering over shadows: elevation via background depth, not box-shadow
- Consistent 4px/8px rhythm: spacing, radii, and component padding all snap to the scale
- Phaser canvas is the "hero" surface; React chrome frames it minimally

## Colors

One-sentence palette character: A deep-space near-black foundation with a single warm thruster-orange accent, supported by semantic success/warning/danger colors that stay readable on dark surfaces.

### Primary (Space)
- **Void** (#0c1e35 / space-950): Page background, deepest layer
- **Deep Space** (#102a43 / space-900): Card backgrounds, sidebar, header
- **Nebula** (#243b53 / space-800): Hover states on dark surfaces, input backgrounds
- **Horizon** (#334e68 / space-700): Borders on dark, disabled text
- **Atmosphere** (#486581 / space-600): Muted text, secondary icons
- **Stratus** (#627d98 / space-500): Placeholder text, disabled borders
- **Mist** through **Haze** (space-400 to space-50): Light-mode equivalents (unused in dark-only product)

### Accent (Thruster)
- **Thruster** (#ed7515 / accent-500): Primary buttons, focus rings, progress bars, active nav, circular progress — the single "action" color
- **Thruster Deep** (#de5d0e / accent-600): Primary hover
- **Thruster Core** (#bc420c / accent-700): Active/pressed states
- Lighter steps (accent-50 to accent-400) used only for subtle backgrounds (bg-accent-50 on primary button focus ring offset, toast accents)

### Success (Telemetry Green)
- **Telemetry** (#22c55e / success-500): Completed sessions, streak indicators, success toasts, positive deltas
- Lighter steps for success badge/tosast backgrounds (success-50/100 light, success-900/30 dark)

### Warning (Caution Amber)
- **Caution** (#f59e0b / warning-500): Paused sessions, break state, warning toasts
- Lighter steps for warning badge/toast backgrounds

### Danger (Alert Red)
- **Alert** (#ef4444 / danger-500): Destructive actions (sign out, delete), error toasts, validation errors, notification badge
- Lighter steps for danger badge/toast backgrounds

### Named Rules

**The Single Accent Rule.** Only accent-500/600/700 may appear as interactive foreground (buttons, links, focus rings, progress). No other color carries interactive weight.

**The Dark-First Rule.** All tokens are defined for dark mode as the canonical state. Light-mode values exist in the scale but are not used; the product ships dark-only.

**The Semantic Override Rule.** Success/warning/danger tokens are reserved for system feedback (toasts, badges, inline validation). They never appear as primary actions or navigation.

## Typography

**Display / Headline / Title Font:** Space Grotesk — geometric, technical, slightly wide; feels like ship instrumentation. Used for page titles, stat numbers, spaceship tier names.

**Body / Label Font:** Inter — neutral, highly readable at small sizes; used for all UI copy, form labels, navigation, data rows.

**Mono Font:** JetBrains Mono — tabular numerals for the timer HUD, code-like precision; used anywhere numbers must align (timer, stats, session history).

### Hierarchy
- **Display** (Space Grotesk, 700, clamp(2rem, 5vw, 3rem), 1.1, -0.02em): Page heroes, landing headlines only
- **Headline** (Space Grotesk, 600, 1.5rem, 1.3, -0.01em): Section headers (Dashboard, Spaceship, Stats)
- **Title** (Space Grotesk, 600, 1.125rem, 1.4): Card titles, modal titles, tier names
- **Body** (Inter, 400, 1rem, 1.6): Paragraphs, descriptions, toast messages, form helper text
- **Label** (Inter, 500, 0.875rem, 1.5): Form labels, navigation links, sidebar items, badge text
- **Mono** (JetBrains Mono, 400, 0.875rem, 1.6): Timer digits, session durations, stat values requiring alignment

## Layout

**Grid & Container:** No global grid. Pages use max-w containers (max-w-7xl for dashboard, max-w-md for auth, full-width for game). Content centered with px-4/px-6 horizontal padding.

**Breakpoints (Tailwind defaults):** sm 640px, md 768px, lg 1024px, xl 1280px, 2xl 1536px. Sidebar collapses at lg (left-64 → hidden lg:block).

**Spacing Rhythm:** 4px base unit. Component padding: 16px (md) default, 24px (lg) for cards, 8px (sm) for tight elements. Gap: 16px (md) between cards, 24px (lg) between sections.

**Density:** "Operate" mode — scanable, not airy. Cards use p-6 (24px); buttons h-10 (40px); inputs h-10 (40px). The game view is full-bleed (fixed inset-0 canvas).

## Elevation & Depth

**Philosophy:** Flat with tonal layering. No box-shadow on cards by default (shadow-sm only). Elevation communicated through background depth: space-950 (page) → space-900 (card/sidebar) → space-800 (hover/input) → space-700 (border). Modals and toasts use shadow-xl (0 20px 25px -5px rgba(0,0,0,0.1)) as true overlays.

**Shadow Vocabulary:**
- **shadow-sm** (0 1px 2px 0 rgba(0,0,0,0.05)): Default card
- **shadow-md** (0 4px 6px -1px rgba(0,0,0,0.1)): Card hover
- **shadow-xl** (0 20px 25px -5px rgba(0,0,0,0.1)): Modal, toast, dropdown
- **shadow-glow** (0 0 20px rgba(237, 117, 21, 0.3)): Primary button focus ring glow, active session indicator

**Named Rules**

**The Tonal Elevation Rule.** Depth is background color, not shadow. A "higher" surface is lighter (space-800 > space-900 > space-950).

**The Overlay Rule.** Only modals, toasts, dropdowns, and the mobile nav drawer cast shadows (shadow-xl). Everything else is tonal.

## Shapes

**Corner Radius Strategy:** Consistent rounding per component class.
- **Full** (9999px): Badges, avatar, circular progress, pill buttons (none currently)
- **XL** (16px / rounded-xl): Cards, modals, mobile drawer
- **LG** (12px / rounded-lg): Buttons, inputs, header, sidebar links
- **MD** (8px): Unused currently
- **SM** (4px): Unused currently

**Borders:** 1px solid, always space-200 (light) / space-700 (dark). Active/focus states swap to accent-300/accent-700.

**Clipping:** Only avatar (overflow-hidden rounded-full) and Phaser canvas (fixed inset-0, no border-radius).

## Components

### Button
**Character:** "Instrument panel keys" — 40px tall, labeled with Inter 500, icon gap-2, rounded-lg. Primary gets the thruster glow shadow; secondary/ghost are tonal.

**Variants:**
- **Primary** (bg-accent-500 text-white hover:bg-accent-600 focus:ring-accent-500 shadow-glow): Start session, submit forms, CTAs
- **Secondary** (bg-space-100/space-800 text-space-900/space-100 hover:bg-space-200/space-700): Cancel, back, less prominent actions
- **Ghost** (transparent text-space-600/space-400 hover:bg-space-100/space-800): Tertiary, inline actions
- **Danger** (bg-red-500 text-white hover:bg-red-600): Sign out, destructive
- **Outline** (border-space-300/space-600 text-space-700/space-300 hover:bg-space-50/space-800): Alternative secondary

**States:** focus-visible:ring-2 ring-offset-2 (offset uses page bg), disabled:opacity-50 cursor-not-allowed, loading shows inline spinner.

### Card
**Character:** "Telemetry panel" — p-6, rounded-xl, 1px border, tonal bg. Default sits on space-950 with space-900 bg and space-200/700 border. Hover variant brightens border to accent-300/700 and adds shadow-md.

**Parts:** CardHeader (mb-4), CardTitle (text-lg font-semibold), CardDescription (text-sm text-space-500/400), CardContent, CardFooter (mt-4 flex gap-2).

**Variants:** default, hover, glass (backdrop-blur-lg, white/70 or space-900/70, border-white/20).

### Input
**Character:** "Data entry field" — h-10, rounded-lg, 1px border, pl-4 pr-4. Label above (label class). Focus: border-accent-500, ring-2 ring-accent-500/20. Error: border-red-500, ring-red-500/20, helper text red-500. Dark: bg-space-800, border-space-600, text-space-100.

### Badge
**Character:** "Status pill" — rounded-full, font-medium. Two sizes: sm (px-2 py-0.5 text-xs), md (px-2.5 py-1 text-sm). Five variants: default (space), success, warning, info (blue), danger — each with light/dark bg/text pairs.

### Modal
**Character:** "Overlay panel" — fixed inset-0, backdrop bg-black/50, panel max-w-* rounded-2xl bg-white/space-900 shadow-xl. Header (border-b, p-4) with title (text-lg font-semibold) and optional description + close button. Body p-4. Portal-rendered, body overflow hidden when open.

### Toast
**Character:** "Transient telemetry" — fixed bottom-4 right-4, max-w-sm, animate-in (slide up + fade), exit animate-out (slide right + fade). Four types (success/warning/info/danger) with matching bg/border/text. Icon + title + optional message + dismiss. Role="alert" aria-live="polite".

### Progress (Linear)
**Character:** "Status bar" — rounded-full track (space-200/700), filled bar (accent-500 default, success/warning/danger variants), h-1.5/h-2.5/h-4 sizes. Transition duration-500 ease-out. Optional label row (0 / % / max).

### Circular Progress
**Character:** "Mission timer ring" — SVG stroke-dasharray animation, stroke-linecap round. Size default 64px, stroke 6px. Track space-200/700, fill accent-500 (default) or semantic variants. Center label shows percentage (text-2xl font-bold).

### Avatar
**Character:** "Crew identifier" — 6 sizes (xs 24px → 2xl 96px), circle or square. Image with fallback to initials on colored bg (10-color hash palette: accent, blue, green, purple, pink, indigo, teal, orange, cyan, red). AvatarGroup stacks with -space-x-2 overlap, +N overflow badge.

### Sidebar (Layout Signature)
**Character:** "Ship navigation rail" — fixed inset-y-0 left-0 w-64, bg-white/space-900, border-r. Brand block (h-16, gradient logo + SpaceStudy wordmark in Space Grotesk). Nav links: px-3 py-2.5 rounded-lg, icon+label, active = bg-accent-50/accent-900/30 text-accent-600/400. Sign out at bottom (text-red-600/400).

### Header (Layout Signature)
**Character:** "Command bar" — fixed top-0 right-0 left-0 (lg:left-64) h-16, bg-white/80 space-950/80 backdrop-blur-lg, border-b. Left: mobile menu btn (lg:hidden) + nav links (hidden lg:flex). Right: theme toggle, notification bell (with red dot), user avatar dropdown (profile/settings/sign out) or auth links.

## Do's and Don'ts

### Do
- **Do** use space-950 as page background, space-900 as card/sidebar background, space-700 as borders.
- **Do** use accent-500 for all primary actions, focus rings, progress indicators, active navigation.
- **Do** use Space Grotesk for display/headline/title, Inter for body/label, JetBrains Mono for timer/numbers.
- **Do** use rounded-xl for cards/modals, rounded-lg for buttons/inputs, rounded-full for badges/avatars/circular progress.
- **Do** use tonal layering (space-950 → 900 → 800 → 700) for elevation; reserve shadows for modals/toasts/dropdowns.
- **Do** keep component padding at 16px (md) or 24px (lg); gaps at 16px (cards) or 24px (sections).
- **Do** use Heroicons outline (24px) for all iconography; size h-5 w-5 for inline, h-6 w-6 for standalone.
- **Do** respect dark-only: never design light-mode alternatives; the product ships dark.
- **Do** animate with purpose: animate-in (300ms ease-out) for entrance, transition-all duration-200 for hover/focus, duration-500 for progress.

### Don't
- **Don't** introduce a second accent color (no blue primary, no purple secondary).
- **Don't** use box-shadow on cards for elevation — use tonal backgrounds.
- **Don't** use rounded-full on buttons or inputs (reserved for badges, avatars, circular progress).
- **Don't** use Material-style elevation (dp1/dp2/dp3) — this is tonal, not lifted.
- **Don't** add decorative illustrations, patterns, or imagery to Operate surfaces (dashboard, focus, stats, spaceship, settings).
- **Don't** use font weights other than 400/500/600/700; no 300, no 800, no 900.
- **Don't** break the 4px spacing rhythm — no px-3, py-1, gap-3, etc. (exception: Tailwind's 0.5 steps like p-2.5 are allowed where the design system uses them).
- **Don't** put interactive elements (buttons, links) in toast bodies — toasts are informational only.
- **Don't** replace the Phaser canvas with React for the game view; the canvas is the Experience surface.
- **Don't** use semantic colors (success/warning/danger) for primary actions or navigation — only for feedback.