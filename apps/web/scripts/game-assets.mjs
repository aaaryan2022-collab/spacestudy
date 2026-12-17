// Generates placeholder PNG art for the /game room into public/game/.
// Run: node scripts/game-assets.mjs   (from apps/web)
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const OUT = path.resolve(import.meta.dirname, '../public/game');
mkdirSync(OUT, { recursive: true });

async function png(name, svg) {
  await sharp(Buffer.from(svg)).png().toFile(path.join(OUT, name));
  console.log('wrote', name);
}

// ---------- room background: floor, walls, window only (no furniture) ----------
const stars = Array.from({ length: 26 }, (_, i) => {
  const x = 500 + ((i * 173) % 600);
  const y = 26 + ((i * 97) % 84);
  const r = i % 3 === 0 ? 3 : 2;
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#dfe8ff" opacity="${0.5 + (i % 5) * 0.1}"/>`;
}).join('');

const hLines = Array.from({ length: 6 }, (_, i) =>
  `<line x1="90" y1="${230 + i * 105}" x2="1510" y2="${230 + i * 105}" stroke="#33406b" stroke-opacity="0.35" stroke-width="3"/>`
).join('');
const vLines = Array.from({ length: 9 }, (_, i) =>
  `<line x1="${250 + i * 140}" y1="155" x2="${250 + i * 140}" y2="835" stroke="#33406b" stroke-opacity="0.2" stroke-width="3"/>`
).join('');

const roomBg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs>
    <linearGradient id="flr" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#283356"/>
      <stop offset="1" stop-color="#1a2340"/>
    </linearGradient>
    <radialGradient id="pl" cx="0.35" cy="0.3" r="0.9">
      <stop offset="0" stop-color="#6f9bff"/>
      <stop offset="0.55" stop-color="#3f6fd8"/>
      <stop offset="1" stop-color="#1d3a8f"/>
    </radialGradient>
  </defs>
  <rect width="1600" height="900" fill="#101529"/>
  <rect x="0" y="0" width="1600" height="150" fill="#1a2140"/>
  ${Array.from({ length: 7 }, (_, i) => `<line x1="${120 + i * 220}" y1="0" x2="${120 + i * 220}" y2="150" stroke="#232c4d" stroke-width="6"/>`).join('')}
  <!-- window with blue planet -->
  <rect x="470" y="14" width="660" height="118" rx="52" fill="#070c1d" stroke="#4a5c95" stroke-width="8"/>
  ${stars}
  <circle cx="950" cy="76" r="62" fill="url(#pl)"/>
  <path d="M896 58 q54 20 108 -8" stroke="#7fb0ff" stroke-width="8" fill="none" opacity="0.5"/>
  <path d="M902 92 q48 14 96 -4" stroke="#24408f" stroke-width="7" fill="none" opacity="0.7"/>
  <circle cx="880" cy="38" r="10" fill="#9fb4ff" opacity="0.8"/>
  <rect x="480" y="24" width="640" height="98" rx="44" fill="none" stroke="#35e0ff" stroke-opacity="0.3" stroke-width="3"/>
  <!-- door, top right -->
  <rect x="1428" y="18" width="118" height="108" rx="16" fill="#131a30" stroke="#3d4d7d" stroke-width="6"/>
  <rect x="1444" y="34" width="86" height="76" rx="10" fill="#1e2a50"/>
  <rect x="1482" y="34" width="10" height="76" fill="#35e0ff" opacity="0.45"/>
  <!-- corner console, top left -->
  <rect x="84" y="26" width="210" height="96" rx="14" fill="#182040" stroke="#2c3a68" stroke-width="5"/>
  <rect x="104" y="46" width="70" height="10" rx="5" fill="#35e0ff" opacity="0.5"/>
  <rect x="104" y="68" width="110" height="10" rx="5" fill="#35e0ff" opacity="0.3"/>
  <circle cx="252" cy="100" r="7" fill="#f5c542" opacity="0.8"/>
  <!-- wall trim -->
  <rect x="0" y="138" width="1600" height="12" fill="#0d1226"/>
  <rect x="0" y="150" width="1600" height="4" fill="#35e0ff" opacity="0.35"/>
  <!-- side walls -->
  <rect x="0" y="0" width="64" height="900" fill="#182040"/>
  <rect x="1536" y="0" width="64" height="900" fill="#182040"/>
  <rect x="52" y="200" width="8" height="220" rx="4" fill="#35e0ff" opacity="0.4"/>
  <rect x="52" y="480" width="8" height="220" rx="4" fill="#35e0ff" opacity="0.4"/>
  <rect x="1540" y="200" width="8" height="220" rx="4" fill="#35e0ff" opacity="0.4"/>
  <rect x="1540" y="480" width="8" height="220" rx="4" fill="#35e0ff" opacity="0.4"/>
  <!-- floor -->
  <rect x="64" y="154" width="1472" height="746" fill="url(#flr)"/>
  ${hLines}
  ${vLines}
  <!-- circular dais where the hologram globe stands -->
  <ellipse cx="770" cy="690" rx="205" ry="98" fill="#2b3a68" stroke="#41538f" stroke-width="6"/>
  <ellipse cx="770" cy="690" rx="130" ry="56" fill="#243056"/>
  <ellipse cx="770" cy="690" rx="166" ry="76" fill="none" stroke="#35e0ff" stroke-width="3" opacity="0.5"/>
  <!-- raised desk platform -->
  <rect x="1120" y="300" width="400" height="250" rx="26" fill="#2a3560" stroke="#3d4d7d" stroke-width="5"/>
  <rect x="1140" y="318" width="360" height="214" rx="18" fill="#34427a"/>
  <rect x="1120" y="544" width="400" height="8" rx="4" fill="#35e0ff" opacity="0.4"/>
  <!-- trophy shelf -->
  <rect x="1150" y="700" width="330" height="150" rx="20" fill="#241f42" stroke="#3d3670" stroke-width="5"/>
  <rect x="1150" y="706" width="330" height="10" rx="5" fill="#35e0ff" opacity="0.25"/>
  <!-- entry console, bottom -->
  <rect x="560" y="838" width="480" height="62" rx="18" fill="#182040" stroke="#2c3a68" stroke-width="5"/>
  <rect x="620" y="862" width="360" height="10" rx="5" fill="#35e0ff" opacity="0.4"/>
