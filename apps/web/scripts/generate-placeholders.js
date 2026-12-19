#!/usr/bin/env node
/**
 * Generate placeholder art assets as SVG files for the focus room.
 * Pure JavaScript - no native dependencies.
 */

const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, '..', 'public', 'game');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function svgRect(x, y, w, h, fill, rx = 0) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
}

function svgCircle(cx, cy, r, fill) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
}

function svgEllipse(cx, cy, rx, ry, fill) {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
}

function svgText(x, y, text, fill = '#ffffff', size = 14, weight = 'bold', anchor = 'middle') {
  return `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${weight}" font-family="Inter, sans-serif" text-anchor="${anchor}">${text}</text>`;
}

function writeSvg(key, width, height, content) {
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
${content}
</svg>`;
  fs.writeFileSync(path.join(OUT_DIR, `${key}.svg`), svg);
  console.log(`Created ${key}.svg (${width}x${height})`);
}

// ========== BACKGROUND LAYER ==========
writeSvg('room_bg', 1600, 900, `
  <rect width="1600" height="900" fill="#0a0e1f"/>
  <rect x="0" y="0" width="1600" height="120" fill="#0d1120"/>
  <rect x="0" y="870" width="1600" height="30" fill="#0d1120"/>
  ${svgRect(100, 100, 1400, 200, '#0d1120')}
  ${svgCircle(1200, 100, 80, '#1e3a5f')}
  ${svgCircle(1220, 85, 12, '#3b82f6')}
  ${svgCircle(200, 50, 2, '#ffffff')}
  ${svgCircle(400, 80, 1.5, '#ffffff')}
  ${svgCircle(600, 30, 2, '#ffffff')}
  ${svgCircle(800, 60, 1.5, '#ffffff')}
  ${svgCircle(1000, 40, 2, '#ffffff')}
  ${svgCircle(1300, 70, 1.5, '#ffffff')}
  ${svgText(800, 450, 'ROOM BG', '#334466', 24)}
`);

writeSvg('window_bg', 1400, 200, `
  <rect width="1400" height="200" fill="#0d1120"/>
  ${svgCircle(1100, 100, 80, '#1e3a5f')}
  ${svgCircle(1120, 85, 12, '#3b82f6')}
  ${svgCircle(200, 50, 2, '#ffffff')}
  ${svgCircle(400, 80, 1.5, '#ffffff')}
  ${svgCircle(600, 30, 2, '#ffffff')}
  ${svgCircle(800, 60, 1.5, '#ffffff')}
  ${svgCircle(1000, 40, 2, '#ffffff')}
  ${svgCircle(1300, 70, 1.5, '#ffffff')}
  ${svgText(700, 100, 'WINDOW + PLANET', '#35e0ff', 16)}
`);

writeSvg('wall_panel_left', 80, 500, `
  <rect width="80" height="500" fill="#1a2340"/>
  ${svgRect(10, 50, 60, 4, '#35e0ff44')}
  ${svgRect(10, 150, 60, 4, '#35e0ff44')}
  ${svgRect(10, 250, 60, 4, '#35e0ff44')}
  ${svgRect(10, 350, 60, 4, '#35e0ff44')}
  ${svgRect(10, 450, 60, 4, '#35e0ff44')}
  ${svgText(40, 250, 'WALL\nPANEL', '#35e0ff', 12, 'bold', 'middle')}
`);

writeSvg('wall_panel_right', 80, 500, `
  <rect width="80" height="500" fill="#1a2340"/>
  ${svgRect(10, 50, 60, 4, '#35e0ff44')}
  ${svgRect(10, 150, 60, 4, '#35e0ff44')}
  ${svgRect(10, 250, 60, 4, '#35e0ff44')}
  ${svgRect(10, 350, 60, 4, '#35e0ff44')}
  ${svgRect(10, 450, 60, 4, '#35e0ff44')}
  ${svgText(40, 250, 'WALL\nPANEL', '#35e0ff', 12, 'bold', 'middle')}
`);

writeSvg('floor_glow_1', 200, 200, `
  ${svgCircle(100, 100, 90, '#35e0ff22')}
  ${svgCircle(100, 100, 60, '#35e0ff33')}
  ${svgCircle(100, 100, 30, '#35e0ff44')}
  ${svgText(100, 100, 'GLOW', '#35e0ff', 14)}
`);

writeSvg('floor_glow_2', 200, 200, `
  ${svgCircle(100, 100, 90, '#f9731622')}
  ${svgCircle(100, 100, 60, '#f9731633')}
  ${svgCircle(100, 100, 30, '#f9731644')}
  ${svgText(100, 100, 'GLOW', '#f97316', 14)}
`);

// ========== FURNITURE & PROPS ==========
writeSvg('sofa', 300, 120, `
  <rect width="300" height="120" fill="#1a1a2e"/>
  ${svgRect(20, 10, 260, 80, '#2d2d4a', 8)}
  ${svgRect(30, 20, 80, 60, '#1a1a2e', 6)}
  ${svgRect(120, 20, 80, 60, '#1a1a2e', 6)}
  ${svgRect(210, 20, 80, 60, '#1a1a2e', 6)}
  ${svgText(150, 60, 'SOFA', '#8b9bb8', 16)}
`);

writeSvg('globe', 200, 200, `
  ${svgCircle(100, 100, 85, '#06b6d444')}
  ${svgCircle(100, 100, 80, '#06b6d466')}
  ${svgCircle(85, 85, 15, '#22d3ee')}
  ${svgCircle(115, 115, 10, '#22d3ee')}
  ${svgText(100, 100, 'HOLO\nGLOBE', '#35e0ff', 14, 'bold', 'middle')}
`);

writeSvg('globe_dais', 220, 30, `
  <rect width="220" height="30" fill="#1a2340"/>
  ${svgRect(20, 0, 180, 20, '#0d1120')}
  ${svgRect(30, 5, 160, 10, '#35e0ff22')}
  ${svgText(110, 15, 'DAIS', '#35e0ff', 12, 'bold', 'middle')}
`);

writeSvg('desk', 340, 160, `
  <rect width="340" height="160" fill="#2d1b0e"/>
  ${svgRect(10, 10, 320, 120, '#3d2817', 6)}
  ${svgRect(20, 20, 300, 100, '#2d1b0e', 4)}
  ${svgRect(30, 130, 40, 20, '#374151')}
  ${svgRect(270, 130, 40, 20, '#374151')}
  ${svgText(170, 80, 'DESK', '#fbbf24', 18)}
`);

writeSvg('chair', 60, 80, `
  <rect width="60" height="80" fill="#1a1a2e"/>
  ${svgRect(10, 10, 40, 40, '#2d2d4a', 4)}
  ${svgRect(10, 50, 40, 20, '#2d2d4a', 2)}
  ${svgRect(12, 50, 8, 10, '#374151')}
  ${svgRect(40, 50, 8, 10, '#374151')}
  ${svgText(30, 40, 'CHAIR', '#8b9bb8', 10, 'bold', 'middle')}
`);

writeSvg('monitor_left', 120, 100, `
  <rect width="120" height="100" fill="#0d1120"/>
  ${svgRect(10, 10, 100, 70, '#1e3a5f', 4)}
  ${svgRect(10, 85, 100, 5, '#374151')}
  ${svgRect(55, 90, 10, 5, '#374151')}
  ${svgText(60, 50, 'MONITOR', '#35e0ff', 12, 'bold', 'middle')}
`);

writeSvg('monitor_right', 120, 100, `
  <rect width="120" height="100" fill="#0d1120"/>
  ${svgRect(10, 10, 100, 70, '#1e3a5f', 4)}
  ${svgRect(10, 85, 100, 5, '#374151')}
  ${svgRect(55, 90, 10, 5, '#374151')}
  ${svgText(60, 50, 'MONITOR', '#35e0ff', 12, 'bold', 'middle')}
`);

writeSvg('plant_large', 100, 140, `
  ${svgRect(45, 100, 10, 40, '#3d2817')}
  ${svgCircle(50, 70, 35, '#166534')}
  ${svgCircle(30, 50, 25, '#15803d')}
  ${svgCircle(70, 50, 25, '#15803d')}
  ${svgCircle(50, 30, 20, '#22c55e')}
  ${svgText(50, 125, 'PLANT', '#22c55e', 12, 'bold', 'middle')}
`);

writeSvg('plant_small', 70, 100, `
  ${svgRect(30, 70, 10, 30, '#3d2817')}
  ${svgCircle(35, 50, 25, '#166534')}
  ${svgCircle(20, 35, 18, '#15803d')}
  ${svgCircle(50, 35, 18, '#22c55e')}
  ${svgText(35, 90, 'PLANT', '#22c55e', 10, 'bold', 'middle')}
`);

writeSvg('rocket', 80, 160, `
  ${svgRect(25, 20, 30, 100, '#374151', 4)}
  ${svgCircle(40, 15, 12, '#ec4899')}
  ${svgRect(15, 100, 10, 30, '#f97316')}
  ${svgRect(55, 100, 10, 30, '#f97316')}
  ${svgRect(35, 120, 10, 20, '#fbbf24')}
  ${svgText(40, 145, 'ROCKET', '#fbbf24', 10, 'bold', 'middle')}
`);

writeSvg('trophy', 60, 100, `
  ${svgRect(20, 60, 20, 30, '#3d2817')}
  ${svgRect(15, 20, 30, 40, '#fbbf24', 4)}
  ${svgRect(10, 25, 5, 30, '#fde047')}
  ${svgRect(45, 25, 5, 30, '#fde047')}
  ${svgText(30, 90, 'TROPHY', '#fbbf24', 10, 'bold', 'middle')}
`);

writeSvg('bookshelf', 300, 140, `
  <rect width="300" height="140" fill="#1a1a2e"/>
  ${svgRect(10, 10, 280, 120, '#2d2d4a', 4)}
  ${svgRect(20, 20, 260, 40, '#1a1a2e')}
  ${svgRect(20, 70, 260, 40, '#1a1a2e')}
  <!-- Books shelf 1 -->
  ${svgRect(30, 25, 15, 30, '#ec4899')}
  ${svgRect(48, 25, 12, 30, '#3b82f6')}
  ${svgRect(63, 25, 18, 30, '#22c55e')}
  ${svgRect(85, 25, 14, 30, '#f97316')}
  ${svgRect(102, 25, 16, 30, '#8b5cf6')}
  ${svgRect(121, 25, 14, 30, '#06b6d4')}
  ${svgRect(138, 25, 18, 30, '#ec4899')}
  <!-- Books shelf 2 -->
  ${svgRect(30, 75, 14, 30, '#06b6d4')}
  ${svgRect(47, 75, 16, 30, '#ec4899')}
  ${svgRect(66, 75, 12, 30, '#3b82f6')}
  ${svgRect(81, 75, 18, 30, '#22c55e')}
  ${svgRect(102, 75, 14, 30, '#8b5cf6')}
  ${svgRect(119, 75, 16, 30, '#f97316')}
  ${svgRect(138, 75, 12, 30, '#06b6d4')}
  ${svgText(150, 130, 'BOOKSHELF', '#8b9bb8', 14, 'bold', 'middle')}
`);

writeSvg('console', 480, 60, `
  <rect width="480" height="60" fill="#1a2340"/>
  ${svgRect(10, 10, 460, 40, '#0d1120', 4)}
  ${svgRect(20, 15, 100, 10, '#35e0ff44', 2)}
  ${svgRect(140, 15, 80, 10, '#f9731644', 2)}
  ${svgRect(240, 15, 120, 10, '#22c55e44', 2)}
  ${svgRect(380, 15, 80, 10, '#8b5cf644', 2)}
  ${svgText(240, 35, 'CONSOLE', '#35e0ff', 14, 'bold', 'middle')}
`);

writeSvg('screen', 250, 100, `
  <rect width="250" height="100" fill="#0d1120"/>
  ${svgRect(15, 15, 220, 70, '#1e3a5f', 4)}
  ${svgRect(25, 25, 80, 15, '#35e0ff33', 2)}
  ${svgRect(25, 50, 120, 10, '#22c55e33', 2)}
  ${svgText(125, 50, 'SCREEN', '#35e0ff', 14, 'bold', 'middle')}
`);

// ========== CHARACTERS ==========
function drawAstronaut(suitColor, accentColor, key, label) {
  const content = `
    ${svgEllipse(40, 88, 22, 7, 'rgba(0,0,0,0.25)')}
    ${svgRect(20, 20, 40, 60, suitColor, 15)}
    ${svgRect(22, 22, 15, 40, accentColor + '4d', 10)}
    ${svgEllipse(40, 18, 28, 25, '#1e3a5f')}
    ${svgEllipse(32, 10, 18, 12, '#ffffff2e')}
    ${svgEllipse(30, 8, 14, 8, '#ffffff40')}
    ${svgRect(55, 30, 12, 35, suitColor)}
    ${svgRect(22, 75, 14, 10, '#0d1120')}
    ${svgRect(44, 75, 14, 10, '#0d1120')}
    ${svgCircle(40, 18, 14, '#ffdbac')}
    ${svgCircle(34, 16, 3, '#1a1a2e')}
    ${svgCircle(46, 16, 3, '#1a1a2e')}
    ${svgText(40, 95, label, '#ffffff', 10, 'bold', 'middle')}
  `;
  writeSvg(key, 80, 100, content);
}

drawAstronaut('#3b82f6', '#60a5fa', 'astronaut_blue', 'BLUE');
drawAstronaut('#8b5cf6', '#a78bfa', 'astronaut_purple', 'PURPLE');
drawAstronaut('#22c55e', '#4ade80', 'astronaut_green', 'GREEN');
drawAstronaut('#f97316', '#fb923c', 'astronaut_orange', 'ORANGE');
drawAstronaut('#ec4899', '#f472b6', 'astronaut_pink', 'PINK');
drawAstronaut('#06b6d4', '#22d3ee', 'astronaut_cyan', 'CYAN');

// NPC placeholders
writeSvg('buddy', 60, 90, `
  <rect width="60" height="90" fill="#8b5cf6"/>
  ${svgEllipse(30, 20, 15, 15, '#1e3a5f')}
  ${svgText(30, 70, 'BUDDY', '#fff', 10, 'bold', 'middle')}
`);

writeSvg('techstar', 60, 90, `
  <rect width="60" height="90" fill="#22c55e"/>
  ${svgEllipse(30, 20, 15, 15, '#1e3a5f')}
  ${svgText(30, 70, 'TECHSTAR', '#fff', 10, 'bold', 'middle')}
`);

console.log('\nAll SVG placeholders generated!');