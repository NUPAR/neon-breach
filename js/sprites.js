'use strict';
// ---------------------------------------------------------------------------
// Pixel-art sprites defined as strings. Each char maps to a palette colour,
// '.' is transparent. `mirror: true` defs only store the left half.
// ---------------------------------------------------------------------------

const PALETTE = {
  k: '#0b0b1a', // outline
  d: '#2a2f4a', // dark steel
  s: '#5a6488', // steel
  S: '#9aa6c8', // light steel
  c: '#29f0ff', // cyan
  C: '#a8fbff', // light cyan
  m: '#ff2a8a', // magenta
  M: '#ff8fc8', // light magenta
  y: '#ffe14d', // yellow
  o: '#ff8a1f', // orange
  r: '#ff3344', // red
  g: '#39ff88', // green
  G: '#b0ffcf', // light green
  p: '#9a4dff', // purple
  P: '#d1a8ff', // light purple
  b: '#1d6bff', // blue
  f: '#c98a6c', // skin
  F: '#f0bf9e', // skin light
  w: '#ffffff',
  n: '#5a3a2a', // brown hair
  Y: '#fff4c8', // pale yellow
  R: '#ff8a7a', // blush
  e: '#ff6a4a', // hound orange-red
};

const SPRITE_DEFS = {
  player: [
    '...kkkkk...',
    '..kdddddk..',
    '.kdsssssdk.',
    'kdsscccssdk',
    'kmscCCCcsmk',
    'kmscCwCcsmk',
    'kmscCCCcsmk',
    'kdsscccssdk',
    '.kdsssssdk.',
    '..kdddddk..',
    '...kkkkk...',
  ],
  drone: [
    'm.......m',
    '.m.kkk.m.',
    '..krrrk..',
    '.krryrrk.',
    '.kryyyrk.',
    '.krryrrk.',
    '..krrrk..',
    '.m.kkk.m.',
    'm.......m',
  ],
  charger: [
    'kk.......kk',
    'kok.....kok',
    '.kokkkkkok.',
    '.koooooook.',
    'kooyoooyook',
    'koooooooook',
    '.kodddddok.',
    '..kokkkok..',
    '...k...k...',
  ],
  turret: [
    '.kkkkkkkkk.',
    'kdsssssssdk',
    'ksdddddddsk',
    'ksdkkkkkdsk',
    'ksdkrrrkdsk',
    'ksdkryrkdsk',
    'ksdkrrrkdsk',
    'ksdkkkkkdsk',
    'ksdddddddsk',
    'kdsssssssdk',
    '.kkkkkkkkk.',
  ],
  virus: [
    '....g....',
    '.g.kkk.g.',
    '..kgggk..',
    '.kgGgggk.',
    'gkggkggkg',
    '.kgggggk.',
    '..kgggk..',
    '.g.kkk.g.',
    '....g....',
  ],
  miniVirus: [
    '.kgk.',
    'kgGgk',
    'kgkgk',
    'kgggk',
    '.kgk.',
  ],
  sniper: [
    '....k....',
    '...kpk...',
    '..kpPpk..',
    '.kppwppk.',
    'kpPwrwPpk',
    '.kppwppk.',
    '..kpPpk..',
    '...kpk...',
    '....k....',
  ],
  shield: [
    '..kkkkkkk..',
    '.ksSSSSSsk.',
    'ksSsssssSsk',
    'kSsdddddsSk',
    'kSsdbbbdsSk',
    'kSsdbcbdsSk',
    'kSsdbbbdsSk',
    'kSsdddddsSk',
    'ksSsssssSsk',
    '.ksSSSSSsk.',
    '..kkkkkkk..',
  ],
  sentinel: [
    '.....k.....',
    '....kck....',
    '...kcCck...',
    '..kcCwCck..',
    '.kcCwbwCck.',
    'kcCwbbbwCck',
    '.kcCwbwCck.',
    '..kcCwCck..',
    '...kcCck...',
    '....kck....',
    '.....k.....',
  ],
  wraith: [
    '..kkkkk..',
    '.kpPPPpk.',
    'kpPwPwPpk',
    'kpPPPPPpk',
    'kppPmPppk',
    '.kpppppk.',
    '.kpPpPpk.',
    'kpp.p.ppk',
    'kp..p..pk',
    'k...p...k',
    '....k....',
  ],
  argent: {
    mirror: true,
    rows: [
      '.......kkkk',
      '.....kkSSSS',
      '....kSSwwww',
      '...kSSwSSSS',
      '...kSwSSSSS',
      '..kSSSSSSSS',
      '..kSSkkkkkk',
      '..kSkrrwrkk',
      '..kSSkkkkkk',
      '..kSSSSSSSS',
      '...kSSSSSSS',
      '...kSSSdddd',
      '....kSSSSSS',
      '.....kkSSSS',
      '.......kSSS',
      '....kkkkdSS',
      '..kkddddkdk',
      '.kdddddkwkm',
      'kddddddkwkm',
      'kddddddkwkm',
      'kdddddddkkm',
      'kddddddddkm',
      'kddddddddkk',
      'kkkkkkkkkkk',
    ],
  },
  faceYoon: [
    '...kkkkkk...',
    '..kwwwwwwk..',
    '.kwwSSSSwwk.',
    '.kwSFFFFSwk.',
    '.kSkkFFkkSk.',
    '.kFkcFFckFk.',
    '.kFFFFFFFFk.',
    '.kFFFmmFFFk.',
    '..kFFFFFFk..',
    '...kFFFFk...',
    '..kwwwwwwk..',
    '.kwwwcwwwwk.',
  ],
  faceArgent: [
    '...kkkkkk...',
    '..kSSSSSSk..',
    '.kSwwSSSSSk.',
    '.kSwSSSSSSk.',
    '.kSkkSSkkSk.',
    '.kSrrkkrrSk.',
    '.kSSSSSSSSk.',
    '.kSSSddSSSk.',
    '..kSSSSSSk..',
    '...kSSSSk...',
    '..kddkkddk..',
    '.kdddwmddddk',
  ],
  pdrone: [
    '.kck.',
    'kcCck',
    'cCwCc',
    'kcCck',
    '.kck.',
  ],
  // --- portraits (12x12) ---
  faceLumen: [
    '...kkkkkk...',
    '..kddddddk..',
    '.kddddddddk.',
    '.kdFFFFFFdk.',
    '.kcccccccck.',
    '.kcCwcccCck.',
    '.kFFFFFFFFk.',
    '.kFFFkkFFFk.',
    '..kFFFFFFk..',
    '...kddddk...',
    '..kmmddmmk..',
    '.kmmmddmmmk.',
  ],
  faceMoth: [
    '...kkkkkk...',
    '..kppppppk..',
    '.kppPPPPppk.',
    '.kpkkkkkkpk.',
    '.kkyykkyykk.',
    '.kfyykkyyfk.',
    '.kffffffffk.',
    '.kfffkkfffk.',
    '..kfmmmmfk..',
    '...kffffk...',
    '..kkpppkkk..',
    '.kppppppppk.',
  ],
  faceDoc: [
    '...kkkkkk...',
    '..kSSSSSSk..',
    '.kSSwwwwSSk.',
    '.kSFFFFFFSk.',
    '.kFkkFFrrFk.',
    '.kFwkFFrwFk.',
    '.kFFFFFFFFk.',
    '.kcccccccck.',
    '..kcccccck..',
    '...kFFFFk...',
    '..kwwwwwwk..',
    '.kwwwmwwwwk.',
  ],
  faceNexus: [
    '....kkkk....',
    '..kkrrrrkk..',
    '.krrkkkkrrk.',
    '.krk....krk.',
    'krk.kkkk.krk',
    'krk.kyyk.krk',
    'krk.kyyk.krk',
    'krk.kkkk.krk',
    '.krk....krk.',
    '.krrkkkkrrk.',
    '..kkrrrrkk..',
    '....kkkk....',
  ],
  // --- cyberware slot icons (7x7) ---
  icoOptic: [
    '..kkk..',
    '.kcCck.',
    'kcCwCck',
    'kcwkwck',
    'kcCwCck',
    '.kcCck.',
    '..kkk..',
  ],
  icoArm: [
    'kkkkk..',
    'kSSSSk.',
    'kSssSSk',
    'kSssssk',
    '.kSssSk',
    '..kSSk.',
    '...kk..',
  ],
  icoLeg: [
    '..kk...',
    '..kSk..',
    '..kSk..',
    '..kSSk.',
    '.kSSSSk',
    'kSSSSSk',
    'kokokok',
  ],
  icoNerve: [
    '....ky.',
    '...ky..',
    '..kyyy.',
    '.kyyyk.',
    '..yyk..',
    '.yyk...',
    '.yk....',
  ],
  icoCore: [
    '.kk.kk.',
    'krrkrrk',
    'krrrrrk',
    'krrrrrk',
    '.krrrk.',
    '..krk..',
    '...k...',
  ],
  icoDeck: [
    '.kkkkk.',
    'kgggggk',
    'kgkkkgk',
    'kgkGkgk',
    'kgkkkgk',
    'kgggggk',
    '.kkkkk.',
  ],
  icoLegend: [
    '...y...',
    '..yyy..',
    'yyyyyyy',
    '.yyyyy.',
    '..yyy..',
    '.yy.yy.',
    'y.....y',
  ],
  faceBori: [
    '...kkkkkk...',
    '..kyyyyyyk..',
    '.kyyYYYYyyk.',
    '.kynnnnnnyk.',
    '.kynFFFFnyk.',
    '.kyFkFFkFyk.',
    '.kyFFFFFFyk.',
    '.kyFRFFRFyk.',
    '.kySSSSSSyk.',
    '..kSdSSdSk..',
    '..kyyyyyyk..',
    '.kyyyoyyyyk.',
  ],
  faceMira: [
    'M.kkkkkkkk.M',
    'MkMMMMMMMMkM',
    'kMMwMMMMMMMk',
    'kMMFFFFFFMMk',
    'kMFkcFFckFMk',
    'kMFkCFFCkFMk',
    'kMFFFFFFFFMk',
    'MkFRFmmFRFkM',
    'M.kFFFFFFk.M',
    'M..kFFFFk..M',
    '..kmmwwmmk..',
    '.kmmmwwmmmk.',
  ],
  faceHound: [
    '...kkkkkk...',
    '..kddddddk..',
    '.kddsdddddk.',
    '.kdSSFFFFdk.',
    '.krrrrrrrrk.',
    '.krewrrrerk.',
    '.kSSFFFFFFk.',
    '.kSkSFkkFFk.',
    '..kSSFFFFk..',
    '...kddddk...',
    '..krrddrrk..',
    '.krrrddrrrk.',
  ],
  civilian: [
    '..kkk..',
    '.kfffk.',
    '.kmmmk.',
    '.kfffk.',
    'kkdddkk',
    'kdddddk',
    'kdddddk',
    '.kdddk.',
    '.kdkdk.',
    '.kk.kk.',
  ],
  promoter: [
    '.kkkkkkkkk.',
    'kMMMMMMMMMk',
    'kMmmMMMmmMk',
    'kMmmmmmmmMk',
    'kMMmmmmmMMk',
    'kMMMmmmMMMk',
    'kMMMMmMMMMk',
    '.kkkkkkkkk.',
    '...k...k...',
  ],
  leech: [
    '..kkkkk..',
    '.kpgggpk.',
    'kpgGgGgpk',
    'kggkgkggk',
    'kgggggggk',
    'kpgrrrgpk',
    '.kgrwrgk.',
    '..kgggk..',
    '...kgk...',
  ],
  hound: [
    'k....kkk....k',
    '.k.kkdddkk.k.',
    '..kdddddddk..',
    '.kddsssssddk.',
    '.kdsseeessdk.',
    'kdsserrressdk',
    'kmseerwreesmk',
    'kdsserrressdk',
    '.kdsseeessdk.',
    '.kddsssssddk.',
    '..kdddddddk..',
    '.k.kkdddkk.k.',
    'k....kkk....k',
  ],
  mira: {
    mirror: true,
    rows: [
      '.....kkk',
      'M...kMMM',
      'MM.kMMwM',
      'MMkMMMMM',
      'MMkMFFFF',
      'MMkFkcFF',
      '.MkFkCFF',
      '.MkFFFFF',
      '.MMkFRFm',
      '.MM.kFFF',
      '..M..kkF',
      '..M.kmmm',
      '...kmMmw',
      '..kFkmmm',
      '..kFkmMm',
      '...kmmmm',
      '..kmmMmm',
      '.kmmmmMm',
      '.kmmmmmm',
      '..kkkkkk',
      '....kFk.',
      '....kwk.',
    ],
  },
  guard: {
    mirror: true,
    rows: [
      '.kkk........',
      'kSSSk...kkkk',
      'ksssk..kssss',
      'ksssk.ksSSSS',
      'kdddk.ksSkkk',
      'koook.ksSkrr',
      'kdddkkksSkry',
      'ksssssssSkkk',
      'ksssssssSSSS',
      'kdddddssssss',
      'kmmmddsddddd',
      'kdddddsdmmmm',
      'ksssssssdddd',
      'ksssssssssss',
      'kdddk.ksssss',
      'kSSSk.kdddkk',
      '.kkk..kdddk.',
      '......kssk..',
      '......kkkk..',
    ],
  },
  gunship: {
    mirror: true,
    rows: [
      '...........kkk',
      '..........kddd',
      '..........kdss',
      '..........kdss',
      'kkkk......kdss',
      'kook.....kdsss',
      'kdsk.kkkkkdsss',
      'kdskksssssssSS',
      'kdskkdddddddSS',
      'kdsdmmmmmmmdSS',
      'kdskkdddddddSS',
      'kdskksssssssSS',
      'kook.kkkkkdsss',
      'kkkk.....kdsss',
      '..........kdss',
      '..........kdcc',
      '..........kdcC',
      '...........kcC',
      '............kc',
      '.............k',
    ],
  },
};

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function buildSprite(name, def) {
  let rows = Array.isArray(def) ? def : def.rows;
  if (def.mirror) rows = rows.map((r) => r + r.split('').reverse().join(''));
  const h = rows.length, w = rows[0].length;
  rows.forEach((r, i) => {
    if (r.length !== w) throw new Error(`Sprite ${name} row ${i} has width ${r.length}, expected ${w}`);
  });
  const paint = (tint) => {
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        if (ch === '.') continue;
        const col = PALETTE[ch];
        if (!col) throw new Error(`Sprite ${name}: unknown palette key '${ch}'`);
        g.fillStyle = tint || col;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  };
  // pixel list (relative to centre) used by the "derez" death effect
  const pixels = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch !== '.' && ch !== 'k') pixels.push({ x: x - w / 2 + 0.5, y: y - h / 2 + 0.5, c: PALETTE[ch] });
    }
  }
  // tintM / tintC are used for the chromatic "glitch" outline of elites
  return { img: paint(null), flash: paint('#ffffff'), tintM: paint('#ff2a8a'), tintC: paint('#29f0ff'), w, h, pixels };
}

// ---------------------------------------------------------------------------
// Neon bloom: cached radial glow sprites drawn with additive blending
// ---------------------------------------------------------------------------
const GLOW_CACHE = {};
function hexToRgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function glowSprite(color, r) {
  const key = `${color}|${r}`;
  let c = GLOW_CACHE[key];
  if (c) return c;
  c = makeCanvas(r * 2, r * 2);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, hexToRgba(color, 0.9));
  grad.addColorStop(0.35, hexToRgba(color, 0.35));
  grad.addColorStop(1, hexToRgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, r * 2, r * 2);
  GLOW_CACHE[key] = c;
  return c;
}
function beginGlow(ctx) { ctx.globalCompositeOperation = 'lighter'; }
function glow(ctx, x, y, color, r, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(glowSprite(color, r), x - r, y - r);
}
function endGlow(ctx) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }

const SPR = {};
function initSprites() {
  for (const [name, def] of Object.entries(SPRITE_DEFS)) SPR[name] = buildSprite(name, def);
}

function drawSprite(ctx, spr, x, y, flash = false) {
  ctx.drawImage(flash ? spr.flash : spr.img, Math.round(x - spr.w / 2), Math.round(y - spr.h / 2));
}