</svg>`;

// ---------- furniture sprites (separate, transparent background) ----------
const sofa = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="230" viewBox="0 0 320 230">
  <ellipse cx="160" cy="216" rx="140" ry="10" fill="#0a0e1f" opacity="0.35"/>
  <rect x="16" y="70" width="52" height="140" rx="24" fill="#3872a8" stroke="#0d1126" stroke-width="6"/>
  <rect x="40" y="60" width="260" height="150" rx="30" fill="#2e5f92" stroke="#0d1126" stroke-width="6"/>
  <rect x="60" y="84" width="100" height="90" rx="18" fill="#3872a8"/>
  <rect x="170" y="84" width="110" height="90" rx="18" fill="#3872a8"/>
  <rect x="52" y="150" width="238" height="44" rx="16" fill="#35689f"/>
</svg>`;

const globe = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="260" viewBox="0 0 300 260">
  <path d="M110 200 L90 118 L210 118 L190 200 Z" fill="#35e0ff" opacity="0.12"/>
  <ellipse cx="150" cy="216" rx="126" ry="36" fill="#243056" stroke="#3f5290" stroke-width="5"/>
  <ellipse cx="150" cy="206" rx="96" ry="26" fill="#2c3a68"/>
  <rect x="52" y="196" width="44" height="30" rx="8" fill="#3d4d7d" stroke="#0d1126" stroke-width="4"/>
  <rect x="204" y="196" width="44" height="30" rx="8" fill="#3d4d7d" stroke="#0d1126" stroke-width="4"/>
  <circle cx="150" cy="200" r="8" fill="#f5c542"/>
  <circle cx="150" cy="104" r="62" fill="#58a6ff" stroke="#24408f" stroke-width="5"/>
  <path d="M104 84 q20 12 44 6 q26 -6 44 10 q-10 22 -34 20 q-30 -4 -54 -12 z" fill="#3ddc97" opacity="0.85"/>
  <path d="M128 128 q18 -6 34 4 q-14 12 -30 8 z" fill="#3ddc97" opacity="0.7"/>
  <ellipse cx="150" cy="108" rx="88" ry="20" fill="none" stroke="#9ff1ff" stroke-width="5" opacity="0.85"/>
  <circle cx="84" cy="74" r="5" fill="#9ff1ff"/>
  <circle cx="216" cy="130" r="4" fill="#9ff1ff"/>
  <circle cx="180" cy="52" r="4" fill="#dfe8ff"/>
