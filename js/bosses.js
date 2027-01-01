'use strict';
// ---------------------------------------------------------------------------
// Bosses. Each has a cinematic entrance (introUpdate, driven by the game's
// 'bossIntro' phase) and a state machine cycling through attack patterns.
// They fight on a single screen without cover, so every attack is readable:
//   game.zones  - floor areas that flash, then detonate
//   game.waves  - expanding shockwaves; dash through them
// ---------------------------------------------------------------------------

class Boss extends Enemy {
  constructor(x, y, o, name, key) {
    super(x, y, o);
    this.isBoss = true;
    this.name = name;
    this.key = key;
    this.invuln = true;
    this.heavy = true;
    this.marks = [0.75, 0.5, 0.25];
    this.state = 'intro';
    this.stateT = 0; this.shotT = 0;
    this.count = 0; this.ci = 0;
    this.beams = []; this.beamOn = false;
    this.phase = 1;
  }
  get ratio() { return Math.max(0, this.hp / this.maxHp); }
  update(dt, game) {
    if (game.phase === 'bossIntro') { this.t += dt; this.flash -= dt; this.introUpdate(dt, game, game.introT); return; }
    super.update(dt, game);
  }
  introUpdate() {}
  introFinish() {}
  beginFight() { this.introFinish(); this.invuln = false; this.rest(0.7); }
  takeHit(b, game) {
    if (this.invuln) { Sound.sfx('block'); return 'blocked'; }
    return super.takeHit(b, game);
  }
  hurt(d, game, quiet) {
    if (this.invuln) return;
    super.hurt(d, game, quiet);
    while (!this.dead && this.marks.length && this.ratio < this.marks[0]) { this.marks.shift(); game.bossMark(this); }
  }
  keepInArena() { if (this.state !== 'intro') super.keepInArena(); }
  rest(t) { this.state = 'idle'; this.stateT = t; }
  nextPattern(cycle) {
    this.state = cycle[this.ci++ % cycle.length];
    this.count = 0; this.shotT = 0.25; this.stateT = 0;
  }
  setPhase(ph, game) {
    if (ph === this.phase) return false;
    this.phase = ph; this.ci = 0; this.beams = []; this.beamOn = false;
    game.phaseShift(this);
    this.rest(1.4);
    return true;
  }
  minions(game) { return game.enemies.filter((e) => !e.isBoss && !e.ally).length; }
  ring(game, n, speed, offset = 0, opts) { for (let i = 0; i < n; i++) game.fireEnemyBullet(this.x, this.y, offset + (i / n) * TAU, speed, opts); }
  fan(game, x, y, n, spreadAng, speed, opts) {
    const base = angleTo(x, y, game.player.x, game.player.y);
    for (let i = 0; i < n; i++) game.fireEnemyBullet(x, y, base + (n === 1 ? 0 : i / (n - 1) - 0.5) * spreadAng, speed, opts);
  }
  atWall(dt) {
    const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
    return nx <= ARENA.x0 + this.r || nx >= ARENA.x1 - this.r || ny <= ARENA.y0 + this.r * 0.6 || ny >= ARENA.y1 - this.r - 2;
  }
  // dotted line that shows where a charge will go
  drawPath(ctx, time, color) {
    const L_ = rayLength(this.x, this.y, this.dir), c = Math.cos(this.dir), s = Math.sin(this.dir);
    for (let i = this.r; i < L_; i += 8) pxRect(ctx, this.x + c * i - 1, this.y + 6 + s * i - 1, 4, 3, Math.floor(time * 20 - i * 0.12) % 2 ? color : '#7a1420');
  }
  // rotating laser beams shared by CORE.AI and ARGENT
  startBeams(game, n) {
    const base = angleTo(this.x, this.y, game.player.x, game.player.y) + Math.PI / n;
    this.beams = Array.from({ length: n }, (_, i) => base + (i / n) * TAU);
    this.beamOn = false;
    this.state = 'beamCharge'; this.stateT = 1.1;
    Sound.sfx('charge');
  }
  updateBeams(dt, game, speed) {
    const p = game.player;
    this.beams = this.beams.map((a) => a + speed * dt);
    for (const a of this.beams) {
      const L_ = rayLength(this.x, this.y, a), ex = this.x + Math.cos(a) * L_, ey = this.y + Math.sin(a) * L_;
      if (segDist(p.x, p.y, this.x, this.y, ex, ey) < 5 + p.r) game.hurtPlayer('beam');
      if (Math.random() < 0.6) game.particles.push({ x: ex, y: ey, vx: rand(-90, 90), vy: rand(-90, 90), life: 0.25, max: 0.25, color: '#ff8fc8', size: 3 });
    }
    if (this.count++ % 20 === 0) Sound.sfx('beam');
  }
  drawBeams(ctx, time) {
    for (const a of this.beams) {
      const L_ = rayLength(this.x, this.y, a), ex = this.x + Math.cos(a) * L_, ey = this.y + Math.sin(a) * L_;
      if (this.beamOn) {
        pxLine(ctx, this.x, this.y, ex, ey, '#ff2a8a', 9);
        pxLine(ctx, this.x, this.y, ex, ey, '#ff8fc8', 5);
        pxLine(ctx, this.x, this.y, ex, ey, Math.floor(time * 30) % 2 ? '#ffffff' : '#ffd0ec', 3);
      } else if (Math.floor(time * 16) % 2 === 0) for (let i = 26; i < L_; i += 5) pxRect(ctx, this.x + Math.cos(a) * i, this.y + Math.sin(a) * i, 2, 2, '#ff2a8a');
    }
  }
  glowBeams(ctx) {
    if (!this.beamOn) return;
    for (const a of this.beams) { const L_ = rayLength(this.x, this.y, a); for (let i = 14; i < L_; i += 22) glow(ctx, this.x + Math.cos(a) * i, this.y + Math.sin(a) * i, '#ff2a8a', 20, 0.28); }
  }
  drawStatus(ctx, time) {
    if (this.slowT > 0 && Math.floor(time * 10) % 3) pxRing(ctx, this.x, this.y, this.r + 8, '#a8fbff');
    if (this.bombT > 0 && Math.floor(time * 18) % 2) drawText(ctx, '!', this.x - 2, this.y - this.r - 24, '#d1a8ff', 3);
  }
  lights(out) { out.push({ x: this.x, y: this.y, r: 120, c: '#e8dcff', a: 0.55 }); }
  die(game) { game.bossDefeated(this); }
}

