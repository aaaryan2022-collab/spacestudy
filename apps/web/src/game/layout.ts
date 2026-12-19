// Single source of truth for the room's geometry (world units).
// The /game HUD and the Phaser scene both read from here so positions stay in sync.

export const WORLD = {
  width: 1600,
  height: 900,
} as const;

/** Camera follows player with lerp; clamps to these bounds. */
export const CAMERA = {
  lerp: 0.12, // smooth follow
  deadzone: 0, // no deadzone for now
} as const;

/** Walls: collision-only rectangles. Player slides along them. */
export const WALLS = [
  // Outer walls
  { x: 0, y: 0, w: 1600, h: 120 }, // top (window band)
  { x: 0, y: 0, w: 80, h: 900 }, // left
  { x: 1520, y: 0, w: 80, h: 900 }, // right
  { x: 0, y: 870, w: 1600, h: 30 }, // bottom

  // Raised platform edges (desk area)
  { x: 1000, y: 300, w: 50, h: 400 }, // left edge of platform
  { x: 1000, y: 300, w: 600, h: 50 }, // top edge of platform
  { x: 1550, y: 300, w: 50, h: 400 }, // right edge (outer wall handles most)
] as const;

/** Furniture collision bodies (centred on sprite). */
export const FURNITURE_BODIES = [
  { key: 'sofa', x: 280, y: 650, w: 280, h: 100 },
  { key: 'globe_dais', x: 770, y: 660, w: 220, h: 220 }, // circular dais
  { key: 'desk', x: 1310, y: 430, w: 320, h: 140 },
  { key: 'screen', x: 470, y: 430, w: 260, h: 80 },
  { key: 'shelf', x: 1310, y: 770, w: 300, h: 80 },
  { key: 'console', x: 800, y: 860, w: 460, h: 50 },
] as const;

/** Interaction zones. */
export const INTERACTION_ZONES = {
  desk: { x: 1200, y: 360, w: 300, h: 150, label: 'Focus Timer' },
  sofa: { x: 180, y: 600, w: 250, h: 120, label: 'Rest' },
  globe: { x: 700, y: 580, w: 200, h: 200, label: 'View Galaxy' },
} as const;

/** Prop sprites (decorative only; collisions from FURNITURE_BODIES). */
export interface Prop {
  key: string;
  x: number;
  y: number;
  depthOffset?: number; // fine-tune depth sorting
  anim?: 'pulse' | 'twinkle' | 'flicker' | 'none';
  scale?: number;
  flipX?: boolean;
}

export const PROPS: Prop[] = [
  // Background layer (depth 0-10)
  { key: 'window_bg', x: 800, y: 60, depthOffset: -100, scale: 1.0 },
  { key: 'wall_panel_left', x: 40, y: 450, depthOffset: -50, scale: 1.0 },
  { key: 'wall_panel_right', x: 1560, y: 450, depthOffset: -50, scale: 1.0, flipX: true },

  // Floor decorations
  { key: 'floor_glow_1', x: 400, y: 700, depthOffset: -20, anim: 'pulse', scale: 1.2 },
  { key: 'floor_glow_2', x: 1200, y: 700, depthOffset: -20, anim: 'pulse', scale: 1.2 },

  // Furniture (sorted by footY at runtime)
  { key: 'sofa', x: 280, y: 650, depthOffset: 0, scale: 1.0 },
  { key: 'globe', x: 770, y: 660, depthOffset: 0, anim: 'pulse', scale: 1.0 },
  { key: 'globe_dais', x: 770, y: 730, depthOffset: -5, scale: 1.0 }, // sits under globe
  { key: 'desk', x: 1310, y: 430, depthOffset: 0, scale: 1.0 },
  { key: 'chair', x: 1310, y: 540, depthOffset: 10, scale: 1.0 }, // behind desk
  { key: 'monitor_left', x: 1220, y: 380, depthOffset: 20, anim: 'flicker', scale: 1.0 },
  { key: 'monitor_right', x: 1400, y: 380, depthOffset: 20, anim: 'flicker', scale: 1.0 },
  { key: 'plant_large', x: 1180, y: 470, depthOffset: 0, scale: 1.0 },
  { key: 'plant_small', x: 1480, y: 480, depthOffset: 0, scale: 0.7 },
  { key: 'rocket', x: 215, y: 440, depthOffset: 0, scale: 1.0 },
  { key: 'trophy', x: 1520, y: 720, depthOffset: 0, scale: 1.0 },
  { key: 'bookshelf', x: 1310, y: 770, depthOffset: 0, scale: 1.0 },
  { key: 'console', x: 800, y: 860, depthOffset: 0, scale: 1.0 },
  { key: 'screen', x: 470, y: 430, depthOffset: 0, anim: 'flicker', scale: 1.0 },
] as const;

/** NPCs (placeholders for now). */
export interface Npc {
  key: string;
  texture: string;
  name: string;
  x: number;
  y: number;
}

export const NPCS: Npc[] = [
  { key: 'buddy', texture: 'buddy', name: 'StudyBuddy', x: 430, y: 590 },
  { key: 'techstar', texture: 'techstar', name: 'TechStar', x: 1300, y: 520 },
];

/** Suit color palettes (6 colors). */
export const SUIT_COLORS = [
  { id: 'blue', name: 'Cosmic Blue', primary: '#3b82f6', secondary: '#1e40af', accent: '#60a5fa' },
  { id: 'purple', name: 'Nebula Purple', primary: '#8b5cf6', secondary: '#5b21b6', accent: '#a78bfa' },
  { id: 'green', name: 'Aurora Green', primary: '#22c55e', secondary: '#166534', accent: '#4ade80' },
  { id: 'orange', name: 'Solar Orange', primary: '#f97316', secondary: '#9a3412', accent: '#fb923c' },
  { id: 'pink', name: 'Magma Pink', primary: '#ec4899', secondary: '#9d174d', accent: '#f472b6' },
  { id: 'cyan', name: 'Void Cyan', primary: '#06b6d4', secondary: '#164e63', accent: '#22d3ee' },
] as const;

export type SuitColorId = (typeof SUIT_COLORS)[number]['id'];

/** Current player identity — set by GameClient on mount via the auth user. */
export let playerName = 'Pilot';
export let playerSuitColor: SuitColorId = 'blue';
export let playerTexture = 'astronaut_blue'; // base texture key (color appended)

export const PLAYER = {
  speed: 260, // px/s max
  acceleration: 1800, // px/s²
  drag: 2200, // px/s² deceleration
  startX: 800,
  startY: 640,
  // Sprite dimensions (for collision body)
  bodyWidth: 36,
  bodyHeight: 44,
  bodyOffsetY: 8, // feet lower than center
} as const;

/** Called once on client mount to wire the authenticated user's identity. */
export function setPlayerIdentity(name: string, suitColor?: SuitColorId) {
  playerName = name;
  if (suitColor) {
    playerSuitColor = suitColor;
    playerTexture = `astronaut_${suitColor}`;
  }
}

/** Read-only accessors for the scene. */
export function getPlayerName(): string {
  return playerName;
}
export function getPlayerSuitColor(): SuitColorId {
  return playerSuitColor;
}
export function getPlayerTexture(): string {
  return playerTexture;
}

/** Feet-y used to depth-sort a prop (body is centred on the sprite). */
export function propFootY(p: Prop): number {
  return p.y + (p.depthOffset ?? 0);
}