</svg>`;

const desk = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="200" viewBox="0 0 380 200">
  <ellipse cx="180" cy="192" rx="170" ry="8" fill="#0a0e1f" opacity="0.35"/>
  <rect x="30" y="96" width="300" height="30" rx="10" fill="#b06a3f" stroke="#0d1126" stroke-width="5"/>
  <rect x="46" y="126" width="18" height="62" rx="6" fill="#8a5433"/>
  <rect x="296" y="126" width="18" height="62" rx="6" fill="#8a5433"/>
  <rect x="52" y="34" width="92" height="58" rx="8" fill="#0f1a2e" stroke="#4a5c95" stroke-width="5"/>
  <rect x="62" y="44" width="72" height="38" rx="4" fill="#1d3a6f"/>
  <rect x="160" y="24" width="84" height="72" rx="8" fill="#0f1a2e" stroke="#4a5c95" stroke-width="5"/>
  <rect x="170" y="34" width="64" height="52" rx="4" fill="#14526f"/>
  <rect x="70" y="88" width="120" height="10" rx="5" fill="#202a4d"/>
  <rect x="308" y="60" width="26" height="80" rx="10" fill="#3a4775" stroke="#0d1126" stroke-width="4"/>
  <rect x="300" y="130" width="44" height="18" rx="8" fill="#3a4775" stroke="#0d1126" stroke-width="4"/>
  <rect x="312" y="148" width="20" height="44" rx="6" fill="#2b2f45"/>
  <circle cx="322" cy="66" r="6" fill="#35e0ff" opacity="0.8"/>
</svg>`;

const plant = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="150" viewBox="0 0 120 150">
  <ellipse cx="60" cy="142" rx="42" ry="7" fill="#0a0e1f" opacity="0.35"/>
  <path d="M60 84 q-26 -34 -44 -30 q6 26 44 34" fill="#3fae6f"/>
  <path d="M60 84 q26 -34 44 -30 q-6 26 -44 34" fill="#2e8f5b"/>
  <path d="M60 84 q-4 -44 8 -56 q16 14 8 56" fill="#3fae6f"/>
  <path d="M38 88 h44 q4 26 -2 36 q-1 6 -6 8 h-28 q-5 -2 -6 -8 q-8 -10 -2 -36" fill="#e8e3f0" stroke="#0d1126" stroke-width="5"/>
  <rect x="34" y="84" width="52" height="14" rx="7" fill="#f5f2fa" stroke="#0d1126" stroke-width="4"/>
</svg>`;

const rocket = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="180" viewBox="0 0 120 180">
  <ellipse cx="60" cy="170" rx="40" ry="7" fill="#0a0e1f" opacity="0.35"/>
  <rect x="34" y="150" width="52" height="20" rx="6" fill="#2b3a68" stroke="#0d1126" stroke-width="4"/>
  <path d="M42 96 L20 128 L42 122 Z" fill="#e05252" stroke="#0d1126" stroke-width="4"/>
  <path d="M78 96 L100 128 L78 122 Z" fill="#e05252" stroke="#0d1126" stroke-width="4"/>
  <path d="M60 20 q22 26 22 70 l0 34 q-22 14 -44 0 l0 -34 q0 -44 22 -70" fill="#f5f2fa" stroke="#0d1126" stroke-width="5"/>
  <circle cx="60" cy="84" r="14" fill="#7fe7ff" stroke="#0d1126" stroke-width="4"/>
  <path d="M52 132 q8 18 16 0 l6 20 q-14 10 -26 0 z" fill="#f5c542" opacity="0.9"/>
</svg>`;

const screen = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="210" viewBox="0 0 300 210">
  <ellipse cx="150" cy="202" rx="130" ry="7" fill="#0a0e1f" opacity="0.35"/>
  <rect x="84" y="164" width="12" height="40" rx="4" fill="#2b3a68"/>
  <rect x="204" y="164" width="12" height="40" rx="4" fill="#2b3a68"/>
  <rect x="10" y="14" width="280" height="152" rx="14" fill="#1a2140" stroke="#3d4d7d" stroke-width="6"/>
  <rect x="26" y="30" width="248" height="120" rx="8" fill="#0d1530"/>
  <circle cx="70" cy="76" r="22" fill="none" stroke="#9ff1ff" stroke-width="4"/>
  <circle cx="70" cy="76" r="12" fill="#58a6ff"/>
  <path d="M46 92 q24 12 48 0" fill="none" stroke="#35e0ff" stroke-width="4"/>
  <text x="106" y="66" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="#e8e3f0">Focus Together.</text>
  <text x="106" y="94" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="#7fe7ff">Achieve More.</text>
  <text x="106" y="126" font-family="system-ui, sans-serif" font-size="16" fill="#5b6b95">0 / 25</text>
  <rect x="26" y="30" width="248" height="120" rx="8" fill="none" stroke="#35e0ff" stroke-opacity="0.35" stroke-width="3"/>
