// Single source of truth for the room's geometry (world units).
// The /game HUD and the Phaser scene both read from here so positions stay in sync.

export const WORLD = {
  width: 1600,
  height: 900,
} as const;

/** Top wall keeps characters below the window/planet band; full side walls. */
export const WALLS = [
  { x: 0, y: 150, w: 1600, h: 14 }, // top (below the window band)
  { x: 0, y: 0, w: 64, h: 900 }, // left
  { x: 1536, y: 0, w: 64, h: 900 }, // right
  { x: 0, y: 886, w: 1600, h: 14 }, // bottom
] as const;

/** The desk zone on the raised platform (right side). E within this range. */
export const DESK_ZONE = { x: 1150, y: 330, w: 340, h: 190 };

/** Current player identity — set by GameClient on mount via the auth user. */
export let playerName = 'NovaDreamer';
export let playerTexture = 'nova';

export const PLAYER = {
  texture: 'nova',
  name: 'NovaDreamer',
  speed: 240, // px/s
  startX: 800,
  startY: 640,
} as const;

/** Called once on client mount to wire the authenticated user's identity. */
export function setPlayerIdentity(name: string, texture?: string) {
  playerName = name;
  if (texture) playerTexture = texture;
}

/** Read-only accessors for the scene. */
export function getPlayerName(): string {
  return playerName;
}
export function getPlayerTexture(): string {
  return playerTexture;
}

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

/**
 * Furniture. `body` is a collision box centred on the sprite (w×h in world
 * units) when present, otherwise the sprite is purely decorative. Depth
 * sorting by feet-y is done at runtime so characters walk in front of /
 * behind furniture.
 */
export interface Prop {
  key: string;
  x: number;
  y: number;
  body?: { w: number; h: number };
}

export const PROPS: Prop[] = [
  { key: 'sofa', x: 235, y: 620, body: { w: 240, h: 90 } },
  { key: 'globe', x: 770, y: 660, body: { w: 190, h: 70 } },
  { key: 'desk', x: 1310, y: 430, body: { w: 290, h: 110 } },
  { key: 'plant', x: 1180, y: 470 },
  { key: 'screen', x: 470, y: 430, body: { w: 230, h: 70 } },
  { key: 'rocket', x: 215, y: 440 },
  { key: 'shelf', x: 1310, y: 770, body: { w: 270, h: 60 } },
  { key: 'console', x: 800, y: 872, body: { w: 430, h: 40 } },
];

/** Feet-y used to depth-sort a prop (body is centred on the sprite). */
export function propFootY(p: Prop): number {
  return p.y + (p.body ? p.body.h / 2 : 0);
}