// ---------------------------------------------------------------------------
// SECTOR 1 - GUARD MK-1: radial bursts, aimed volleys, mortar barrage, stomp
// and a charge that leaves it stunned against the wall.
// ---------------------------------------------------------------------------
class GuardMech extends Boss {
  constructor() {
    super(ARENA.cx, ARENA.y0 - 90, { hp: 315, r: 27, sh: 34, score: 5000, shards: 30, sprite: 'guard', colors: ['#5a6488', '#ff3344', '#ffe14d', '#ff8a1f'] }, 'GUARD MK-1', 'guard');
    this.cycle = ['burst', 'aimed', 'charge', 'mortars', 'stomp', 'charge', 'aimed'];
    this.dir = 0;
    this.homeY = ARENA.y0 + 62;
    this.landed = this.eyeOn = false;
  }
  get enraged() { return this.ratio < 0.5; }
  introUpdate(dt, game, t) {
    const k = clamp(t / 1.2, 0, 1);
    this.y = lerp(ARENA.y0 - 90, this.homeY, k * k);
    if (k >= 1 && !this.landed) { this.landed = true; game.impact(this.x, this.y + 26); }
    if (t > 2 && !this.eyeOn) { this.eyeOn = true; this.flash = 0.25; Sound.sfx('charge'); }
  }
  introFinish() { this.y = this.homeY; this.landed = this.eyeOn = true; }
  think(dt, game) {
    const p = game.player, e = this.enraged;
    this.stateT -= dt; this.shotT -= dt;
    switch (this.state) {
      case 'idle':
        this.seek(p.x, this.homeY + Math.sin(this.t) * 18, 36, 1.5, dt);
        if (this.stateT <= 0) { this.nextPattern(this.cycle); if (this.state === 'charge') { this.state = 'windup'; this.stateT = e ? 0.65 : 0.85; Sound.sfx('charge'); } if (this.state === 'stomp') this.stateT = 0.6; }
        break;
      case 'burst':
        this.vx *= 0.9; this.vy *= 0.9;
        if (this.shotT <= 0) {
          const n = e ? 24 : 18;
          this.ring(game, n, 60, this.count * (TAU / n) * 0.5);
          Sound.sfx('enemyShot');
          this.shotT = e ? 0.38 : 0.52;
          if (++this.count >= (e ? 4 : 3)) this.rest(e ? 0.7 : 1.1);
        }
        break;
      case 'aimed':
        this.vx *= 0.9; this.vy *= 0.9;
        if (this.shotT <= 0) {
          const side = this.count % 2 ? 26 : -26;
          this.fan(game, this.x + side, this.y + 12, e ? 5 : 3, e ? 0.8 : 0.5, 92);
          this.muzzle = { x: side, t: 0.06 };
          Sound.sfx('enemyShot');
          this.shotT = 0.26;
          if (++this.count >= 5) this.rest(0.9);
        }
        break;
      case 'mortars':
        this.vx *= 0.9; this.vy *= 0.9;
        if (this.shotT <= 0) {
          game.lob(this.x, this.y - 20, p.x + rand(-60, 60) * (this.count % 3 ? 1 : 0.1), p.y + rand(-46, 46) * (this.count % 3 ? 1 : 0.1), 1.1, 30);
          Sound.sfx('smart');
          this.shotT = e ? 0.16 : 0.24;
          if (++this.count >= (e ? 11 : 7)) this.rest(1.1);
        }
        break;
      case 'stomp': // jump up, shockwave on landing: dash through it
        this.vx *= 0.85; this.vy *= 0.85;
        this.hop = Math.max(0, Math.sin(clamp(1 - this.stateT / 0.6, 0, 1) * Math.PI)) * 26;
        if (this.stateT <= 0) {
          this.hop = 0;
          game.impact(this.x, this.y + 26, 4);
          game.waves.push({ x: this.x, y: this.y + 18, r: 20, v: 175, max: 420, color: '#ff8a1f' });
          if (++this.count < (e ? 3 : 2)) this.stateT = 0.85; else this.rest(1);
        }
        break;
      case 'windup':
        this.vx *= 0.8; this.vy *= 0.8;
        if (this.stateT > 0.18) this.dir = angleTo(this.x, this.y, p.x, p.y);
        if (this.stateT <= 0) { this.state = 'charge'; this.stateT = 1.4; Sound.sfx('dash'); }
        break;
      case 'charge': {
        this.vx = Math.cos(this.dir) * 385; this.vy = Math.sin(this.dir) * 385;
        for (let i = 0; i < 2; i++) game.particles.push({ x: this.x + rand(-20, 20), y: this.y + rand(0, 26), vx: 0, vy: 0, life: 0.35, max: 0.35, color: '#ff8a1f', size: 4 });
        if (this.atWall(dt) || this.stateT <= 0) {
          this.vx = this.vy = 0;
          game.addShake(6);
          Sound.sfx('impact');
          this.ring(game, e ? 18 : 11, 62, rand(0, TAU));
          this.state = 'stun'; this.stateT = 1.1;
        }
        break;
      }
      case 'stun':
        this.vx *= 0.8; this.vy *= 0.8;
        if (Math.random() < 0.3) game.sparks(this.x + rand(-24, 24), this.y + rand(-24, 12), '#ffe14d', 1);
        if (this.stateT <= 0) this.rest(0.5);
        break;
    }
  }
  draw(ctx, time, game) {
    const intro = game && game.phase === 'bossIntro' && !this.landed;
    if (intro) { const k = clamp((this.y - ARENA.y0 + 90) / (this.homeY - ARENA.y0 + 90), 0, 1); drawShadow(ctx, this.x, this.homeY + 32, 10 + k * 26, 3 + k * 8, 0.55); } else drawShadow(ctx, this.x, this.y + 33, 36, 11, 0.5);
    const wind = this.state === 'windup';
    if (wind) this.drawPath(ctx, time, '#ff3344');
    const jx = wind || this.state === 'stun' ? rand(-1.5, 1.5) : 0;
    const moving = Math.hypot(this.vx, this.vy) > 14;
    const spr = SPR.guard[moving ? Math.floor(time * (this.state === 'charge' ? 14 : 5)) % 2 : 0];
    drawSprite(ctx, spr, this.x + jx, this.y - (this.hop || 0), this.flash > 0 || (wind && Math.floor(time * 20) % 2 === 0));
    if (this.muzzle && (this.muzzle.t -= 1 / 60) > 0) { pxCircle(ctx, this.x + this.muzzle.x, this.y + 14, 7, '#ff8a1f'); pxCircle(ctx, this.x + this.muzzle.x, this.y + 14, 4, '#ffffff'); }
  }
  glowBeams(ctx) { if (this.eyeOn) glow(ctx, this.x, this.y - 12 - (this.hop || 0), this.enraged ? '#ff3344' : '#ff8a1f', 34, 0.3); }
}