</svg>`;

const shelf = `<svg xmlns="http://www.w3.org/2000/svg" width="310" height="150" viewBox="0 0 310 150">
  <rect x="140" y="14" width="30" height="16" rx="4" fill="#f5c542"/>
  <path d="M130 30 h54 q0 34 -27 40 q-27 -6 -27 -40" fill="#f5c542" stroke="#0d1126" stroke-width="5"/>
  <path d="M130 38 q-16 -4 -20 -18 q20 4 24 14" fill="#f5c542" stroke="#0d1126" stroke-width="4"/>
  <path d="M184 38 q16 -4 20 -18 q-20 4 -24 14" fill="#f5c542" stroke="#0d1126" stroke-width="4"/>
  <rect x="128" y="112" width="54" height="14" rx="4" fill="#c9a136"/>
  <rect x="150" y="76" width="10" height="40" fill="#f5c542"/>
  <rect x="12" y="70" width="90" height="10" rx="3" fill="#35e0ff" opacity="0.5"/>
  <rect x="24" y="58" width="66" height="64" rx="8" fill="#3a4775" stroke="#0d1126" stroke-width="4"/>
  <rect x="120" y="40" width="14" height="74" rx="3" fill="#5b4bd6" stroke="#0d1126" stroke-width="3"/>
  <rect x="138" y="46" width="14" height="68" rx="3" fill="#3fae6f" stroke="#0d1126" stroke-width="3"/>
  <rect x="156" y="42" width="14" height="72" rx="3" fill="#e8873c" stroke="#0d1126" stroke-width="3"/>
  <rect x="228" y="30" width="64" height="84" rx="8" fill="#0f1a2e" stroke="#4a5c95" stroke-width="4"/>
  <text x="238" y="80" font-family="system-ui, sans-serif" font-size="14" fill="#35e0ff">XP+</text>
</svg>`;

// ---------- chibi astronauts ----------
function astronaut({ suit, skin, hair, extra = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="160" viewBox="0 0 128 160">
  <ellipse cx="64" cy="154" rx="36" ry="7" fill="#0a0e1f" opacity="0.35"/>
  <rect x="38" y="138" width="22" height="18" rx="8" fill="#232c4d" stroke="#0d1126" stroke-width="4"/>
  <rect x="68" y="138" width="22" height="18" rx="8" fill="#232c4d" stroke="#0d1126" stroke-width="4"/>
  <rect x="18" y="88" width="18" height="42" rx="9" fill="${suit}" stroke="#0d1126" stroke-width="4"/>
  <rect x="92" y="88" width="18" height="42" rx="9" fill="${suit}" stroke="#0d1126" stroke-width="4"/>
  <circle cx="27" cy="132" r="9" fill="#e8e3f0" stroke="#0d1126" stroke-width="3"/>
  <circle cx="101" cy="132" r="9" fill="#e8e3f0" stroke="#0d1126" stroke-width="3"/>
  <rect x="36" y="78" width="56" height="68" rx="24" fill="${suit}" stroke="#0d1126" stroke-width="4"/>
  <circle cx="64" cy="102" r="6" fill="#7fe7ff"/>
  <circle cx="64" cy="50" r="42" fill="#cfe3ff" opacity="0.22"/>
  <circle cx="64" cy="50" r="27" fill="${skin}" stroke="#0d1126" stroke-width="4"/>
  <path d="M37 50 a27 27 0 0 1 54 0 z" fill="${hair}"/>
  <circle cx="55" cy="56" r="3.5" fill="#10142a"/>
  <circle cx="73" cy="56" r="3.5" fill="#10142a"/>
  <path d="M56 65 q8 6 16 0" stroke="#10142a" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${extra}
  <circle cx="64" cy="50" r="34" fill="#dfeaff" opacity="0.25" stroke="#ffffff" stroke-width="3"/>
  <path d="M44 38 a26 26 0 0 1 12 -14" stroke="#ffffff" stroke-width="3" fill="none" opacity="0.8" stroke-linecap="round"/>
  <ellipse cx="64" cy="88" rx="30" ry="9" fill="none" stroke="#cfd8ff" stroke-width="4" opacity="0.9"/>
</svg>`;
}

const nova = astronaut({ suit: '#5b4bd6', skin: '#f2c9a8', hair: '#5a3a22' });
const buddy = astronaut({ suit: '#e8873c', skin: '#f2c9a8', hair: '#2b2f45' });
const techstar = astronaut({
  suit: '#3fae6f',
  skin: '#f2c9a8',
  hair: '#10142a',
  extra: `
  <path d="M36 48 a28 28 0 0 1 56 0" fill="none" stroke="#2b2f45" stroke-width="6"/>
  <circle cx="36" cy="52" r="8" fill="#2b2f45" stroke="#0d1126" stroke-width="3"/>
  <circle cx="92" cy="52" r="8" fill="#2b2f45" stroke="#0d1126" stroke-width="3"/>`,
});

const assets = [
  ['room_bg.png', roomBg],
  ['sofa.png', sofa],
  ['globe.png', globe],
  ['desk.png', desk],
  ['plant.png', plant],
  ['rocket.png', rocket],
  ['screen.png', screen],
  ['shelf.png', shelf],
  ['nova.png', nova],
  ['buddy.png', buddy],
  ['techstar.png', techstar],
];

for (const [name, svg] of assets) {
  await png(name, svg);
}
console.log('done:', OUT);
