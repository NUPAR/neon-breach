'use strict';
// ---------------------------------------------------------------------------
// Weapons (1-4) and quickhacks (Q / E / R).
//   * the Pulse SMG is free and never runs dry; the three heavy weapons share
//     one ENERGY bar that refills slowly and with every kill
//   * quickhacks cost RAM and are aimed at the enemy under the cursor
// ---------------------------------------------------------------------------

const WEAPON_KEYS = ['pulse', 'scatter', 'rail', 'smart'];
const WEAPONS = {
  pulse: {
    icon: 'wPulse', color: '#29f0ff', en: 0, rate: 1, price: 0, up: [60, 120],
    name: { en: 'PULSE SMG', ko: '펄스 기관단총' },
    desc: { en: 'Never runs out of ammo. Dependable at any range.', ko: '탄약이 떨어지지 않습니다. 어느 거리에서나 믿을 만합니다.' },
    lv: [{ en: '+15% damage', ko: '피해 +15%' }, { en: '+15% damage, pierces 1 more enemy', ko: '피해 +15%, 적 1명 추가 관통' }],
  },
  scatter: {
    icon: 'wScatter', color: '#ff8a1f', en: 9, rate: 3.3, price: 70, up: [70, 130],
    name: { en: 'SCATTER COIL', ko: '산탄 코일' },
    desc: { en: 'Huge damage up close, and it throws enemies back.', ko: '가까이서 엄청난 피해를 주고 적을 밀쳐 냅니다. 뭉친 적에게 좋습니다.' },
    lv: [{ en: '+2 pellets', ko: '산탄 +2' }, { en: 'Uses 35% less energy', ko: '에너지 소모 −35%' }],
  },
  rail: {
    icon: 'wRail', color: '#d1a8ff', en: 20, rate: 5.4, price: 90, up: [80, 140],
    name: { en: 'RAIL LANCE', ko: '레일 랜스' },
    desc: { en: 'Instant beam through enemies, shields and walls. Slow to fire.', ko: '적, 방패, 벽까지 한 번에 꿰뚫는 광선. 연사는 느립니다.' },
    lv: [{ en: '+30% damage', ko: '피해 +30%' }, { en: 'Kills give back 10 energy', ko: '처치하면 에너지 10 회복' }],
  },
  smart: {
    icon: 'wSmart', color: '#39ff88', en: 24, rate: 4.8, price: 130, up: [90, 150],
    name: { en: 'SMART LAUNCHER', ko: '스마트 런처' },
    desc: { en: 'Three homing rockets that find enemies behind cover.', ko: '엄폐물 뒤의 적도 찾아가는 유도 로켓 3발을 쏩니다.' },
    lv: [{ en: '+1 rocket', ko: '로켓 +1' }, { en: '+40% blast radius', ko: '폭발 범위 +40%' }],
  },
};

function makeShot(o) {
  return Object.assign({ r: 3, dmg: 1, crit: false, life: 1.5, pierce: 0, bounce: 0, homing: 0, hits: new Set(), bomb: 0, kind: 'basic', push: 34 }, o);
}