// ---------------------------------------------------------------------------
// SECTOR 2 - CORE.AI: spirals, nova rings, rotating beams, summons and memory
// purges that wipe whole columns of the floor.
// ---------------------------------------------------------------------------
class ServerCore extends Boss {
  constructor() {
    super(ARENA.cx, ARENA.cy - 26, { hp: 335, r: 30, score: 8000, shards: 40, colors: ['#39ff88', '#b0ffcf', '#6a6650', '#ffffff'] }, 'CORE.AI', 'core');
    this.cycle = ['spiral', 'summon', 'beam', 'purge', 'nova', 'spiral', 'beam', 'purge'];
    this.spin = 0; this.spinDir = 1; this.nodeSpin = 0; this.appear = 0; this.formed = false;
  }
  get enraged() { return this.ratio < 0.5; }
  still() { if (!this._s) { const p = new Px(64, 64); p.ell(32, 32, 30, 30, '#3a392f'); p.ell(32, 32, 18, 18, '#39ff88'); p.ell(32, 32, 8, 8, '#ffffff'); this._s = p.spr(); } return this._s; }
  introUpdate(dt, game, t) {
    this.nodeSpin += dt * 3;
    this.appear = clamp(t / 1.8, 0, 1);
    if (!this.formed) for (let i = 0; i < 6; i++) {
      const a = rand(0, TAU), d = rand(150, 260), x = this.x + Math.cos(a) * d, y = this.y + Math.sin(a) * d, life = rand(0.4, 0.7);
      game.particles.push({ x, y, vx: (this.x - x) / life, vy: (this.y - y) / life, life, max: life, color: Math.random() < 0.5 ? '#39ff88' : '#29f0ff', size: 2, drag: 0 });
    }
    if (this.appear >= 1 && !this.formed) {
      this.formed = true; this.flash = 0.3;
      game.rings.push({ x: this.x, y: this.y, r0: 8, r1: 150, life: 0.5, max: 0.5, color: '#39ff88' });
      game.addShake(4); Sound.sfx('beam');
    }
  }
  introFinish() { this.appear = 1; this.formed = true; }
  think(dt, game) {
    const e = this.enraged, p = game.player;
    this.stateT -= dt; this.shotT -= dt;
    this.nodeSpin += dt * (e ? 2.4 : 1.4);
    this.vx = this.vy = 0;
    switch (this.state) {
      case 'idle':
        if (this.stateT <= 0) {
          this.nextPattern(this.cycle);
          if (this.state === 'spiral') { this.stateT = e ? 5 : 4; this.spinDir *= -1; }
          if (this.state === 'beam') this.startBeams(game, e ? 3 : 2);
        }
        break;
      case 'spiral':
        if (this.shotT <= 0) {
          const arms = e ? 4 : 3;
          for (let k = 0; k < arms; k++) game.fireEnemyBullet(this.x, this.y, this.spin + (k / arms) * TAU, 56, { color: '#ffb63d' });
          this.spin += 0.24 * this.spinDir;
          this.shotT = e ? 0.1 : 0.12;
          if (this.count++ % 3 === 0) Sound.sfx('enemyShot');
        }
        if (this.stateT <= 0) this.rest(0.9);
        break;
      case 'nova':
        if (this.shotT <= 0) {
          this.ring(game, 24, 52, this.count % 2 ? Math.PI / 24 : 0, { kind: 'big', r: 5, color: '#ffb63d' });
          Sound.sfx('enemyShot');
          this.shotT = 0.6;
          if (++this.count >= 4) this.rest(0.8);
        }
        break;
      case 'purge': { // every other memory block is erased; stand in the ones left
        if (this.shotT <= 0) {
          const n = e ? 10 : 8, w = ARENA.w / n, odd = this.count % 2;
          const horiz = e && this.count % 4 > 1;
          if (horiz) { const m = 6, h = ARENA.h / m; for (let i = 0; i < m; i++) if (i % 2 === odd) game.zones.push({ x: ARENA.x0, y: ARENA.y0 + i * h, w: ARENA.w, h, t: 1.05, max: 1.05, color: '#ffb63d' }); } else for (let i = 0; i < n; i++) if (i % 2 === odd) game.zones.push({ x: ARENA.x0 + i * w, y: ARENA.y0, w, h: ARENA.h, t: 1.05, max: 1.05, color: '#ffb63d' });
          Sound.sfx('lock');
          this.shotT = e ? 1.15 : 1.35;
          if (++this.count >= 4) this.rest(1.5);
        }
        break;
      }
      case 'summon':
        if (this.minions(game) < 6) for (let i = 0; i < (e ? 5 : 3); i++) game.queueSpawn(i % 2 ? 'drone' : 'virus');
        this.rest(1.3);
        break;
      case 'beamCharge':
        if (this.stateT <= 0) { this.state = 'beamFire'; this.stateT = 3; this.beamOn = true; Sound.sfx('beam'); game.addShake(2); }
        break;
      case 'beamFire':
        this.updateBeams(dt, game, (e ? 0.95 : 0.72) * this.spinDir);
        if (this.stateT <= 0) { this.beamOn = false; this.beams = []; this.rest(1.1); }
        break;
    }
    this.eye = angleTo(this.x, this.y, p.x, p.y);
  }
  draw(ctx, time) {
    this.drawBeams(ctx, time);
    const x = this.x, y = this.y;
    if (!this.formed) {
      if (Math.floor(time * 20) % 2) pxRing(ctx, x, y, 32, '#39ff88');
      pxCircle(ctx, x, y, this.appear * 30, '#24241d');
      pxCircle(ctx, x, y, this.appear * 16, '#1a6a3a');
      return;
    }
    const f = this.flash > 0, C = (c) => (f ? '#ffffff' : c);
    const hot = this.enraged ? '#ff3344' : '#39ff88', light = this.enraged ? '#ff9aa8' : '#b0ffcf', dark = this.enraged ? '#7a1420' : '#146a3a';
    drawShadow(ctx, x, y + 38, 34, 9, 0.5);
    // cables up to the ceiling
    for (const o of [-20, -8, 8, 20]) pxLine(ctx, x + o, y - 24, x + o * 1.7, ARENA.y0, '#14140f', 3);
    pxCircle(ctx, x, y, 33, C('#0b0a08'));
    pxCircle(ctx, x, y, 31, C('#3b3a30'));
    pxCircle(ctx, x - 1, y - 2, 28, C('#55523f'));
    pxCircle(ctx, x, y, 25, C('#201f19'));
    // armour plates
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; pxLine(ctx, x + Math.cos(a) * 25, y + Math.sin(a) * 25, x + Math.cos(a) * 32, y + Math.sin(a) * 32, C('#0b0a08'), 2); }
    pxRing(ctx, x, y, 23, C(dark)); pxRing(ctx, x, y, 22, C(hot));
    for (let i = 0; i < 6; i++) {
      const a = this.nodeSpin + (i / 6) * TAU, nx = x + Math.cos(a) * 28, ny = y + Math.sin(a) * 28;
      pxCircle(ctx, nx, ny, 4, C('#0b0a08')); pxCircle(ctx, nx, ny, 3, C(Math.floor(time * 6 + i) % 3 ? hot : '#ffffff'));
    }
    for (let i = 0; i < 12; i++) { const a = -this.nodeSpin * 0.6 + (i / 12) * TAU; if (i % 3) pxRect(ctx, x + Math.cos(a) * 18 - 1, y + Math.sin(a) * 18 - 1, 2, 2, C(hot)); }
    const pulse = 12 + (Math.sin(time * 6) > 0 ? 1 : 0);
    pxCircle(ctx, x, y, 15, C('#0b0a08')); pxCircle(ctx, x, y, pulse, C(hot)); pxCircle(ctx, x - 1, y - 1, 8, C(light));
    const a = this.eye || Math.PI / 2;
    pxCircle(ctx, x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4, C('#0b0a08')); pxRect(ctx, x + Math.cos(a) * 5 - 2, y + Math.sin(a) * 5 - 3, 2, 2, '#ffffff');
  }
  glowBeams(ctx) { super.glowBeams(ctx); if (this.formed) glow(ctx, this.x, this.y, this.enraged ? '#ff3344' : '#39ff88', 60, 0.35); }
  lights(out) { out.push({ x: this.x, y: this.y, r: 170, c: this.enraged ? '#ff8a90' : '#a0ffc8', a: 0.7 }); }
}

