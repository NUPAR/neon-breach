'use strict';
// ---------------------------------------------------------------------------
// Sector data. Every wave has an objective (see objectives.js) and a list of
// foes. hpMul / bulletMul: base difficulty per sector (adaptive threat and the
// chosen difficulty multiply on top). civ: entranced citizens in that wave.
// ---------------------------------------------------------------------------

const STAGES = [
  {
    id: 1, theme: 'alley', music: 's1', boss: 'guard', bossMusic: 'boss', maxAlive: 8, spawnInterval: 0.6, eliteChance: 0.05, hpMul: 1, bulletMul: 1,
    waves: [
      { obj: 'clear', foes: { drone: 12 } },
      { obj: 'nodes', style: 'jammer', foes: { drone: 9, trooper: 5, charger: 3 } },
      { obj: 'defend', time: 34, foes: { drone: 9, charger: 4, trooper: 4 } },
    ],
  },
  {
    id: 2, theme: 'data', music: 's2', boss: 'core', bossMusic: 'boss', maxAlive: 10, spawnInterval: 0.55, eliteChance: 0.08, hpMul: 1.25, bulletMul: 1.04,
    waves: [
      { obj: 'nodes', style: 'lock', foes: { virus: 8, drone: 8, turret: 2 } },
      { obj: 'clear', foes: { virus: 9, charger: 4, trooper: 6, mender: 1, turret: 2 } },
      { obj: 'chase', time: 45, foes: { virus: 7, drone: 7, charger: 5, mender: 1, turret: 2 } },
    ],
  },
  {
    id: 3, theme: 'heights', music: 'heights', boss: 'mira', bossMusic: 'idol', maxAlive: 10, spawnInterval: 0.55, eliteChance: 0.1, hpMul: 1.5, bulletMul: 1.07,
    waves: [
      { obj: 'clear', civ: 5, foes: { drone: 10, promoter: 2, trooper: 6, shield: 1 } },
      { obj: 'nodes', style: 'ad', civ: 3, foes: { promoter: 2, sniper: 3, shield: 3, drone: 8, trooper: 2, mender: 1 } },
      { obj: 'escort', n: 4, civ: 2, foes: { promoter: 2, shield: 3, sniper: 2, drone: 8, mortar: 1, charger: 4 } },
    ],
  },
  {
    id: 4, theme: 'archive', music: 'archive', boss: 'hound', bossMusic: 'boss', maxAlive: 11, spawnInterval: 0.5, eliteChance: 0.12, hpMul: 1.75, bulletMul: 1.1,
    waves: [
      { obj: 'clear', civ: 4, foes: { leech: 4, wraith: 4, drone: 6, virus: 5, mender: 1 } },
      { obj: 'defend', time: 38, civ: 2, foes: { leech: 3, wraith: 3, charger: 4, sniper: 2, trooper: 4, mortar: 1 } },
      { obj: 'nodes', style: 'pod', foes: { leech: 4, wraith: 5, sentinel: 4, shield: 2, virus: 6, mender: 1 } },
    ],
  },
  {
    id: 5, theme: 'tower', music: 's3', boss: 'gunship', bossMusic: 'boss', maxAlive: 11, spawnInterval: 0.48, eliteChance: 0.15, hpMul: 2, bulletMul: 1.14,
    waves: [
      { obj: 'clear', foes: { sniper: 4, drone: 9, trooper: 7, promoter: 1, mortar: 2 } },
      { obj: 'escort', n: 4, civ: 2, foes: { shield: 3, drone: 8, sniper: 2, charger: 5, leech: 3, mortar: 1 } },
      { obj: 'defend', time: 42, foes: { shield: 3, sniper: 3, virus: 4, charger: 4, trooper: 5, mortar: 2, mender: 1 } },
    ],
  },
  {
    id: 6, theme: 'core', music: 's4', boss: 'argent', bossMusic: 'final', maxAlive: 12, spawnInterval: 0.46, eliteChance: 0.18, hpMul: 2.3, bulletMul: 1.18,
    waves: [
      { obj: 'nodes', style: 'knot', foes: { sentinel: 5, wraith: 4, drone: 8, virus: 3 } },
      { obj: 'chase', time: 50, golden: true, foes: { sentinel: 4, wraith: 5, sniper: 3, shield: 3, leech: 3, mender: 1 } },
      { obj: 'clear', foes: { sentinel: 5, wraith: 5, charger: 4, turret: 2, virus: 4, promoter: 2, mortar: 2, mender: 1 } },
    ],
  },
];

const stageName = (stage) => T(`stage_${stage.id}`);

// turrets come first, the rest arrives shuffled
function buildSpawnList(foes) {
  const list = [];
  for (const [type, n] of Object.entries(foes)) if (type !== 'turret') for (let i = 0; i < n; i++) list.push(type);
  shuffle(list);
  for (let i = 0; i < (foes.turret || 0); i++) list.unshift('turret');
  return list;
}
