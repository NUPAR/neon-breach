'use strict';
// ---------------------------------------------------------------------------
// Combat rules: damage, explosions, bullets, hazards, collisions, rewards.
// Mixed into Game (game.js), so `this` is the game.
// ---------------------------------------------------------------------------

const Combat = {
  // --- small helpers ---------------------------------------------------------
  say(key) { Comms.say(key); },
  emitText(x, y, text, color, life = 1.5) { this.texts.push({ x, y, text, life, max: life, color, ui: true }); },
  hint(text) { if (this.hintT > 0 && this.hintText === text) return; this.hintText = text; this.hintT = 1.2; },
  addShake(n) { this.shake = Math.max(this.shake, n * [0, 0.55, 1][Save.data.set.shake]); },
  flash(color, t) { this.flashColor = color; this.flashT = this.flashMax = t; },
  light(x, y, r, c, life = 0.14) { this.flashes.push({ x, y, r, c, life, max: life }); },
  playerDamage() { return this.stats.dmg * loadDamageBonus(this.run.load, this.stats) * (this.overloadT > 0 ? 2 : 1); },
  comboMult() { return 1 + Math.min(this.combo, 40) / 20; },
  foesLeft() { let n = this.spawnList.length + this.telegraphs.length; for (const e of this.enemies) if (!e.ally && !e.vip && !e.isBoss) n++; return n; },

  // --- effects -----------------------------------------------------------------
  explode(x, y, colors, n = 12, power = 1) {
    if (this.particles.length > 900) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(30, 180) * power, life = rand(0.25, 0.6) * Math.sqrt(power);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, color: pick(colors), size: rand(2, 5) });
    }
    this.rings.push({ x, y, r0: 3, r1: 18 * power, life: 0.25, max: 0.25, color: colors[0] });
    this.light(x, y, 60 + 40 * power, colors[1] || colors[0], 0.18);
    this.addShake(1.5 * power);
  },
  // pixel "derez": the sprite flies apart pixel by pixel
  derez(x, y, spr, power = 1) {
    if (!spr || !spr.pixels) return;
    const n = spr.pixels.length, step = Math.max(1, Math.ceil(n / (this.particles.length > 700 ? 40 : 130)));
    for (let i = randInt(0, step - 1); i < n; i += step) {
      const px = spr.pixels[i], a = Math.atan2(px.y, px.x) + rand(-0.4, 0.4), s = rand(20, 95) * power, life = rand(0.45, 0.9);
      this.particles.push({ x: x + px.x, y: y + px.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 16, life, max: life, color: px.c, size: 2, drag: 2.5 });
    }
  },
  impact(x, y, k = 7) {
    this.addShake(k);
    if (k > 5) this.glitchT = Math.max(this.glitchT, 0.2);
    for (let i = 0; i < 3; i++) this.rings.push({ x, y, r0: 6 + i * 10, r1: 80 + i * 32, life: 0.4 + i * 0.1, max: 0.4 + i * 0.1, color: i ? '#9aa6c8' : '#ffffff' });
    for (let i = 0; i < 34; i++) { const a = rand(0, TAU), s = rand(60, 220); this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5, life: 0.6, max: 0.6, color: pick(['#5a6488', '#3a3f5a', '#9aa6c8']), size: 3 }); }
    World.scorch(x, y, 30);
    Sound.sfx('impact');
  },
  sparks(x, y, color, n = 3) {
    for (let i = 0; i < n; i++) { const a = rand(0, TAU), s = rand(50, 150); this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.16, max: 0.16, color, size: 2 }); }
  },
  casing(x, y, a, color = '#ffe14d') {
    const s = Math.cos(a) > 0 ? -1 : 1;
    this.particles.push({ x: x + Math.cos(a) * 6, y: y - 3, vx: s * rand(30, 70), vy: rand(-110, -70), grav: 420, drag: 1, life: 0.42, max: 0.42, color, size: 2, stamp: true });
    this.light(x + Math.cos(a) * 18, y + Math.sin(a) * 16, 46, WEAPONS[this.player.weapon].color, 0.06);
  },

  addScore(n, x, y) {
    const v = Math.round(n * (x !== undefined ? this.comboMult() : 1));
    this.score += v;
    if (x !== undefined && v >= 150) this.texts.push({ x, y: y - 12, text: String(v), life: 0.6, max: 0.6, color: '#8a96b8' });
  },

  // --- spawning -------------------------------------------------------------------
  fireEnemyBullet(x, y, ang, speed, opts = {}) {
    speed *= K * this.stage.bulletMul * diff().bullet;
    this.eBullets.push(Object.assign({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 2.6, life: 9, kind: 'orb', speed }, opts));
  },
  lob(x0, y0, x1, y1, dur, r) {
    x1 = clamp(x1, ARENA.x0 + 6, ARENA.x1 - 6); y1 = clamp(y1, ARENA.y0 + 6, ARENA.y1 - 6);
    this.eBullets.push({ x: x0, y: y0, vx: 0, vy: 0, r: 0, life: 9, kind: 'mortar', lob: { x0, y0, x1, y1, t: 0, dur, r } });
  },
  queueSpawn(type) {
    const p = this.player, room = World.kind === 'boss';
    let s = null;
    for (let i = 0; i < 12; i++) { s = World.freeSpot(p.x, p.y, room ? 120 : 170, room ? 999 : 380); if (!this.boss || this.boss.dead || dist(s.x, s.y, this.boss.x, this.boss.y) > 60) break; }
    const elite = this.phase === 'wave' && Math.random() < this.stage.eliteChance && type !== 'turret';
    this.telegraphs.push({ type, x: s.x, y: s.y, t: 0.85, max: 0.85, elite });
    Sound.sfx('spawn');
  },
  materialise(t) {
    const e = new ENEMY_TYPES[t.type](t.x, t.y);
    e.scaleHp(this.threat);
    if (t.elite) { e.makeElite(pick(ELITE_AFFIXES)); if (!this.flags.elite) { this.flags.elite = true; Comms.say('elite'); } }
    this.enemies.push(e);
    this.rings.push({ x: t.x, y: t.y, r0: 18, r1: 3, life: 0.2, max: 0.2, color: t.elite ? '#ffe14d' : '#ff2a8a' });
    this.light(t.x, t.y, 70, '#ff2a8a', 0.2);
    return e;
  },
  nearestEnemy(x, y, maxD, exclude) {
    let best = null, bd = maxD * maxD;
    for (const e of this.enemies) {
      if (e.dead || e.phased || e.ally || (exclude && exclude.has(e)) || (e.isBoss && e.invuln)) continue;
      const d = dist2(x, y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  },
  enemyAt(x, y) { for (const e of this.enemies) if (!e.dead && !e.phased && !e.ally && dist2(x, y, e.x, e.y) < (e.r + 5) ** 2) return e; return null; },

  // --- pickups & rewards --------------------------------------------------------------
  spawnShards(x, y, total) {
    total = Math.round(total);
    const big = Math.floor(total / 5), small = total - big * 5;
    const push = (v) => { const a = rand(0, TAU), s = rand(50, 150); this.shardList.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, v, life: 26, t: 0, seed: Math.random() * 10 }); };
    for (let i = 0; i < big; i++) push(5);
    for (let i = 0; i < small; i++) push(1);
  },
  collectShard(s) { this.run.shards += s.v; Sound.sfx('shard'); },
  collectAllShards() { for (const s of this.shardList) this.run.shards += s.v; this.shardList = []; },
  spawnHeal(x, y, v = 1) { this.pickups.push({ v, x: clamp(x, ARENA.x0 + 12, ARENA.x1 - 12), y: clamp(y, ARENA.y0 + 12, ARENA.y1 - 14), life: 18 }); },
  healPlayer(n, text) {
    const p = this.player;
    if (p.hp >= this.stats.maxHp) return false;
    p.hp = Math.min(this.stats.maxHp, p.hp + n);
    this.texts.push({ x: p.x, y: p.y - 30, text: text || `+${n} HP`, life: 1.2, max: 1.2, color: '#ff8fc8', ui: !!text, big: !text });
    this.rings.push({ x: p.x, y: p.y, r0: 5, r1: 26, life: 0.3, max: 0.3, color: '#ff3344' });
    Sound.sfx('heal');
    return true;
  },
  relieve(n) { const b = this.run.load; this.run.load = Math.max(0, b - n); this.updateThreat(); return b - this.run.load; },

  onEnemyKilled(e) {
    const st = this.stats, p = this.player;
    this.combo++; this.comboT = 3;
    if (this.combo % 10 === 0) { Sound.sfx('chain'); this.texts.push({ x: e.x, y: e.y - 20, text: `CHAIN ${this.combo}`, life: 0.8, max: 0.8, color: '#ffa27a', big: true }); }
    const k = e.elite ? 3 : 1;
    p.en = Math.min(st.maxEn, p.en + 7 * k); p.ram = Math.min(st.maxRam, p.ram + 0.4 * k);
    const n = e.shards * st.shardMult;
    this.spawnShards(e.x, e.y, Math.floor(n) + (Math.random() < n % 1 ? 1 : 0));
    if (Math.random() < (e.elite ? 0.25 : 0.025)) this.spawnHeal(e.x, e.y);
    if (e.elite) this.hitstop = Math.max(this.hitstop, 0.05);
    if (st.chain > 0 && Math.random() < st.chain) this.chainLightning(e.x, e.y, st.chainTargets, 3 * st.elecMult * this.playerDamage(), e);
    if (st.killBlast > 0) this.blast(e.x, e.y, 32, st.killBlast * this.playerDamage(), ['#9a4dff', '#d1a8ff', '#ffffff'], e);
    this.kills++;
    if (st.dawn && this.kills % 20 === 0) this.dawnPulse();
  },
  bossMark(boss) {
    this.spawnShards(boss.x, boss.y, 10);
    // every quarter of a boss's health knocks loose a double repair kit
    if (this.player.hp < this.stats.maxHp) this.spawnHeal(rand(ARENA.x0 + 60, ARENA.x1 - 60), rand(ARENA.cy, ARENA.y1 - 30), 2);
  },
  objectiveBonus(o) {
    const n = 14 + this.stage.id * 4, l = this.relieve(4);
    this.run.shards += n;
    this.run.bonus = (this.run.bonus || 0) + 1;
    this.toast = { text: T('obj_bonus', n) + (l ? `  ·  ${T('load_down', l)}` : ''), t: 3, color: '#39ff88' };
    this.addScore(500 * this.stage.id);
    Sound.sfx('legend');
  },

  // --- damage in an area ---------------------------------------------------------------
  blast(x, y, r, dmg, colors, exclude) {
    for (const e of this.enemies.slice()) if (!e.dead && !e.phased && !e.ally && e !== exclude && dist2(x, y, e.x, e.y) < (r + e.r) ** 2) { e.hurt(dmg, this); const a = angleTo(x, y, e.x, e.y); e.knock(Math.cos(a), Math.sin(a), 90); }
    for (const s of World.solids) if (s.active && s.hp !== Infinity && s.hits(x, y + 6, r * 0.8)) World.hitSolid(s, dmg, this);
    this.rings.push({ x, y, r0: 5, r1: r, life: 0.24, max: 0.24, color: colors[0] });
    this.explode(x, y, colors, 9, Math.max(0.6, r / 44));
    Sound.sfx('explode');
  },
  rocketBlast(b) { this.blast(b.x, b.y, b.blast, b.dmg, ['#ffb43a', '#ffe14d', '#ff5a1f', '#ffffff'], null); World.scorch(b.x, b.y + 6, b.blast * 0.6); },
  mortarBlast(x, y, r) {
    const p = this.player;
    this.explode(x, y, ['#ff8a1f', '#ffe14d', '#5a5460'], 16, 1.1);
    World.scorch(x, y + 4, r * 0.8);
    Sound.sfx('explode');
    if (dist2(x, y, p.x, p.y) < (r + p.r) ** 2) this.hurtPlayer('mortar');
    for (const c of this.civilians) if (dist2(x, y, c.x, c.y) < (r + 6) ** 2) this.hurtCivilian(c, 2);
    for (const s of World.solids) if (s.active && s.hp !== Infinity && s.hits(x, y + 6, r * 0.7)) World.hitSolid(s, 6, this);
    if (this.relayGuard && dist2(x, y, this.relayGuard.relay.x, this.relayGuard.relay.y) < (r + 18) ** 2) this.relayGuard.damage(5, this);
  },
  barrelBlast(x, y) {
    const p = this.player;
    this.blast(x, y, 62, 9 * Math.max(1, this.threat) + 4 * this.playerDamage(), ['#ff8a1f', '#ffe14d', '#ff3344', '#ffffff'], null);
    this.addShake(5);
    World.scorch(x, y, 44);
    if (dist2(x, y, p.x, p.y) < 40 * 40) this.hurtPlayer('barrel');
    for (const c of this.civilians) if (dist2(x, y, c.x, c.y) < 44 * 44) this.hurtCivilian(c, 2);
  },
  chainLightning(x, y, n, dmg, from) {
    const hit = new Set([from]);
    let px = x, py = y;
    for (let k = 0; k < n; k++) {
      const t = this.nearestEnemy(px, py, 112, hit);
      if (!t) break;
      this.bolts.push(makeBolt(px, py, t.x, t.y));
      this.light(t.x, t.y, 60, '#ffe14d', 0.12);
      hit.add(t); t.hurt(dmg, this);
      px = t.x; py = t.y;
    }
    if (hit.size > 1) Sound.sfx('zap');
  },
  logicBomb(e) {
    const st = this.stats;
    this.blast(e.x, e.y, 42, 4 * this.playerDamage(), ['#9a4dff', '#d1a8ff', '#ff2a8a'], null);
    if (st.bombChain) for (const o of this.enemies) if (o !== e && !o.dead && !o.ally && !o.bombT && dist2(o.x, o.y, e.x, e.y) < 64 * 64 && Math.random() < st.bombChain) o.bombT = 1;
  },
  emp(x, y) {
    for (const b of this.eBullets) if (!b.dead && dist2(b.x, b.y, x, y) < 112 * 112) { b.dead = true; this.sparks(b.x, b.y, '#ffe14d', 1); }
    for (const e of this.enemies.slice()) if (!e.dead && !e.ally && dist2(e.x, e.y, x, y) < 112 * 112) e.hurt(5 * this.stats.elecMult * this.playerDamage(), this);
    this.rings.push({ x, y, r0: 6, r1: 112, life: 0.35, max: 0.35, color: '#ffe14d' }, { x, y, r0: 4, r1: 80, life: 0.3, max: 0.3, color: '#ffffff' });
    Sound.sfx('emp'); this.addShake(3);
  },
  purgeBullets(color) { for (const b of this.eBullets) { b.dead = true; this.sparks(b.x, b.y, color, 1); } },
  dawnPulse() {
    const p = this.player;
    this.purgeBullets('#ffe9a8');
    for (const e of this.enemies.slice()) if (!e.dead && !e.ally) e.hurt(8 * this.playerDamage(), this);
    this.pulseRings(p.x, p.y);
    this.showBanner(T('dawn_wave'), '', 1.2, true);
  },
  pulseRings(x, y) {
    for (let i = 0; i < 4; i++) this.rings.push({ x, y, r0: 6 + i * 16, r1: 360, life: 0.7 + i * 0.12, max: 0.7 + i * 0.12, color: i % 2 ? '#a8ffd0' : '#ffe9a8' });
    this.flash('#ffe9a8', 0.3);
    Sound.sfx('purify');
  },
  // the relay finished uploading: everything Nexus nearby goes down
  uploadPulse(x, y) {
    this.purgeBullets('#ffe9a8');
    this.pulseRings(x, y);
    this.addShake(6);
    this.spawnList = []; this.telegraphs = [];
    for (const e of this.enemies.slice()) if (!e.dead && !e.ally) e.hurt(e.maxHp * 9, this);
  },
  arcNode(x, y) {
    const p = this.player, dmg = this.stats.arc * this.stats.elecMult * this.playerDamage();
    this.arcNodes.push({ x, y: y + 6, life: 0.5, max: 0.5 });
    for (const e of this.enemies.slice()) {
      if (e.dead || e.phased || e.ally || p.arcHits.has(e) || dist2(x, y, e.x, e.y) >= (15 + e.r) ** 2) continue;
      p.arcHits.add(e);
      this.bolts.push(makeBolt(x, y, e.x, e.y));
      e.hurt(dmg, this); Sound.sfx('zap');
    }
  },
  dashSlice(p) {
    const dmg = this.stats.dashHit * this.playerDamage();
    for (const e of this.enemies.slice()) {
      if (e.dead || e.phased || e.ally || p.cutHits.has(e) || dist2(p.x, p.y, e.x, e.y) >= (p.r + e.r + 7) ** 2) continue;
      p.cutHits.add(e);
      e.hurt(dmg, this); this.sparks(e.x, e.y, '#a8ffd0', 6);
    }
  },
  // hitscan beam: goes through enemies, shields and walls
  railShot(x, y, a, dmg, refund) {
    const n = rayLength(x, y, a, false), x1 = x + Math.cos(a) * n, y1 = y + Math.sin(a) * n, st = this.stats, p = this.player;
    this.rails.push({ x0: x, y0: y, x1, y1, life: 0.28, max: 0.28 });
    for (const e of this.enemies.slice()) {
      if (e.dead || e.phased || e.ally || segDist(e.x, e.y - (e.human ? 4 : e.hover * 0.5), x, y, x1, y1) > e.r + 5) continue;
      const crit = Math.random() < st.crit, d = dmg * (crit ? st.critMult : 1);
      if (e.isBoss && e.invuln) { Sound.sfx('block'); continue; }
      e.hurt(d, this); e.knock(Math.cos(a), Math.sin(a), 160);
      this.sparks(e.x, e.y, '#ffffff', 6);
      this.texts.push({ x: e.x, y: e.y - e.r - 14, text: crit ? `${Math.ceil(d)}!` : String(Math.ceil(d)), life: 0.6, max: 0.6, color: crit ? '#ffe14d' : '#d1a8ff', big: true });
      if (refund && e.dead) p.en = Math.min(st.maxEn, p.en + 10);
      if (st.bomb && !e.dead && !e.bombT && Math.random() < st.bomb * 3) e.bombT = 1.2;
    }
    for (const s of World.solids) if (s.active && s.hp !== Infinity && segDist(s.x + s.w / 2, s.y + s.h / 2, x, y + 6, x1, y1 + 6) < s.w / 2 + 2) World.hitSolid(s, dmg, this);
    for (const b of this.eBullets) if (!b.dead && !b.lob && segDist(b.x, b.y, x, y, x1, y1) < 7) { b.dead = true; this.sparks(b.x, b.y, '#d1a8ff', 1); }
    for (let i = 0; i < n; i += 26) this.particles.push({ x: x + Math.cos(a) * i, y: y + Math.sin(a) * i, vx: rand(-20, 20), vy: rand(-20, 20), life: 0.5, max: 0.5, color: '#d1a8ff', size: 2 });
    this.hitstop = Math.max(this.hitstop, 0.03);
  },

  // --- getting hurt -----------------------------------------------------------------------
  hurtPlayer(kind) {
    const p = this.player, st = this.stats;
    if (p.dead || p.invuln > 0 || p.dashing || this.overloadT > 0 || this.god) return;
    if (['purify', 'bossDeath', 'bossIntro', 'waveBreak'].includes(this.phase)) return;
    if (p.shieldUp) {
      p.shieldUp = false; p.shieldT = 12; p.invuln = 0.6;
      this.rings.push({ x: p.x, y: p.y, r0: 8, r1: 34, life: 0.3, max: 0.3, color: '#29f0ff' });
      this.flash('#29f0ff', 0.12); Sound.sfx('block');
      return;
    }
    p.hp -= 1; p.invuln = diff().grace;
    this.lastHit = kind; this.hitsTaken++;
    this.combo = 0;
    this.addShake(5);
    this.hitstop = 0.08;
    this.flash('#ff3344', 0.2);
    this.glitchT = Math.max(this.glitchT, 0.22);
    Sound.sfx('hurt');
    for (const b of this.eBullets) if (!b.dead && !b.lob && dist2(b.x, b.y, p.x, p.y) < 38 * 38) { b.dead = true; this.sparks(b.x, b.y, '#ff8fc8', 2); }
    if (st.emp) this.emp(p.x, p.y);
    if (p.hp === 1 && !this.flags.lowHp) { this.flags.lowHp = true; Comms.say('low_hp'); }
    if (p.hp > 0) return;
    if (st.secondHeart && !p.rebootUsed) {
      p.rebootUsed = true; p.hp = 2; p.invuln = 2.5;
      this.purgeBullets('#ffffff');
      this.flash('#ffffff', 0.5);
      this.emitText(p.x, p.y - 30, T('reboot'), '#ffe14d');
      Sound.sfx('reboot');
      return;
    }
    p.dead = true;
    this.derez(p.x, p.y - 7, humanSet('lumen')[0][0], 1.8);
    this.explode(p.x, p.y, ['#29f0ff', '#a8fbff', '#ff2a8a', '#ffffff'], 40, 1.8);
    Sound.sfx('bigExplode'); Sound.music(null);
    this.glitchT = 1.2;
    this.setPhase('dying', 1.8);
  },
  startOverload() {
    this.overloadT = 7;
    this.flash('#ff2a8a', 0.4); this.addShake(5);
    this.showBanner(T('overload'), T('overload_sub'), 1.8, true);
    Sound.sfx('overload'); Comms.say('overload');
  },
  crash() {
    const p = this.player;
    if (!this.stats.limiter) p.hp = Math.max(1, p.hp - 1);
    this.run.load = 75;
    this.updateThreat();
    this.glitchT = 0.9; p.invuln = 1.5;
    this.flash('#ffffff', 0.3);
    this.showBanner(T('crash'), T('crash_sub'), 1.8, true);
    Sound.sfx('glitch'); Sound.sfx('hurt'); Comms.say('crash');
  },

  // --- citizens ----------------------------------------------------------------------------
  countFreed(c) {
    const run = this.run;
    run.freed++;
    Save.data.freed = (Save.data.freed || 0) + 1; Save.write();
    const l = this.relieve(3);
    this.spawnShards(c.x, c.y, 2);
    this.emitText(c.x, c.y - 34, L(pick(FREED_LINES)), '#ffe9a8', 2);
    if (l) this.texts.push({ x: c.x, y: c.y - 20, text: `LOAD -${l}`, life: 1, max: 1, color: '#39ff88', big: true });
    this.rings.push({ x: c.x, y: c.y, r0: 5, r1: 32, life: 0.4, max: 0.4, color: '#ffe9a8' });
    this.light(c.x, c.y, 80, '#ffe9a8', 0.4);
    Sound.sfx('heal');
    if (run.freed % 5 === 0) this.healPlayer(1, T('freed_heal'));
  },
  freeCivilian(c) { c.free(); this.countFreed(c); },
  hurtCivilian(c, n) {
    if (c.state !== 'escort' || c.hurtT > this.playTime) return;
    c.hurtT = this.playTime + 0.7; c.hp -= n; c.flash = 0.1;
    Sound.sfx('hit');
    if (c.hp <= 0 && this.obj && this.obj.down) this.obj.down(c, this);
  },

  // --- boss room hazards: flashing floor zones and shockwaves ----------------------------------
  updateZones(dt) {
    const p = this.player;
    for (const z of this.zones) {
      z.t -= dt;
      if (z.t <= 0 && !z.fired) {
        z.fired = true; z.t = -0.001;
        const inside = z.r ? dist2(p.x, p.y, z.x, z.y) < (z.r + p.r) ** 2 : p.x > z.x - 2 && p.x < z.x + z.w + 2 && p.y + 4 > z.y && p.y + 4 < z.y + z.h;
        if (inside) this.hurtPlayer('zone');
        if (z.boom) { this.explode(z.x, z.y, ['#ff8a1f', '#ffe14d', '#ffffff'], 9, 0.9); World.scorch(z.x, z.y, z.r); } else if (!z.r) for (let i = 0; i < 12; i++) this.particles.push({ x: rand(z.x, z.x + z.w), y: rand(z.y, z.y + z.h), vx: 0, vy: rand(-140, -40), life: 0.4, max: 0.4, color: z.color, size: 3 });
        if (!z.boom || Math.random() < 0.4) Sound.sfx(z.boom ? 'explode' : 'beam');
        this.addShake(2);
      }
    }
    this.zones = this.zones.filter((z) => z.t > -0.16);
    for (const w of this.waves) {
      w.r += w.v * dt;
      if (Math.abs(dist(p.x, (p.y - w.y) * 1.35 + w.y, w.x, w.y) - w.r) < 6) this.hurtPlayer('wave');
    }
    this.waves = this.waves.filter((w) => w.r < w.max);
  },

  // --- collisions ------------------------------------------------------------------------------
  separateEnemies() {
    const es = this.enemies;
    for (let i = 0; i < es.length; i++) {
      const a = es[i];
      if (a.dead || a.isBoss || a.phased) continue;
      for (let j = i + 1; j < es.length; j++) {
        const b = es[j];
        if (b.dead || b.isBoss || b.phased || (a.heavy && b.heavy)) continue;
        const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 1e-4) continue;
        const d = Math.sqrt(d2), push = min - d, nx = dx / d, ny = dy / d, wa = a.heavy ? 0 : b.heavy ? 1 : 0.5;
        a.x -= nx * push * wa; a.y -= ny * push * wa;
        b.x += nx * push * (1 - wa); b.y += ny * push * (1 - wa);
      }
    }
  },

  // a hit registers on the body: people and flyers are drawn above their feet
  bodyHit(b, e) { const dy = e.human ? -4 : -e.hover * 0.6; return dist2(b.x, b.y, e.x, e.y + dy) < (b.r + e.r) ** 2 || (e.hover > 5 && dist2(b.x, b.y, e.x, e.y) < (b.r + e.r * 0.8) ** 2); },

  collide() {
    const p = this.player, st = this.stats;
    for (const b of this.pBullets) {
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (e.dead || e.ally || b.hits.has(e) || !this.bodyHit(b, e)) continue;
        if (b.kind === 'rocket') { if (e.phased) continue; b.dead = true; this.rocketBlast(b); break; }
        const res = e.takeHit(b, this);
        if (res === 'pass') continue;
        if (res === 'blocked') { b.dead = true; break; }
        const sp = Math.hypot(b.vx, b.vy) || 1;
        e.knock(b.vx / sp, b.vy / sp, b.push);
        this.sparks(b.x, b.y, b.crit ? '#ffe14d' : '#ffffff', b.crit ? 4 : 2);
        if (b.crit) {
          this.texts.push({ x: e.x, y: e.y - e.r - 12, text: `${Math.ceil(b.dmg)}!`, life: 0.5, max: 0.5, color: '#ffe14d', big: true });
          Sound.sfx('crit');
          if (st.critBlast) this.blast(b.x, b.y, 24, st.critBlast * this.playerDamage(), ['#ffe14d', '#ff8a1f'], e);
        }
        if (b.bomb && !e.dead && !e.bombT && Math.random() < b.bomb) e.bombT = 1.2;
        b.hits.add(e);
        if (b.pierce > 0) b.pierce--; else { b.dead = true; break; }
      }
      if (b.dead) continue;
      for (const eb of this.eBullets) {
        if (eb.dead || !eb.shootable || dist2(b.x, b.y, eb.x, eb.y) >= 70) continue;
        eb.dead = true;
        this.explode(eb.x, eb.y, ['#ff8a1f', '#ffe14d'], 6, 0.6); this.addScore(20); Sound.sfx('explode');
        if (b.pierce > 0) b.pierce--; else { b.dead = true; break; }
      }
    }
    // stray fire and collisions hurt the people being escorted
    if (this.obj && this.obj.people) {
      for (const c of this.obj.people) {
        if (c.state !== 'escort') continue;
        for (const eb of this.eBullets) if (!eb.dead && !eb.lob && dist2(eb.x, eb.y, c.x, c.y - 2) < 110) { eb.dead = true; this.hurtCivilian(c, 1); }
        for (const e of this.enemies) if (!e.dead && !e.ally && e.contact && !e.phased && dist2(e.x, e.y, c.x, c.y) < (e.r + 8) ** 2) this.hurtCivilian(c, 1);
      }
    }
    if (p.dead) return;
    if (p.dashing) for (const c of this.civilians) {
      if (c.state !== 'trance' || dist2(c.x, c.y, p.x, p.y) >= (c.r + p.r + 9) ** 2) continue;
      if (c.vip) { c.state = 'escort'; c.hp = 3; this.emitText(c.x, c.y - 34, L(FREED_LINES[6]), '#ffe9a8'); this.rings.push({ x: c.x, y: c.y, r0: 5, r1: 32, life: 0.4, max: 0.4, color: '#ffe9a8' }); Sound.sfx('heal'); } else this.freeCivilian(c);
    }
    if (st.mirror && p.dashing) for (const eb of this.eBullets) {
      if (eb.dead || eb.lob || dist2(eb.x, eb.y, p.x, p.y) > (eb.r + p.r + 9) ** 2) continue;
      eb.dead = true;
      const t = this.nearestEnemy(eb.x, eb.y, 320), a = t ? angleTo(eb.x, eb.y, t.x, t.y) : Math.atan2(-eb.vy, -eb.vx);
      this.pBullets.push(makeShot({ x: eb.x, y: eb.y, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, dmg: 1.5 * this.playerDamage(), kind: 'mirror' }));
    }
    for (const eb of this.eBullets) if (!eb.dead && !eb.lob && circleHit(eb, p)) { const hp = p.hp, sh = p.shieldUp; this.hurtPlayer('bullet'); if (p.hp < hp || sh !== p.shieldUp) eb.dead = true; }
    for (const e of this.enemies) {
      if (e.dead || e.ally || !e.contact || e.phased || e.freezeT > 0) continue;
      const min = e.r * 0.85 + p.r, d2 = dist2(e.x, e.y, p.x, p.y);
      if (d2 >= min * min) continue;
      this.hurtPlayer('touch');
      if (e.isBoss) { const d = Math.sqrt(d2) || 1; p.x = clamp(e.x + ((p.x - e.x) / d) * (min + 1), ARENA.x0 + 6, ARENA.x1 - 6); p.y = clamp(e.y + ((p.y - e.y) / d) * (min + 1), ARENA.y0 + 4, ARENA.y1 - 8); }
    }
    for (const pk of this.pickups) if (!pk.dead && dist2(pk.x, pk.y, p.x, p.y) < 15 * 15 && this.healPlayer(pk.v || 1)) pk.dead = true;
  },
};