// fires the current weapon; returns false when there is not enough energy
function fireWeapon(p, game) {
  const st = game.stats, id = p.weapon, w = WEAPONS[id], lv = game.run.weapons[id] || 1;
  const over = game.overloadT > 0;
  let cost = w.en * (id === 'scatter' && lv >= 3 ? 0.65 : 1);
  if (over) cost = 0;
  if (p.en < cost) { Sound.sfx('empty'); p.fireCd = 0.25; p.lowEn = 0.6; return false; }
  p.en -= cost;
  p.fireCd = st.fireInterval * w.rate * (over ? 0.6 : 1);
  p.recoil = 1;
  const a = p.aim, ca = Math.cos(a), sa = Math.sin(a);
  const mx = p.x + ca * 15, my = p.y - 2 + sa * 13;
  const dmg = game.playerDamage() * (id === 'pulse' ? 1 : st.heavy);
  const roll = () => Math.random() < st.crit;
  p.muzzleT = 0.05;

  if (id === 'pulse') {
    p.shotCount++;
    const zero = st.zeroDay && p.shotCount % 7 === 0;
    const n = zero ? 1 : st.shots;
    const base = dmg * shotDamageFactor(n) * (1 + 0.15 * (lv - 1));
    for (let i = 0; i < n; i++) {
      const ang = a + (n === 1 ? 0 : (i - (n - 1) / 2) * st.spread) + rand(-0.015, 0.015), crit = roll();
      const sp = (zero ? 320 : st.bulletSpeed) * K;
      game.pBullets.push(makeShot({
        x: mx, y: my, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: zero ? 5.5 : 3,
        dmg: base * (crit ? st.critMult : 1) * (zero ? 6 : 1), crit, pierce: zero ? 99 : st.pierce + (lv >= 3 ? 1 : 0), bounce: st.bounce,
        homing: zero ? 0 : st.homing, bomb: st.bomb, kind: zero ? 'zero' : crit ? 'crit' : 'basic', push: zero ? 190 : 34,
      }));
    }
    game.casing(p.x, p.y, a);
    Sound.sfx(zero ? 'laser' : 'shoot');
  } else if (id === 'scatter') {
    const n = 8 + (lv >= 2 ? 2 : 0) + (st.shots - 1) * 2;
    for (let i = 0; i < n; i++) {
      const ang = a + ((i + 0.5) / n - 0.5) * 0.62 + rand(-0.04, 0.04), crit = roll(), sp = rand(330, 430) * K * 0.72;
      game.pBullets.push(makeShot({ x: mx, y: my, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, dmg: dmg * 0.85 * (crit ? st.critMult : 1), crit, life: rand(0.26, 0.36), pierce: st.pierce, bounce: st.bounce, bomb: st.bomb * 0.4, kind: 'pellet', push: 110 }));
    }
    game.addShake(3);
    p.vx -= ca * 90; p.vy -= sa * 90;
    game.casing(p.x, p.y, a, '#ff8a1f');
    Sound.sfx('scatter');
  } else if (id === 'rail') {
    game.railShot(mx, my, a, dmg * 7.5 * (lv >= 2 ? 1.3 : 1), lv >= 3);
    game.addShake(3.5);
    p.vx -= ca * 120; p.vy -= sa * 120;
    Sound.sfx('rail');
  } else {
    const n = 3 + (lv >= 2 ? 1 : 0) + Math.floor((st.shots - 1) / 2);
    for (let i = 0; i < n; i++) {
      const ang = a + (i - (n - 1) / 2) * 0.42, crit = roll();
      game.pBullets.push(makeShot({ x: mx, y: my, vx: Math.cos(ang) * 170, vy: Math.sin(ang) * 170, r: 4, dmg: dmg * 3.2 * (crit ? st.critMult : 1), crit, life: 2.4, kind: 'rocket', speed: 170, blast: 34 * (lv >= 3 ? 1.4 : 1), wait: 0.12 }));
    }
    game.addShake(2);
    Sound.sfx('smart');
  }
  return true;
}

// ---------------------------------------------------------------------------
const HACKS = {
  freeze: {
    key: 'KeyQ', label: 'Q', icon: 'hkFreeze', ram: 3, color: '#a8fbff',
    name: { en: 'FREEZE', ko: '정지' },
    desc: { en: 'Locks an enemy in place for 3s. Works on shields too. Bosses are slowed.', ko: '적을 3초간 멈춥니다. 방패병도 무방비가 됩니다. 보스는 느려집니다.' },
  },
  hijack: {
    key: 'KeyE', label: 'E', icon: 'hkHijack', ram: 5, color: '#39ff88',
    name: { en: 'HIJACK', ko: '탈취' },
    desc: { en: 'Fights for you for 9s, then blows up. On bosses: steals bullets.', ko: '적이 9초간 내 편으로 싸우다 폭발합니다. 보스에게 쓰면 주변 탄환을 빼앗습니다.' },
  },
  burn: {
    key: 'KeyR', label: 'R', icon: 'hkBurn', ram: 4, color: '#ff8a1f',
    name: { en: 'OVERHEAT', ko: '과열' },
    desc: { en: 'Burns an enemy from the inside and spreads to others nearby.', ko: '적을 안에서부터 태우고, 가까운 적에게 번집니다.' },
  },
};
const HACK_KEYS = ['freeze', 'hijack', 'burn'];

