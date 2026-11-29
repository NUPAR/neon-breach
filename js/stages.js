'use strict';
// ---------------------------------------------------------------------------
// Stage data, dystopian / purified backgrounds and ambient effects
// hpMul / bulletMul: base difficulty per sector (adaptive threat is on top)
// civilians: Mindlink-entranced citizens per wave (dash through to free them)
// ---------------------------------------------------------------------------

const STAGES = [
  {
    id: 1, theme: 'alley', music: 's1', boss: 'guard', bossMusic: 'boss', maxAlive: 8, spawnInterval: 0.55,
    eliteChance: 0.07, hpMul: 1, bulletMul: 1, civilians: [0, 0, 0],
    colors: { floor: '#0d0718', grid: '#1c0d2e', wall: '#160a26', neonA: '#ff2a8a', neonB: '#29f0ff', grime: '#24102e' },
    pure:   { floor: '#18202e', grid: '#232e40', wall: '#121a26', neonA: '#ffd98a', neonB: '#9ff5d0', grime: '#202a3a' },
    waves: [
      [['drone', 8]],
      [['drone', 8], ['charger', 3]],
      [['drone', 9], ['charger', 5]],
    ],
  },
  {
    id: 2, theme: 'data', music: 's2', boss: 'core', bossMusic: 'boss', maxAlive: 10, spawnInterval: 0.5,
    eliteChance: 0.1, hpMul: 1.25, bulletMul: 1.04, civilians: [0, 0, 0],
    colors: { floor: '#03100c', grid: '#082219', wall: '#06180f', neonA: '#39ff88', neonB: '#29f0ff', grime: '#0d3a28' },
    pure:   { floor: '#0f1e2a', grid: '#17303f', wall: '#0b1822', neonA: '#9fe8ff', neonB: '#c8ffd8', grime: '#1f4658' },
    waves: [
      [['virus', 6], ['drone', 5]],
      [['turret', 2], ['virus', 6], ['charger', 3], ['drone', 3]],
      [['turret', 3], ['virus', 7], ['drone', 5], ['charger', 3]],
    ],
  },
  {
    id: 3, theme: 'heights', music: 'heights', boss: 'mira', bossMusic: 'idol', maxAlive: 10, spawnInterval: 0.5,
    eliteChance: 0.12, hpMul: 1.5, bulletMul: 1.07, civilians: [4, 4, 5],
    colors: { floor: '#140f1f', grid: '#241a33', wall: '#1a1226', neonA: '#ff8fc8', neonB: '#ffe14d', grime: '#2e2440' },
    pure:   { floor: '#1a2a22', grid: '#24382c', wall: '#121e18', neonA: '#a8ffd0', neonB: '#9fe8ff', grime: '#2c4a36' },
    waves: [
      [['drone', 7], ['promoter', 2], ['charger', 2]],
      [['promoter', 3], ['drone', 6], ['sniper', 3], ['shield', 2]],
      [['promoter', 3], ['shield', 3], ['sniper', 3], ['drone', 5], ['turret', 2]],
    ],
  },
  {
    id: 4, theme: 'archive', music: 'archive', boss: 'hound', bossMusic: 'boss', maxAlive: 11, spawnInterval: 0.48,
    eliteChance: 0.14, hpMul: 1.75, bulletMul: 1.1, civilians: [3, 3, 4],
    colors: { floor: '#07080e', grid: '#121626', wall: '#0a0c16', neonA: '#9a4dff', neonB: '#ffe9a8', grime: '#1a1a33' },
    pure:   { floor: '#141c2a', grid: '#1e2a3c', wall: '#0e1520', neonA: '#ffe9a8', neonB: '#c8ffd8', grime: '#2a3a50' },
    waves: [
      [['leech', 3], ['wraith', 3], ['drone', 5], ['virus', 3]],
      [['leech', 4], ['wraith', 4], ['charger', 4], ['sniper', 2]],
      [['leech', 4], ['wraith', 4], ['sentinel', 3], ['shield', 2], ['virus', 4]],
    ],
  },
  {
    id: 5, theme: 'tower', music: 's3', boss: 'gunship', bossMusic: 'boss', maxAlive: 11, spawnInterval: 0.46,
    eliteChance: 0.17, hpMul: 2, bulletMul: 1.14, civilians: [0, 3, 3],
    colors: { floor: '#120a08', grid: '#22140f', wall: '#1a0e0a', neonA: '#ff8a1f', neonB: '#9a4dff', grime: '#3a2418' },
    pure:   { floor: '#1f2420', grid: '#2c332c', wall: '#161b17', neonA: '#ffe9a8', neonB: '#a8ffd0', grime: '#3a4436' },
    waves: [
      [['sniper', 4], ['drone', 8], ['promoter', 1]],
      [['shield', 3], ['drone', 6], ['sniper', 3], ['charger', 3], ['leech', 2]],
      [['shield', 4], ['sniper', 4], ['virus', 4], ['charger', 4], ['turret', 2], ['promoter', 2]],
    ],
  },
  {
    id: 6, theme: 'core', music: 's4', boss: 'argent', bossMusic: 'final', maxAlive: 12, spawnInterval: 0.44,
    eliteChance: 0.2, hpMul: 2.3, bulletMul: 1.18, civilians: [0, 0, 0],
    colors: { floor: '#04020a', grid: '#1e0818', wall: '#0a0410', neonA: '#ff3344', neonB: '#29f0ff', grime: '#3a0a2a' },
    pure:   { floor: '#0c1222', grid: '#2a2a2a', wall: '#0a0e1a', neonA: '#ffe9a8', neonB: '#ffffff', grime: '#5a5030' },
    waves: [
      [['sentinel', 4], ['wraith', 3], ['drone', 5]],
      [['sentinel', 4], ['wraith', 4], ['sniper', 3], ['shield', 2], ['leech', 2]],
      [['sentinel', 5], ['wraith', 5], ['charger', 4], ['turret', 2], ['virus', 4], ['promoter', 2]],
    ],
  },
];