// ---------------------------------------------------------------------------
// SECTOR 3 - MIRA: Nexus's companion idol AI. Heart bursts, stalking
// spotlights, ad-banner walls. Phase 2 "LIVE": two hologram decoys - only the
// real Mira casts a shadow.
// ---------------------------------------------------------------------------
class Mira extends Boss {
  constructor() {
    super(ARENA.cx, ARENA.y0 - 60, { hp: 298, r: 17, score: 15000, shards: 45, sprite: 'mira', colors: ['#ff8fc8', '#ff2a8a', '#29f0ff', '#ffffff'] }, 'MIRA', 'mira');
    this.cycles = {
      1: ['hearts', 'spot', 'fan', 'hearts', 'dance', 'summon', 'spot'],
      2: ['broadcast', 'hearts', 'shuffle', 'spot', 'fan', 'dance', 'hearts', 'summon', 'shuffle'],
    };
    this.homeY = ARENA.y0 + 66;
    this.decoys = []; this.spots = [];
    this.posed = false; this.fakeT = 0;
  }
  introUpdate(dt, game, t) {
    this.y = lerp(ARENA.y0 - 60, this.homeY, easeOut(clamp(t / 1.6, 0, 1)));
    if (Math.random() < 0.8) game.particles.push({ x: this.x + rand(-36, 36), y: this.y + rand(-30, 30), vx: 0, vy: rand(-40, -10), life: 0.5, max: 0.5, color: pick(['#ff8fc8', '#ffffff', '#ffe14d']), size: 2 });
    if (t > 1.8 && !this.posed) {
      this.posed = true; this.flash = 0.3;
      game.rings.push({ x: this.x, y: this.y, r0: 8, r1: 130, life: 0.5, max: 0.5, color: '#ff8fc8' });
      Sound.sfx('heal');
    }
  }
  introFinish() { this.y = this.homeY; this.posed = true; }
  origins() { return [this, ...this.decoys]; }
  heartBurst(game, o, n, speed, color) {
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU, hx = 16 * Math.sin(t) ** 3;
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      game.fireEnemyBullet(o.x, o.y - 6, Math.atan2(hy, hx), speed * (0.35 + Math.hypot(hx, hy) / 17 * 0.75), { color });
    }
  }
  place(n) {
    const pts = [];
    for (let i = 0; i < n; i++) pts.push({ x: ARENA.x0 + 60 + ((i + Math.random() * 0.6) / n) * (ARENA.w - 120), y: ARENA.y0 + 54 + rand(0, 40) });
    return shuffle(pts);
  }
  think(dt, game) {
    const p = game.player;
    this.stateT -= dt; this.shotT -= dt; this.fakeT -= dt;
    if (this.setPhase(this.ratio > 0.55 ? 1 : 2, game)) {
      this.spots = [];
      const pts = this.place(3);
      this.x = pts[0].x; this.y = pts[0].y;
      this.decoys = pts.slice(1).map((q) => ({ x: q.x, y: q.y, seed: Math.random() * 10 }));
    }
    if (this.state !== 'shuffle') {
      const one = this.phase === 1;
      this.seek((one ? ARENA.cx : this.x) + Math.sin(this.t * 0.6) * (one ? 120 : 10), (one ? this.homeY : this.y) + Math.sin(this.t * 1.3) * 6, 42, 1.4, dt);
    }
    // decoys are holograms: shots pass through with a "FAKE" glitch
    for (const d of this.decoys) {
      d.x += Math.sin(this.t * 0.6 + d.seed) * 10 * dt;
      for (const b of game.pBullets) if (!b.dead && dist2(b.x, b.y, d.x, d.y) < 300) {
        game.sparks(b.x, b.y, '#d1a8ff', 1);
        if (this.fakeT <= 0) { this.fakeT = 0.6; game.texts.push({ x: d.x, y: d.y - 46, text: 'FAKE', life: 0.6, max: 0.6, color: '#d1a8ff', big: true }); }
      }
    }
    // spotlights stalk the player, lock, then pop
    for (const s of this.spots) {
      s.t -= dt;
      if (s.t > 0.55) { s.x = lerp(s.x, p.x + s.ox, Math.min(1, dt * 3)); s.y = lerp(s.y, p.y + s.oy, Math.min(1, dt * 3)); }
      if (s.t <= 0 && !s.done) {
        s.done = true;
        if (dist2(s.x, s.y, p.x, p.y) < (s.r + p.r) ** 2) game.hurtPlayer('spot');
        for (let i = 0; i < 8; i++) game.fireEnemyBullet(s.x, s.y, (i / 8) * TAU + 0.3, 46, { color: '#ffe14d' });
        game.rings.push({ x: s.x, y: s.y, r0: 4, r1: s.r + 8, life: 0.25, max: 0.25, color: '#ffe14d' });
        Sound.sfx('explode');
      }
    }
    this.spots = this.spots.filter((s) => !s.done);
    const two = this.phase === 2;
    switch (this.state) {
      case 'idle': if (this.stateT <= 0) this.nextPattern(this.cycles[this.phase]); break;
      case 'hearts':
        if (this.shotT <= 0) {
          this.heartBurst(game, this, two ? 32 : 28, 58, '#ff8fc8');
          for (const d of this.decoys) this.heartBurst(game, d, 10, 48, '#d1a8ff');
          Sound.sfx('enemyShot');
          this.shotT = two ? 1 : 0.9;
          if (++this.count >= (two ? 3 : 2)) this.rest(0.9);
        }
        break;
      case 'spot':
        if (this.count === 0) {
          const n = two ? 4 : 3;
          for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rand(0, 1); this.spots.push({ x: p.x, y: p.y, ox: Math.cos(a) * 32 * (i ? 1 : 0), oy: Math.sin(a) * 32 * (i ? 1 : 0), t: 1.3 + i * 0.35, r: 24 }); }
          this.count = 1;
          Sound.sfx('lock');
        }
        if (!this.spots.length) this.rest(0.6);
        break;
      case 'fan':
        if (this.shotT <= 0) {
          for (const o of this.origins()) this.fan(game, o.x, o.y - 6, o === this ? 5 : 3, 0.7, 84, { color: o === this ? '#ff2a8a' : '#d1a8ff' });
          Sound.sfx('enemyShot');
          this.shotT = 0.38;
          if (++this.count >= 4) this.rest(0.8);
        }
        break;
      case 'dance': // light sticks: rings of hearts that pulse on the beat, move with the gaps
        if (this.shotT <= 0) {
          const n = 12, off = (this.count % 2) * (Math.PI / n);
          for (const o of two ? this.origins() : [this]) for (let i = 0; i < (o === this ? n : 7); i++) game.fireEnemyBullet(o.x, o.y - 6, off + (i / (o === this ? n : 7)) * TAU, 66, { kind: 'heart', r: 5, color: o === this ? '#ff8fc8' : '#d1a8ff' });
          game.waves.push({ x: this.x, y: this.y + 20, r: 12, v: 150, max: 360, color: '#ff8fc8' });
          Sound.sfx('charge');
          this.shotT = two ? 1.35 : 1.2;
          if (++this.count >= 4) this.rest(1.1);
        }
        break;
      case 'broadcast': // scrolling ad-banner walls with a gap you have to find
        if (this.shotT <= 0) {
          const gy = rand(ARENA.y0 + 44, ARENA.y1 - 44), left = this.count % 2 === 0;
          for (let y = ARENA.y0 + 6; y < ARENA.y1 - 2; y += 14) if (Math.abs(y - gy) >= 27) game.fireEnemyBullet(left ? ARENA.x0 + 2 : ARENA.x1 - 2, y, left ? 0 : Math.PI, 56, { color: '#ffe14d' });
          Sound.sfx('lock');
          this.shotT = 1.05;
          if (++this.count >= 3) this.rest(0.8);
        }
        break;
      case 'summon':
        if (this.minions(game) < 5) { game.queueSpawn('promoter'); game.queueSpawn('drone'); if (two) game.queueSpawn('drone'); }
        this.rest(1.1);
        break;
      case 'shuffle':
        if (this.count === 0) {
          game.derez(this.x, this.y, SPR.mira[0], 0.5);
          const pts = this.place(3);
          this.x = pts[0].x; this.y = pts[0].y; this.vx = this.vy = 0;
          this.decoys.forEach((d, i) => { d.x = pts[i + 1].x; d.y = pts[i + 1].y; });
          game.glitchT = Math.max(game.glitchT, 0.15);
          Sound.sfx('glitch');
          this.count = 1; this.stateT = 0.6;
        }
        if (this.stateT <= 0) this.rest(0.4);
        break;
    }
  }
  drawIdol(ctx, x, y, time, real) {
    const spr = SPR.mira[Math.floor(time * 3) % 2];
    if (real) drawShadow(ctx, x, y + 40, 19, 6, 0.5);
    const j = real ? 0 : (Math.random() < 0.2 ? randInt(-3, 3) : 0);
    ctx.globalAlpha = real ? 1 : 0.78;
    drawSprite(ctx, spr, x + j, y + Math.sin(time * 3) * 2, real && this.flash > 0);
    ctx.globalAlpha = 1;
    if (Math.floor(time * 3) % 2) drawHeart(ctx, x, y - 48, real ? '#ff2a8a' : '#d1a8ff', 2);
  }
  draw(ctx, time, game) {
    if (game && game.phase === 'bossIntro') {
      ctx.globalAlpha = 0.14; ctx.fillStyle = '#ffe9a8';
      for (const sx of [ARENA.x0 + 20, ARENA.x1 - 20]) { ctx.beginPath(); ctx.moveTo(sx, ARENA.y0 - 20); ctx.lineTo(this.x - 28, this.y + 42); ctx.lineTo(this.x + 28, this.y + 42); ctx.closePath(); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    for (const s of this.spots) {
      const lock = s.t <= 0.55;
      ctx.globalAlpha = lock ? 0.34 : 0.15; pxCircle(ctx, s.x, s.y, s.r, '#ffe9a8'); ctx.globalAlpha = 1;
      if (!lock || Math.floor(time * 20) % 2) { pxRing(ctx, s.x, s.y, s.r, lock ? '#ffffff' : '#ffe14d'); pxRing(ctx, s.x, s.y, s.r - 1, lock ? '#ffffff' : '#ffe14d'); }
    }
    for (const d of this.decoys) this.drawIdol(ctx, d.x, d.y, time + d.seed, false);
    this.drawIdol(ctx, this.x, this.y, time, true);
  }
  glowBeams(ctx) { for (const o of this.origins()) glow(ctx, o.x, o.y, '#ff8fc8', 44, 0.22); }
  lights(out) { for (const o of this.origins()) out.push({ x: o.x, y: o.y, r: 120, c: '#ffc8e8', a: 0.6 }); }
}

// ---------------------------------------------------------------------------
// SECTOR 4 - HOUND: courier L-0446, chromed by Nexus until nothing was left.
// A mirror of the player: she dashes, uses drones, and fires back with a copy
// of the weapon YOU are holding. Phase 3: LOAD 100% -> OVERLOAD, then CRASH
// (stunned, takes double damage).
// ---------------------------------------------------------------------------
class Hound extends Boss {
  constructor() {
    super(ARENA.x0 - 20, ARENA.y1 - 50, { hp: 248, r: 11, sh: 10, score: 16000, shards: 45, human: 'hound', colors: ['#ff6a4a', '#ff3344', '#5a6488', '#ffffff'] }, 'HOUND', 'hound');
    this.cycles = {
      1: ['volley', 'dash', 'mirror', 'drones', 'dash'],
      2: ['mirror', 'dash', 'drones', 'volley', 'dash', 'mirror'],
      3: ['overload', 'mirror', 'dash', 'volley', 'dash', 'drones'],
    };
    this.trail = []; this.ghosts = []; this.drones = [];
    this.dir = 0; this.lit = false; this.strafe = 1; this.ghostT = 0;
  }
  introUpdate(dt, game, t) {
    const k = easeOut(clamp(t / 2, 0, 1)), px = this.x, py = this.y;
    this.x = lerp(ARENA.x0 - 20, ARENA.cx, k); this.y = lerp(ARENA.y1 - 50, ARENA.y0 + 96, k);
    this.vx = (this.x - px) / dt; this.vy = (this.y - py) / dt;
    this.walkT += dt * 8;
    this.look = k < 0.98 ? Math.atan2(this.vy, this.vx) : Math.PI / 2;
    this.addGhost(dt);
    if (t > 2.2 && !this.lit) {
      this.lit = true; this.flash = 0.3;
      game.rings.push({ x: this.x, y: this.y, r0: 6, r1: 90, life: 0.4, max: 0.4, color: '#ff3344' });
      Sound.sfx('charge');
    }
    this.fade(dt);
  }
  introFinish() { this.x = ARENA.cx; this.y = ARENA.y0 + 96; this.vx = this.vy = 0; this.lit = true; }
  addGhost(dt) { if ((this.ghostT -= dt) <= 0) { this.ghostT = 0.05; const f = facing(this.look); this.ghosts.push({ x: this.x, y: this.y, life: 0.3, d: f.dir, fl: f.flip, fr: Math.floor(this.walkT) % 4 }); } }
  fade(dt) { for (const g of this.ghosts) g.life -= dt; this.ghosts = this.ghosts.filter((g) => g.life > 0); }
  hurt(d, game, quiet) {
    if (this.state === 'crash') { d *= 2; if (Math.random() < 0.3) game.texts.push({ x: this.x + rand(-10, 10), y: this.y - 32, text: 'x2', life: 0.4, max: 0.4, color: '#ffe14d', big: true }); }
    super.hurt(d, game, quiet);
  }
  // one shot of the weapon the player is holding right now
  mirrorShot(game) {
    const p = game.player, id = p.weapon;
    if (id === 'scatter') { this.fan(game, this.x, this.y, 9, 1, 120, { color: '#ff8a1f', life: 0.85 }); Sound.sfx('scatter'); return 0.75; }
    if (id === 'rail') {
      const a = angleTo(this.x, this.y, p.x, p.y);
      for (let i = 0; i < 9; i++) game.fireEnemyBullet(this.x + Math.cos(a) * i * 14, this.y + Math.sin(a) * i * 14, a, 260, { kind: 'fast', r: 3, color: '#ff3344' });
      Sound.sfx('rail'); return 0.8;
    }
    if (id === 'smart') { for (const o of [-0.7, 0, 0.7]) game.fireEnemyBullet(this.x, this.y, angleTo(this.x, this.y, p.x, p.y) + o, 66, { kind: 'missile', r: 4, homing: true, turn: 1.7, speed: 66 * K, life: 3.6, shootable: true }); Sound.sfx('smart'); return 1; }
    const n = clamp(game.stats.shots + 1, 3, 5);
    this.fan(game, this.x, this.y, n, 0.15 * n, 106, { kind: 'fast', r: 3, color: '#ff6a4a' });
    Sound.sfx('laser');
    return Math.max(0.36, game.stats.fireInterval * 3);
  }
  think(dt, game) {
    const p = game.player;
    this.stateT -= dt; this.shotT -= dt;
    if (this.setPhase(this.ratio > 0.66 ? 1 : this.ratio > 0.3 ? 2 : 3, game)) this.stateT = 1.2;
    const over = this.state === 'overload';
    for (const d of this.drones) { // drones orbit her and snipe
      d.a += dt * 2.4;
      d.x = this.x + Math.cos(d.a) * 28; d.y = this.y - 8 + Math.sin(d.a) * 24;
      if ((d.cd -= dt) <= 0) { d.cd = 1.8; game.fireEnemyBullet(d.x, d.y, angleTo(d.x, d.y, p.x, p.y), 74, { color: '#ff6a4a' }); }
    }
    if ((this.droneT = (this.droneT || 0) - dt) <= 0) this.drones = [];
    if (!['windup', 'dash', 'crash'].includes(this.state)) {
      const a = angleTo(p.x, p.y, this.x, this.y) + this.strafe * 0.7;
      this.seek(p.x + Math.cos(a) * 140, p.y + Math.sin(a) * 130, over ? 110 : 72, 2, dt);
      this.look = angleTo(this.x, this.y, p.x, p.y);
      if (Math.random() < dt * 0.4) this.strafe *= -1;
    }
    if (over || this.state === 'dash') this.addGhost(dt);
    this.fade(dt);
    for (const n of this.trail) if ((n.t -= dt) <= 0 && !n.done) { // dash trail nodes detonate sideways
      n.done = true;
      for (const s of [1, -1]) game.fireEnemyBullet(n.x, n.y, n.a + (Math.PI / 2) * s, 52, { color: '#ff3344' });
    }
    this.trail = this.trail.filter((n) => !n.done);
    switch (this.state) {
      case 'idle':
        if (this.stateT <= 0) {
          this.nextPattern(this.cycles[this.phase]);
          if (this.state === 'dash') { this.state = 'windup'; this.stateT = 0.55; Sound.sfx('charge'); }
          if (this.state === 'mirror') { this.shotT = 0.6; this.flash = 0.12; game.texts.push({ x: this.x, y: this.y - 34, text: 'COPY', life: 0.7, max: 0.7, color: '#ff6a4a', big: true }); Sound.sfx('swap'); }
          if (this.state === 'overload') {
            this.stateT = 4.5;
            game.flash('#ff2a8a', 0.3);
            game.texts.push({ x: this.x, y: this.y - 34, text: 'LOAD 100%', life: 1.2, max: 1.2, color: '#ff2a8a', big: true });
            Sound.sfx('overload');
          }
        }
        break;
      case 'volley':
        if (this.shotT <= 0) { this.fan(game, this.x, this.y, 5, 0.6, 100, { color: '#ff6a4a' }); Sound.sfx('enemyShot'); this.shotT = 0.42; if (++this.count >= 4) this.rest(0.9); }
        break;
      case 'mirror':
        if (this.shotT <= 0) { this.shotT = this.mirrorShot(game); if (++this.count >= (this.shotT > 0.5 ? 3 : 4)) this.rest(1); }
        break;
      case 'windup':
        this.vx *= 0.8; this.vy *= 0.8;
        if (this.stateT > 0.12) this.dir = this.look = angleTo(this.x, this.y, p.x, p.y);
        if (this.stateT <= 0) { this.state = 'dash'; this.stateT = 0.4; this.lastNode = { x: this.x, y: this.y }; Sound.sfx('dash'); }
        break;
      case 'dash':
        this.vx = Math.cos(this.dir) * 490; this.vy = Math.sin(this.dir) * 490;
        if (dist2(this.x, this.y, this.lastNode.x, this.lastNode.y) > 480) { this.lastNode = { x: this.x, y: this.y }; this.trail.push({ x: this.x, y: this.y, a: this.dir, t: 0.4 }); }
        if (this.atWall(dt) || this.stateT <= 0) {
          this.vx = this.vy = 0; this.count++;
          if (this.count < (this.phase === 3 ? 3 : 2)) { this.state = 'windup'; this.stateT = 0.45; } else this.rest(0.9);
        }
        break;
      case 'drones':
        this.drones = [0, 1, 2].slice(0, this.phase >= 2 ? 3 : 2).map((i) => ({ a: i * 2.1, x: this.x, y: this.y, cd: 0.5 + i * 0.3 }));
        this.droneT = 6;
        Sound.sfx('install');
        this.rest(0.5);
        break;
      case 'overload':
        if (this.shotT <= 0) {
          for (let k = 0; k < 3; k++) game.fireEnemyBullet(this.x, this.y, this.t * 4 + (k / 3) * TAU, 58, { color: '#ff2a8a' });
          this.shotT = 0.13;
          if (Math.random() < 0.15) game.glitchT = Math.max(game.glitchT, 0.05);
        }
        if (this.stateT <= 0) {
          this.state = 'crash'; this.stateT = 2.8; this.vx = this.vy = 0;
          game.texts.push({ x: this.x, y: this.y - 34, text: 'CRASH', life: 1.4, max: 1.4, color: '#ffffff', big: true });
          Sound.sfx('glitch'); game.addShake(3);
        }
        break;
      case 'crash':
        this.vx *= 0.8; this.vy *= 0.8;
        if (Math.random() < 0.4) game.sparks(this.x + rand(-9, 9), this.y + rand(-16, 6), '#ffe14d', 1);
        if (this.stateT <= 0) this.rest(0.5);
        break;
    }
  }
  draw(ctx, time) {
    const set = humanSet('hound'), over = this.state === 'overload', crash = this.state === 'crash';
    for (const n of this.trail) if (Math.floor(time * 20) % 2) pxRect(ctx, n.x - 2, n.y - 2, 5, 5, '#ff3344');
    for (const g of this.ghosts) { ctx.globalAlpha = (g.life / 0.3) * 0.45; const s = set[g.d][g.fr], v = g.fl ? s.flipped : s; ctx.drawImage(v.tintM, Math.round(g.x - v.w / 2), Math.round(g.y - 7 - v.h / 2)); }
    ctx.globalAlpha = 1;
    this.shadow(ctx);
    if (this.state === 'windup') this.drawPath(ctx, time, '#ff3344');
    const spr = this.frame(time), s = this._flip ? spr.flipped : spr, x = this.x + (over || crash ? rand(-1.5, 1.5) : 0), y = this.y - 7 + (crash ? 4 : 0);
    const ox = Math.round(x - s.w / 2), oy = Math.round(y - s.h / 2);
    const gun = SPR[WEAPONS[(Game.player && Game.player.weapon) || 'pulse'].icon].rot(this.look), back = facing(this.look).dir === 2;
    const gx = this.x + Math.cos(this.look) * 9, gy = this.y - 1 + Math.sin(this.look) * 7;
    if (back && !crash) drawSprite(ctx, gun, gx, gy);
    if (over) { const j = Math.floor(time * 14) % 3 - 1; ctx.drawImage(s.tintM, ox - 3 + j, oy); ctx.drawImage(s.tintC, ox + 3 - j, oy); }
    ctx.globalAlpha = crash && Math.floor(time * 10) % 2 ? 0.6 : 1;
    ctx.drawImage(this.flash > 0 ? s.flash : s.img, ox, oy);
    ctx.globalAlpha = 1;
    if (!back && !crash) drawSprite(ctx, gun, gx, gy);
    for (const d of this.drones) drawSprite(ctx, SPR.drone[Math.floor(time * 12) % SPR.drone.length], d.x, d.y);
  }
  glowBeams(ctx) { if (this.lit) glow(ctx, this.x, this.y - 14, this.state === 'overload' ? '#ff2a8a' : '#ff3344', 32, this.state === 'crash' ? 0.12 : 0.3); }
  lights(out) { out.push({ x: this.x, y: this.y, r: 100, c: '#ff9a88', a: 0.6 }); }
}

// ---------------------------------------------------------------------------
// SECTOR 5 - HAVOC GUNSHIP: 3 phases. Gatling, fans, homing missiles, carpet
// bombing, reinforcements, bullet-hell spiral. Flies in behind a searchlight.
// ---------------------------------------------------------------------------
class Gunship extends Boss {
  constructor() {
    super(ARENA.x1 + 90, ARENA.y0 + 20, { hp: 430, r: 30, hover: 0, score: 18000, shards: 50, sprite: 'gunship', colors: ['#5a6488', '#ff2a8a', '#29f0ff', '#ff8a1f'] }, 'HAVOC GUNSHIP', 'gunship');
    this.cycles = {
      1: ['gatling', 'fan', 'bombs', 'missiles', 'gatling', 'fan'],
      2: ['gatling', 'missiles', 'bombs', 'fan', 'spiral', 'drop', 'missiles'],
      3: ['spiral', 'missiles', 'bombs', 'gatling', 'fan', 'spiral', 'drop'],
    };
    this.rotor = 0; this.side = 1; this.spin = 0; this.light = 0;
  }
  introUpdate(dt, game, t) {
    this.rotor += dt * 25;
    const k = easeOut(t / 2.2);
    this.x = lerp(ARENA.x1 + 90, ARENA.cx, k); this.y = lerp(ARENA.y0 + 20, ARENA.y0 + 58, k);
    this.light = Math.sin(t * 2.2) * 0.9;
    this.wash(game);
  }
  introFinish() { this.x = ARENA.cx; this.y = ARENA.y0 + 58; this.light = 0; }
  wash(game) { if (Math.random() < 0.6) game.particles.push({ x: this.x + rand(-50, 50), y: this.y + rand(50, 90), vx: rand(-80, 80), vy: rand(10, 60), life: 0.4, max: 0.4, color: '#5a4a4a', size: 3 }); }
  think(dt, game) {
    const p = game.player;
    this.stateT -= dt; this.shotT -= dt;
    this.rotor += dt * 25;
    this.wash(game);
    this.setPhase(this.ratio > 0.66 ? 1 : this.ratio > 0.33 ? 2 : 3, game);
    const ph = this.phase, fast = ph === 3;
    if (this.state === 'bombs') {
      // strafing run from one side to the other, dropping bombs underneath
      this.vx = this.runDir * 250; this.vy = (ARENA.y0 + 52 - this.y) * 2;
      if (this.shotT <= 0) {
        this.shotT = 0.13;
        for (const yy of [0.32, 0.6, 0.88]) if (Math.random() < 0.72) game.zones.push({ x: this.x + rand(-16, 16), y: ARENA.y0 + ARENA.h * yy + rand(-14, 14), r: 25, t: 0.85, max: 0.85, color: '#ff8a1f', boom: true });
        // from phase 2 the run also drags a curtain of fire behind it
        if (ph >= 2 && (fast || this.count % 2)) game.fireEnemyBullet(this.x, this.y + 24, Math.PI / 2, 58, { color: '#ff2a8a' });
        if (this.count++ % 3 === 0) Sound.sfx('lock');
      }
      if ((this.runDir > 0 && this.x > ARENA.x1 - 50) || (this.runDir < 0 && this.x < ARENA.x0 + 50)) this.rest(0.9);
      return;
    }
    if (this.state !== 'spiral') this.seek(ARENA.cx + Math.sin(this.t * 0.5) * 165, ARENA.y0 + 54 + Math.sin(this.t * 1.1) * 14 + (fast ? 16 : 0), fast ? 82 : 58, 1.2, dt); else { this.vx *= 0.9; this.vy *= 0.9; }
    switch (this.state) {
      case 'idle':
        if (this.stateT <= 0) {
          this.nextPattern(this.cycles[ph]);
          if (this.state === 'gatling') this.stateT = 2.4;
          if (this.state === 'spiral') this.stateT = fast ? 3.8 : 2.6;
          if (this.state === 'bombs') { this.runDir = this.x < ARENA.cx ? 1 : -1; Sound.sfx('alarm'); }
        }
        break;
      case 'gatling':
        if (this.shotT <= 0) {
          this.side *= -1;
          const gx = this.x + this.side * 34, gy = this.y + 16;
          // one barrel aims at the courier, the other ahead of them: circling is not enough, turn back or dash
          const v = [102, 108, 116][ph - 1], lead = this.side > 0 && p.moving ? 0.8 * dist(gx, gy, p.x, p.y) / (v * game.stage.bulletMul * diff().bullet) * game.stats.speed : 0;
          game.fireEnemyBullet(gx, gy, angleTo(gx, gy, clamp(p.x + p.lastMove.x * lead, ARENA.x0, ARENA.x1), clamp(p.y + p.lastMove.y * lead, ARENA.y0, ARENA.y1)) + rand(-0.12, 0.12), v, { color: this.side > 0 ? '#ffd23f' : '#ff8a1f' });
          this.muz = this.side;
          if (this.count++ % 2 === 0) Sound.sfx('enemyShot');
          this.shotT = [0.085, 0.078, 0.07][ph - 1];
        }
        if (this.stateT <= 0) { this.muz = 0; this.rest(0.5); }
        break;
      case 'fan':
        if (this.shotT <= 0) { this.fan(game, this.x, this.y + 30, (fast ? 11 : 9) - this.count % 2, 1.3, 76); Sound.sfx('enemyShot'); this.shotT = 0.46; if (++this.count >= (fast ? 4 : 3)) this.rest(0.7); }
        break;
      case 'missiles':
        if (this.shotT <= 0) {
          this.side *= -1;
          game.fireEnemyBullet(this.x + this.side * 44, this.y + 4, Math.PI / 2 + this.side * 0.9, 66, { kind: 'missile', r: 4, homing: true, turn: 1.7, speed: 66 * K, life: 4.5, shootable: true });
          Sound.sfx('smart');
          this.shotT = 0.24;
          if (++this.count >= [3, 4, 6][ph - 1]) this.rest(0.9);
        }
        break;
      case 'drop':
        if (this.minions(game) < 5) { game.queueSpawn('trooper'); game.queueSpawn('trooper'); if (fast) { game.queueSpawn('sniper'); game.queueSpawn('drone'); } }
        this.rest(1);
        break;
      case 'spiral':
        if (this.shotT <= 0) {
          for (let k = 0; k < 2; k++) game.fireEnemyBullet(this.x, this.y, this.spin + k * Math.PI, 62, { color: '#ff2a8a' });
          for (let k = 0; k < 2; k++) game.fireEnemyBullet(this.x, this.y, -this.spin * 0.7 + k * Math.PI + Math.PI / 2, 52, { color: '#9a4dff' });
          this.spin += 0.3;
          this.shotT = 0.08;
          if (this.count++ % 3 === 0) Sound.sfx('enemyShot');
        }
        if (this.stateT <= 0) this.rest(0.9);
        break;
    }
  }
  draw(ctx, time, game) {
    drawShadow(ctx, this.x, this.y + 74, 46, 13, 0.4);
    if (game && game.phase === 'bossIntro') {
      const a = Math.PI / 2 + this.light;
      ctx.globalAlpha = 0.15; ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.moveTo(this.x, this.y + 20);
      ctx.lineTo(this.x + Math.cos(a - 0.22) * 430, this.y + Math.sin(a - 0.22) * 430);
      ctx.lineTo(this.x + Math.cos(a + 0.22) * 430, this.y + Math.sin(a + 0.22) * 430);
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    }
    const tilt = clamp(this.vx / 60, -3, 3), hy = this.y + Math.sin(time * 3) * 2;
    drawSprite(ctx, SPR.gunship[Math.floor(time * 20) % 2], this.x, hy, this.flash > 0);
    // twin rotors
    ctx.globalAlpha = 0.7;
    for (const s of [-1, 1]) { const cx = this.x + s * 50, cy = hy - 14 + tilt * s; for (let k = 0; k < 2; k++) { const a = this.rotor + k * (Math.PI / 2); pxLine(ctx, cx - Math.cos(a) * 26, cy - Math.sin(a) * 7, cx + Math.cos(a) * 26, cy + Math.sin(a) * 7, '#c8d0e8', 2); } }
    ctx.globalAlpha = 1;
    if (this.muz && this.state === 'gatling') { pxCircle(ctx, this.x + this.muz * 34, hy + 20, 6, '#ff8a1f'); pxCircle(ctx, this.x + this.muz * 34, hy + 20, 3, '#ffffff'); }
    if (this.phase >= 2 && Math.random() < 0.4 * (this.phase - 1) && game) game.particles.push({ x: this.x + rand(-30, 30), y: hy + rand(-14, 10), vx: rand(-10, 10), vy: -50, life: 0.7, max: 0.7, color: pick(['#ff8a1f', '#3a3440', '#5a5460']), size: 4 });
  }
  glowBeams(ctx) { for (const s of [-1, 1]) glow(ctx, this.x + s * 34, this.y + 16, '#ff8a1f', 22, 0.2); glow(ctx, this.x, this.y + 26, '#ff2a8a', 30, 0.3); }
}

// ---------------------------------------------------------------------------
// SECTOR 6 - ARGENT: the CEO's digital ghost inside the Mindlink core.
// Lattice walls, teleport bursts, spirals, cross beams, board votes and
// SYSTEM REWRITE. Materialises scanline by scanline.
// ---------------------------------------------------------------------------
class Argent extends Boss {
  constructor() {
    super(ARENA.cx, ARENA.y0 + 72, { hp: 445, r: 24, sh: 26, score: 25000, shards: 0, sprite: 'argent', colors: ['#e8e8ff', '#9aa6c8', '#ff3344', '#29f0ff'] }, 'ARGENT', 'argent');
    this.cycles = {
      1: ['lattice', 'spiral', 'teleport', 'vote', 'lattice', 'summon'],
      2: ['beams', 'lattice', 'teleport', 'vote', 'spiral', 'summon'],
      3: ['rewrite', 'beams', 'teleport', 'spiral', 'vote', 'lattice'],
    };
    this.reveal = 0; this.spin = 0; this.spinDir = 1; this.blink = 0;
    this.glyphs = Array.from({ length: 12 }, (_, i) => '0123456789ABCDEF'[(i * 7) % 16]);
  }
  introUpdate(dt, game, t) {
    this.reveal = clamp(t / 2.4, 0, 1);
    if (Math.random() < 0.15) game.glitchT = Math.max(game.glitchT, 0.08);
    if (this.reveal >= 1 && !this.revealed) {
      this.revealed = true; this.flash = 0.3;
      game.rings.push({ x: this.x, y: this.y, r0: 8, r1: 160, life: 0.5, max: 0.5, color: '#e8e8ff' });
      game.addShake(4); Sound.sfx('glitch');
    }
  }
  introFinish() { this.reveal = 1; this.flash = 0; }
  lattice(game, k) {
    const gap = this.phase === 3 ? 33 : 38, step = 16;
    if (k % 2 === 0) {
      const gx = rand(ARENA.x0 + 50, ARENA.x1 - 50);
      for (let x = ARENA.x0 + 6; x < ARENA.x1 - 2; x += step) if (Math.abs(x - gx) >= gap) game.fireEnemyBullet(x, ARENA.y0 + 2, Math.PI / 2, 54, { color: '#e8e8ff' });
    } else {
      const gy = rand(ARENA.y0 + 46, ARENA.y1 - 46), left = Math.random() < 0.5;
      for (let y = ARENA.y0 + 6; y < ARENA.y1 - 2; y += step) if (Math.abs(y - gy) >= gap) game.fireEnemyBullet(left ? ARENA.x0 + 2 : ARENA.x1 - 2, y, left ? 0 : Math.PI, 60, { color: '#e8e8ff' });
    }
    Sound.sfx('lock');
  }
  think(dt, game) {
    const p = game.player;
    this.stateT -= dt; this.shotT -= dt; this.blink -= dt;
    this.setPhase(this.ratio > 0.66 ? 1 : this.ratio > 0.3 ? 2 : 3, game);
    const ph = this.phase;
    if (!['beamCharge', 'beamFire', 'spiral', 'rewrite'].includes(this.state)) this.seek(ARENA.cx + Math.sin(this.t * 0.4) * 130, ARENA.y0 + 72 + Math.sin(this.t * 0.9) * 16, 42, 1.2, dt); else { this.vx *= 0.9; this.vy *= 0.9; }
    switch (this.state) {
      case 'idle':
        if (this.stateT <= 0) {
          this.nextPattern(this.cycles[ph]);
          if (this.state === 'spiral') { this.stateT = ph === 3 ? 3.4 : 4; this.spinDir *= -1; }
          if (this.state === 'beams') this.startBeams(game, ph === 3 ? 4 : 3);
          if (this.state === 'rewrite') { this.stateT = 5.5; game.flash('#ffffff', 0.3); Sound.sfx('overload'); }
        }
        break;
      case 'lattice':
        if (this.shotT <= 0) { this.lattice(game, this.count); this.shotT = ph === 3 ? 0.95 : 1.15; if (++this.count >= (ph === 1 ? 4 : 5)) this.rest(1); }
        break;
      case 'vote': // the board votes: three of the four quarters are "restructured"
        if (this.shotT <= 0) {
          const safe = randInt(0, 3), hw = ARENA.w / 2, hh = ARENA.h / 2;
          for (let i = 0; i < 4; i++) if (i !== safe) game.zones.push({ x: ARENA.x0 + (i % 2) * hw, y: ARENA.y0 + (i > 1 ? hh : 0), w: hw, h: hh, t: ph === 3 ? 1.3 : 1.6, max: ph === 3 ? 1.3 : 1.6, color: '#ff3344', label: 'DENIED' });
          Sound.sfx('alarm');
          this.shotT = ph === 3 ? 1.7 : 2.1;
          if (++this.count >= (ph === 1 ? 2 : 3)) this.rest(1.7);
        } else if (ph >= 2 && (this.voteT = (this.voteT || 0) - dt) <= 0) { this.voteT = 0.8; this.fan(game, this.x, this.y, 5, 0.9, 74, { color: '#e8e8ff' }); Sound.sfx('enemyShot'); } // objections are answered with gunfire
        break;
      case 'spiral':
        if (this.shotT <= 0) {
          const arms = ph === 1 ? 4 : 5;
          for (let k = 0; k < arms; k++) game.fireEnemyBullet(this.x, this.y, this.spin + (k / arms) * TAU, 58, { color: k % 2 ? '#ff3344' : '#e8e8ff' });
          this.spin += 0.19 * this.spinDir;
          this.shotT = 0.1;
          if (this.count++ % 3 === 0) Sound.sfx('enemyShot');
        }
        if (this.stateT <= 0) this.rest(1.1);
        break;
      case 'teleport':
        if (this.shotT <= 0) {
          let x = ARENA.cx, y = ARENA.cy;
          for (let i = 0; i < 20; i++) { x = rand(ARENA.x0 + 50, ARENA.x1 - 50); y = rand(ARENA.y0 + 50, ARENA.y1 - 90); if (dist(x, y, p.x, p.y) > 125) break; }
          game.derez(this.x, this.y, SPR.argent[0], 0.6);
          this.x = x; this.y = y; this.blink = 0.25;
          this.ring(game, 18 + ph * 2, 55, rand(0, TAU), { color: '#ff3344' });
          this.fan(game, this.x, this.y, 3, 0.4, 90, { color: '#e8e8ff' });
          Sound.sfx('glitch');
          game.glitchT = Math.max(game.glitchT, 0.1);
          this.shotT = 0.85;
          if (++this.count >= (ph === 1 ? 3 : 4)) this.rest(0.8);
        }
        break;
      case 'summon':
        if (this.minions(game) < 5) { game.queueSpawn('sentinel'); game.queueSpawn('wraith'); if (ph >= 2) game.queueSpawn('sentinel'); }
        this.rest(1.2);
        break;
      case 'beamCharge':
        if (this.stateT <= 0) { this.state = 'beamFire'; this.stateT = 3.4; this.beamOn = true; Sound.sfx('beam'); game.addShake(3); }
        break;
      case 'beamFire':
        this.updateBeams(dt, game, (ph === 3 ? 0.86 : 0.68) * this.spinDir);
        if (this.stateT <= 0) { this.beamOn = false; this.beams = []; this.rest(1); }
        break;
      case 'rewrite': // SYSTEM REWRITE: lattice walls + a slow double spiral at once
        game.rewriteT = 0.2;
        if (this.shotT <= 0) { this.lattice(game, this.count++); this.shotT = 1.4; }
        if ((this.spinT = (this.spinT || 0) - dt) <= 0) {
          this.spinT = 0.15;
          for (let k = 0; k < 2; k++) game.fireEnemyBullet(this.x, this.y, this.spin + k * Math.PI, 50, { color: '#ff3344' });
          this.spin += 0.23;
        }
        if (this.stateT <= 0) this.rest(1.2);
        break;
    }
  }
  draw(ctx, time) {
    this.drawBeams(ctx, time);
    const spr = SPR.argent[Math.floor(time * 4) % SPR.argent.length], y = this.y + Math.sin(time * 1.6) * 3;
    const ox = Math.round(this.x - spr.w / 2), oy = Math.round(y - spr.h / 2);
    drawShadow(ctx, this.x, this.y + 58, 34, 9, 0.45);
    for (let i = 0; i < this.glyphs.length; i++) { const a = time * 0.8 + (i / this.glyphs.length) * TAU; drawText(ctx, this.glyphs[(i + Math.floor(time * 3)) % this.glyphs.length], this.x + Math.cos(a) * 58 - 3, y + Math.sin(a) * 50 - 5, i % 2 ? '#ff3344' : '#8a96b8', 2); }
    if (this.reveal < 1) {
      const rows = Math.floor(spr.h * this.reveal);
      if (rows > 0) ctx.drawImage(spr.img, 0, 0, spr.w, rows, ox, oy, spr.w, rows);
      pxRect(ctx, ox - 10, oy + rows, spr.w + 20, 2, '#ffffff');
      return;
    }
    const base = this.blink > 0 ? 0.4 : 1, j = Math.floor(time * 12) % 3 - 1;
    ctx.globalAlpha = base * 0.5;
    ctx.drawImage(spr.tintM, ox - 3 + j, oy); ctx.drawImage(spr.tintC, ox + 3 - j, oy);
    ctx.globalAlpha = base;
    drawSprite(ctx, spr, this.x, y, this.flash > 0);
    ctx.globalAlpha = 1;
    if (Math.random() < 0.12) { const sy = randInt(0, spr.h - 6); ctx.drawImage(spr.img, 0, sy, spr.w, 5, ox + randInt(-8, 8), oy + sy, spr.w, 5); }
  }
  glowBeams(ctx) { super.glowBeams(ctx); if (this.reveal >= 1) glow(ctx, this.x, this.y - 10, this.phase === 3 ? '#ff3344' : '#c8d0ff', 60, 0.25); }
}

const BOSS_TYPES = { guard: GuardMech, core: ServerCore, mira: Mira, hound: Hound, gunship: Gunship, argent: Argent };