const Hacking = {
  // enemy closest to the cursor (or to the aim line for keyboard players)
  target(game) {
    const p = game.player, m = Input.mouse;
    let best = null, bd = Infinity;
    for (const e of game.enemies) {
      if (e.dead || e.phased || e.ally || (e.isBoss && e.invuln)) continue;
      let d;
      if (Input.usingMouse()) { d = dist(m.wx, m.wy, e.x, e.y) - e.r; if (d > 46) continue; } else {
        const D = dist(p.x, p.y, e.x, e.y); if (D > 230) continue;
        const off = Math.abs(angleDiff(p.aim, angleTo(p.x, p.y, e.x, e.y))); if (off > 0.5) continue; d = off * 100 + D * 0.1;
      }
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  },
  update(game) {
    const p = game.player;
    this.cur = this.target(game);
    for (const id of HACK_KEYS) if (Input.wasPressed(HACKS[id].key)) this.cast(id, game, p);
  },
  cast(id, game, p) {
    const h = HACKS[id];
    if (!this.cur) { game.hint(T('hack_none')); return Sound.sfx('deny'); }
    if (p.ram < h.ram && game.overloadT <= 0) { game.hint(T('hack_ram')); p.lowRam = 0.6; return Sound.sfx('deny'); }
    if (game.overloadT <= 0) p.ram -= h.ram;
    game.hacksUsed = (game.hacksUsed || 0) + 1;
    const first = this.cur, hit = new Set([first]);
    let from = first;
    game.links.push({ x0: p.x, y0: p.y - 4, e: first, life: 0.35, max: 0.35, color: h.color });
    this.apply(id, first, game);
    for (let i = 0; i < game.stats.hackSpread; i++) {
      const n = game.nearestEnemy(from.x, from.y, 120, hit);
      if (!n || n.isBoss) break;
      hit.add(n);
      game.links.push({ x0: from.x, y0: from.y, e: n, life: 0.35, max: 0.35, color: h.color });
      this.apply(id, n, game);
      from = n;
    }
    Sound.sfx('hack');
    game.texts.push({ x: first.x, y: first.y - first.r - 14, text: L(h.name), life: 0.9, max: 0.9, color: h.color, ui: true });
  },
  apply(id, e, game) {
    const st = game.stats;
    if (id === 'freeze') {
      if (e.isBoss) { e.slowT = 3 * st.hackTime; e.hackT = e.slowT; } else { e.freezeT = 3 * st.hackTime; e.hackT = e.freezeT; e.vx = e.vy = 0; }
      Sound.sfx('freeze');
      game.rings.push({ x: e.x, y: e.y, r0: 4, r1: e.r + 16, life: 0.35, max: 0.35, color: '#a8fbff' });
    } else if (id === 'burn') {
      e.burnT = 3.4 * st.hackTime; e.burnSpread = 2; e.hackT = e.burnT;
    } else if (e.isBoss) {
      let n = 0;
      for (const b of game.eBullets) {
        if (b.dead || dist2(b.x, b.y, e.x, e.y) > 150 * 150) continue;
        b.dead = true; n++;
        const a = angleTo(b.x, b.y, e.x, e.y);
        game.pBullets.push(makeShot({ x: b.x, y: b.y, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, dmg: 1.2 * game.playerDamage(), kind: 'mirror' }));
      }
      e.hackT = 2; e.hurt(4 * game.playerDamage(), game);
      if (!n) e.hurt(4 * game.playerDamage(), game);
    } else {
      e.ally = true; e.allyT = 9 * st.hackTime; e.state0 = e.state;
      e.hp = Math.max(e.hp, e.maxHp * 0.6);
      game.rings.push({ x: e.x, y: e.y, r0: 4, r1: e.r + 20, life: 0.4, max: 0.4, color: '#39ff88' });
    }
  },
};