const stageName = (stage) => T(`stage_${stage.id}`);

// holographic propaganda drawn under the action (dystopia only)
const SLOGANS = {
  alley: ['NEXUS', 'OBEY . CONSUME . CONNECT'],
  data: ['NEXUS', 'PRIVACY IS A PREMIUM FEATURE'],
  heights: ['MIRA', 'HAPPINESS . NOW 20% OFF'],
  archive: ['LETHE', 'SELL A MEMORY . KEEP A HOME'],
  tower: ['NEXUS', 'WE BREATHE SO YOU DO NOT HAVE TO'],
  core: ['ARGENT', 'YOU ARE SAFE . YOU ARE SEEN'],
};

function buildSpawnList(wave) {
  const list = [];
  for (const [type, n] of wave) for (let i = 0; i < n; i++) list.push(type);
  const turrets = list.filter((t) => t === 'turret');
  const rest = shuffle(list.filter((t) => t !== 'turret'));
  return turrets.concat(rest);
}

// --- backgrounds -------------------------------------------------------------

function buildBackground(stage, pure) {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const rng = mulberry32(stage.id * 9973);
  const col = pure ? stage.pure : stage.colors;
  const th = stage.theme;
  const A = ARENA;
  const R = (a, b) => a + rng() * (b - a);
  const RI = (a, b) => Math.floor(R(a, b + 1));
  const AX = (f) => A.x0 + f * A.w;
  const AY = (f) => A.y0 + f * A.h;
  const px = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const plant = (x, y, size = 1) => {
    const greens = ['#2f7a45', '#3fae5a', '#7ee08a'];
    for (let i = 0; i < 10 * size; i++) px(x + R(-4, 4) * size, y + R(-3, 2) * size, 1, 1, greens[RI(0, 2)]);
    for (let i = 0; i < 3 * size; i++) px(x + R(-2, 2) * size, y + R(-5, -1) * size, 1, 2, '#2f7a45');
    if (rng() < 0.7) px(x + R(-3, 3), y + R(-4, 0), 1, 1, rng() < 0.5 ? '#ff9ec8' : '#ffe14d');
  };
  const lightBloom = (x, y) => {
    for (let i = 0; i < 6; i++) px(x + R(-3, 3), y + R(-3, 3), 1, 1, rng() < 0.5 ? '#ffe9a8' : '#ffffff');
    px(x, y, 1, 1, '#ffffff');
  };

  px(0, 0, W, H, col.floor);
  const cyber = th === 'core';
  const step = cyber ? 12 : th === 'heights' ? 24 : 16;
  for (let x = A.x0; x < A.x1; x += step) px(x, A.y0, 1, A.h, (cyber && (x - A.x0) % 48 === 0) ? col.grime : col.grid);
  for (let y = A.y0; y < A.y1; y += step) px(A.x0, y, A.w, 1, (cyber && (y - A.y0) % 48 === 0) ? col.grime : col.grid);
  for (let i = 0; i < 320; i++) px(R(A.x0, A.x1), R(A.y0, A.y1), 1, 1, col.grid);
  if (!pure && !cyber && th !== 'heights') {
    for (let i = 0; i < 50; i++) px(R(A.x0, A.x1), R(A.y0, A.y1), RI(2, 6), 1, col.grime);
    for (let i = 0; i < 8; i++) {
      let x = R(A.x0 + 10, A.x1 - 10), y = R(A.y0 + 10, A.y1 - 10);
      for (let k = 0; k < 12; k++) { px(x, y, 1, 1, '#05030c'); x += R(-2, 2); y += R(-1, 2); }
    }
  }

  if (th === 'alley') {
    for (let i = 0; i < 9; i++) {
      const x = AX(R(0.05, 0.9)), y = AY(R(0.05, 0.92)), w = RI(12, 26), h = RI(3, 6);
      for (let row = 0; row < h; row++) {
        const inset = Math.abs(row - h / 2) * 2;
        px(x + inset, y + row, w - inset * 2, 1, pure ? '#2a3f5e' : '#120f2e');
      }
      px(x + w * 0.3, y + 1, 3, 1, pure ? '#ffe9a8' : rng() < 0.5 ? '#5a1a45' : '#16485a');
    }
    const mx = AX(0.76), my = AY(0.7);
    for (let dy = -6; dy <= 6; dy++) {
      const hw = Math.round(Math.sqrt(36 - dy * dy));
      px(mx - hw, my + dy, hw * 2 + 1, 1, pure ? '#26324a' : '#1a1430');
    }
    for (let i = -4; i <= 4; i += 2) px(mx - 4, my + i, 9, 1, pure ? '#33425e' : '#271f44');
    for (let i = 0; i < 7; i++) px(AX(0.18) + i * 8, AY(0.45), 4, 30, pure ? '#273348' : '#1a1030');
  } else if (th === 'data') {
    for (let i = 0; i < 32; i++) {
      let x = Math.round(R(A.x0 + 4, A.x1 - 4)), y = Math.round(R(A.y0 + 4, A.y1 - 4));
      const color = pure ? (rng() < 0.6 ? '#1f4658' : '#2a5a48') : (rng() < 0.7 ? '#0d3a28' : '#0b2a3a');
      px(x - 1, y - 1, 3, 3, color);
      for (let seg = 0; seg < 3; seg++) {
        const horiz = rng() < 0.5;
        const len = RI(8, 44) * (rng() < 0.5 ? -1 : 1);
        const nx = clamp(horiz ? x + len : x, A.x0 + 2, A.x1 - 2);
        const ny = clamp(horiz ? y : y + len, A.y0 + 2, A.y1 - 2);
        px(Math.min(x, nx), Math.min(y, ny), Math.abs(nx - x) + 1, Math.abs(ny - y) + 1, color);
        x = nx; y = ny;
      }
      px(x - 1, y - 1, 3, 3, color);
      px(x, y, 1, 1, pure ? '#9fe8ff' : '#1d6b4a');
    }
  } else if (th === 'heights') {
    // polished marble with gold inlay, plastic trees and reflecting pools
    for (let i = 0; i < 60; i++) {
      let x = R(A.x0, A.x1), y = R(A.y0, A.y1);
      for (let k = 0; k < 10; k++) { px(x, y, 1, 1, pure ? '#2c4436' : '#2a2038'); x += R(-1, 3); y += R(-1, 1); }
    }
    for (let x = A.x0 + 24; x < A.x1; x += 48) for (let y = A.y0 + 24; y < A.y1; y += 48) {
      px(x - 2, y, 5, 1, pure ? '#5a7a4a' : '#5a4a20'); px(x, y - 2, 1, 5, pure ? '#5a7a4a' : '#5a4a20');
    }
    for (const [fx, fy] of [[0.2, 0.3], [0.8, 0.3], [0.5, 0.75]]) {
      const cx = AX(fx), cy = AY(fy);
      for (let dy = -5; dy <= 5; dy++) {
        const hw = Math.round(Math.sqrt(25 - dy * dy) * 2.4);
        px(cx - hw, cy + dy, hw * 2 + 1, 1, pure ? '#1d4b9a' : '#2a1f44');
      }
      px(cx - 6, cy - 2, 5, 1, pure ? '#9fe8ff' : '#ff8fc8');
    }
    for (let i = 0; i < 10; i++) {
      const x = AX(R(0.06, 0.94)), y = AY(R(0.08, 0.92));
      px(x - 2, y + 2, 5, 3, pure ? '#6a4a2a' : '#e8e8ff');
      if (pure) plant(x, y, 1.4);
      else for (let k = 0; k < 9; k++) px(x + R(-3, 3), y + R(-4, 1), 1, 1, rng() < 0.5 ? '#ff8fc8' : '#29f0ff');
    }
  } else if (th === 'archive') {
    // rows of memory pods wired to the walls
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 7; k++) {
        const x = A.x0 + 18 + k * 40 + (row % 2) * 12, y = A.y0 + 22 + row * 46;
        if (x > A.x1 - 24) continue;
        px(x - 1, y - 1, 18, 10, '#05060c');
        px(x, y, 16, 8, pure ? '#2a3a50' : '#141a2a');
        px(x + 1, y + 1, 14, 6, pure ? '#c8ffd8' : '#1a2a3a');
        if (pure) { plant(x + 8, y + 4, 0.8); }
        else { px(x + 3, y + 3, 9, 2, '#0a0e18'); px(x + 3, y + 3, 2, 2, '#3a2a30'); }
        px(x + 7, y + 8, 2, 46 - 8 - 10, pure ? '#2a3a50' : '#1a1a33');
        px(x + 15, y + 2, 1, 1, pure ? '#ffe9a8' : '#9a4dff');
      }
    }
  } else if (th === 'tower') {
    for (let i = 0; i < 22; i++) px(R(A.x0 + 4, A.x1 - 30), R(A.y0 + 6, A.y1 - 6), RI(10, 30), 1, col.grime);
    const hx = A.cx, hy = A.cy + 6;
    const padCol = pure ? '#e8e4d0' : '#3a2418';
    for (let a = 0; a < 220; a++) {
      const ang = (a / 220) * TAU;
      px(hx + Math.cos(ang) * 32, hy + Math.sin(ang) * 32, 1, 1, padCol);
      px(hx + Math.cos(ang) * 31, hy + Math.sin(ang) * 31, 1, 1, pure ? '#a8a490' : '#2e1c13');
    }
    px(hx - 8, hy - 10, 3, 21, padCol);
    px(hx + 6, hy - 10, 3, 21, padCol);
    px(hx - 5, hy - 1, 11, 3, padCol);
    for (const [fx, fy] of [[0.08, 0.1], [0.85, 0.1], [0.08, 0.86], [0.85, 0.86]]) {
      const vx = AX(fx), vy = AY(fy);
      px(vx, vy, 18, 12, '#0b0b1a');
      if (pure) {
        px(vx + 1, vy + 1, 16, 10, '#1d4b9a');
        for (let r = 0; r < 3; r++) px(vx + 1, vy + 3 + r * 3, 16, 1, '#5a8ae8');
        px(vx + 9, vy + 1, 1, 10, '#0b0b1a');
      } else {
        px(vx + 1, vy + 1, 16, 10, '#2a2f4a');
        for (let r = 0; r < 5; r++) px(vx + 2, vy + 2 + r * 2, 14, 1, '#0b0b1a');
      }
    }
    for (let x = A.x0; x < A.x1; x += 8) {
      px(x, A.y0, 4, 2, pure ? '#4a5a3a' : '#3a2210');
      px(x + 4, A.y1 - 2, 4, 2, pure ? '#4a5a3a' : '#3a2210');
    }
  } else {
    // cyberspace: dead data blocks and corrupted memory fragments
    for (let i = 0; i < 26; i++) {
      const x = R(A.x0 + 6, A.x1 - 30), y = R(A.y0 + 6, A.y1 - 14);
      const w = RI(6, 26), h = RI(3, 10);
      px(x, y, w, h, pure ? '#1a2238' : '#12050f');
      px(x, y, w, 1, pure ? '#5a5030' : '#3a0a2a');
    }
    for (let i = 0; i < 14; i++) {
      g.globalAlpha = 0.35;
      const s = '01ABCDEF'.split('').sort(() => rng() - 0.5).join('').slice(0, RI(3, 7));
      drawTextOn(g, s, R(A.x0 + 6, A.x1 - 40), R(A.y0 + 6, A.y1 - 10), pure ? '#ffe9a8' : '#ff2a8a');
      g.globalAlpha = 1;
    }
  }

  if (pure) {
    if (cyber) {
      for (let i = 0; i < 40; i++) lightBloom(R(A.x0 + 6, A.x1 - 6), R(A.y0 + 6, A.y1 - 6));
    } else {
      for (let x = A.x0 + 6; x < A.x1 - 6; x += RI(10, 22)) { plant(x, A.y0 + 4); plant(x + 5, A.y1 - 3); }
      for (let y = A.y0 + 10; y < A.y1 - 6; y += RI(14, 24)) { plant(A.x0 + 3, y); plant(A.x1 - 4, y); }
      const lush = th === 'tower' || th === 'heights';
      for (let i = 0; i < (lush ? 16 : 8); i++) plant(R(A.x0 + 20, A.x1 - 20), R(A.y0 + 20, A.y1 - 12), lush ? 2 : 1);
    }
    for (let i = 0; i < 6; i++) {
      const lx = R(A.x0 + 20, A.x1 - 20), ly = R(A.y0 + 20, A.y1 - 20);
      g.globalAlpha = 0.06;
      for (let r = 20; r > 4; r -= 4) {
        g.fillStyle = '#ffd98a';
        g.beginPath(); g.arc(lx, ly, r, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }
  }

  // walls around the arena with neon trim (sidebars cover the outer area)
  px(0, 0, W, A.y0, col.wall);
  px(0, A.y1, W, H - A.y1, col.wall);
  px(0, 0, A.x0, H, col.wall);
  px(A.x1, 0, W - A.x1, H, col.wall);
  px(A.x0 - 1, A.y0 - 1, A.w + 2, 1, col.neonA);
  px(A.x0 - 1, A.y1, A.w + 2, 1, col.neonA);
  px(A.x0 - 1, A.y0 - 1, 1, A.h + 2, col.neonB);
  px(A.x1, A.y0 - 1, 1, A.h + 2, col.neonB);
  return c;
}

// 3x5 text onto an arbitrary context (used while baking backgrounds)
function drawTextOn(g, str, x, y, color) {
  str = String(str).toUpperCase();
  g.fillStyle = color;
  for (let i = 0; i < str.length; i++) {
    const gl = FONT[str[i]] || FONT['?'];
    for (let row = 0; row < 5; row++) {
      const bits = gl.charCodeAt(row) - 48;
      for (let colI = 0; colI < 3; colI++) if (bits & (4 >> colI)) g.fillRect(Math.round(x) + i * 4 + colI, Math.round(y) + row, 1, 1);
    }
  }
}

// small pixel heart (Mira's motif)
function drawHeart(ctx, x, y, color) {
  x = Math.round(x); y = Math.round(y);
  pxRect(ctx, x - 2, y - 1, 2, 1, color); pxRect(ctx, x + 1, y - 1, 2, 1, color);
  pxRect(ctx, x - 2, y, 5, 1, color);
  pxRect(ctx, x - 1, y + 1, 3, 1, color);
  pxRect(ctx, x, y + 2, 1, 1, color);
}

// --- ambient effects ---------------------------------------------------------

class Ambience {
  constructor(stage, pure) {
    this.stage = stage;
    this.pure = pure;
    this.drops = [];
    this.leds = [];
    this.motes = [];
    this.streams = [];
    this.dust = [];
    this.hearts = [];
    const A = ARENA, th = stage.theme;
    if (!pure && th === 'alley') {
      for (let i = 0; i < 80; i++) this.drops.push({ x: rand(A.x0, A.x1 + 40), y: rand(A.y0, A.y1), s: rand(140, 200) });
    }
    if (th === 'data') {
      for (let i = 0; i < 50; i++) this.leds.push({ x: Math.round(rand(A.x0 + 2, A.x1 - 2)), y: Math.round(rand(A.y0 + 2, A.y1 - 2)), p: rand(0.6, 2.5), o: rand(0, 3) });
    }
    if (th === 'core' && !pure) {
      for (let i = 0; i < 22; i++) this.streams.push({ x: A.x0 + 4 + Math.floor(rand(0, (A.w - 8) / 6)) * 6, y: rand(A.y0 - 60, A.y1), s: rand(30, 90), n: randInt(3, 8) });
    }
    if (th === 'archive' && !pure) {
      for (let i = 0; i < 46; i++) this.dust.push({ x: rand(A.x0, A.x1), y: rand(A.y0, A.y1), s: rand(5, 14), o: rand(0, TAU) });
    }
    if (th === 'heights' && !pure) {
      for (let i = 0; i < 14; i++) this.hearts.push({ x: rand(A.x0, A.x1), y: rand(A.y0, A.y1), s: rand(6, 14), o: rand(0, TAU) });
    }
    if (pure) {
      for (let i = 0; i < 40; i++) this.motes.push({ x: rand(A.x0, A.x1), y: rand(A.y0, A.y1), s: rand(4, 10), o: rand(0, TAU) });
      // the first clean rain after the purification of the alley
      if (th === 'alley') for (let i = 0; i < 40; i++) this.drops.push({ x: rand(A.x0, A.x1 + 40), y: rand(A.y0, A.y1), s: rand(90, 130), clean: true });
    }
  }
  update(dt) {
    const A = ARENA;
    for (const d of this.drops) {
      d.y += d.s * dt;
      d.x -= d.s * 0.25 * dt;
      if (d.y > A.y1) { d.y = rand(A.y0 - 20, A.y0); d.x = rand(A.x0, A.x1 + 40); }
    }
    for (const m of this.motes) {
      m.y -= m.s * dt;
      m.o += dt;
      if (m.y < A.y0) { m.y = A.y1; m.x = rand(A.x0, A.x1); }
    }
    for (const m of this.dust) {
      m.y += m.s * dt;
      m.o += dt;
      if (m.y > A.y1) { m.y = A.y0; m.x = rand(A.x0, A.x1); }
    }
    for (const m of this.hearts) {
      m.y -= m.s * dt;
      m.o += dt;
      if (m.y < A.y0) { m.y = A.y1; m.x = rand(A.x0, A.x1); }
    }
    for (const s of this.streams) {
      s.y += s.s * dt;
      if (s.y - s.n * 6 > A.y1) s.y = A.y0 - rand(0, 40);
    }
  }
  drawUnder(ctx, time) {
    const A = ARENA;
    const th = this.stage.theme;
    ctx.globalAlpha = this.pure ? 0.08 : (Math.random() < 0.03 ? 0.02 : 0.07);
    if (this.pure) {
      pxRect(ctx, A.cx - 1, A.cy - 24, 2, 38, '#9ff5d0');
      pxCircle(ctx, A.cx - 10, A.cy - 16, 8, '#9ff5d0');
      pxCircle(ctx, A.cx + 11, A.cy - 26, 9, '#9ff5d0');
    } else {
      const [big, small] = SLOGANS[th];
      const red = th === 'core' ? '#ff3344' : th === 'heights' ? '#ff8fc8' : th === 'archive' ? '#d1a8ff' : '#ff2a8a';
      drawText(ctx, big, A.cx + Math.sin(time * 0.7) * 2, A.cy - 22, red, 6, 'center');
      drawText(ctx, small, A.cx, A.cy + 18, th === 'archive' ? '#ffe9a8' : '#29f0ff', 1, 'center');
    }
    ctx.globalAlpha = 1;

    for (const l of this.leds) {
      if (Math.floor((time + l.o) / l.p * 2) % 2) pxRect(ctx, l.x, l.y, 1, 1, this.pure ? '#9fe8ff' : '#39ff88');
    }
    for (const s of this.streams) {
      for (let k = 0; k < s.n; k++) {
        const ch = '0123456789ABCDEF'[(Math.floor(time * 6) + k * 5 + s.x) % 16];
        ctx.globalAlpha = k === 0 ? 0.55 : 0.22;
        drawText(ctx, ch, s.x, s.y - k * 6, k === 0 ? '#ff8fc8' : '#ff2a8a');
      }
    }
    ctx.globalAlpha = 1;
    if (th === 'tower' && !this.pure && Math.floor(time * 1.5) % 2) {
      for (const [x, y] of [[A.x0 + 2, A.y0 + 2], [A.x1 - 4, A.y0 + 2], [A.x0 + 2, A.y1 - 4], [A.x1 - 4, A.y1 - 4]]) pxRect(ctx, x, y, 2, 2, '#ff3344');
    }
    for (const m of this.hearts) {
      ctx.globalAlpha = 0.25 + Math.sin(m.o * 2) * 0.1;
      drawHeart(ctx, m.x + Math.sin(m.o) * 4, m.y, '#ff8fc8');
    }
    ctx.globalAlpha = 1;
  }
  drawOver(ctx) {
    if (this.drops.length) {
      ctx.globalAlpha = this.pure ? 0.3 : 0.35;
      for (const d of this.drops) pxLine(ctx, d.x, d.y, d.x + 1, d.y - 4, d.clean ? '#bfe8ff' : '#6a7ab8');
      ctx.globalAlpha = 1;
    }
    for (const m of this.motes) {
      if (Math.sin(m.o * 3) > -0.3) pxRect(ctx, m.x + Math.sin(m.o) * 3, m.y, 1, 1, Math.sin(m.o * 2) > 0 ? '#ffe9a8' : '#a8ffd0');
    }
    for (const m of this.dust) {
      if (Math.sin(m.o * 2) > 0) pxRect(ctx, m.x + Math.sin(m.o) * 5, m.y, 1, 1, Math.sin(m.o * 5) > 0 ? '#ffe9a8' : '#9a4dff');
    }
  }
}
