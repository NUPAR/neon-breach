'use strict';
// ---------------------------------------------------------------------------
// Bosses. Each has a cinematic entrance (introUpdate, driven by the game's
// 'bossIntro' phase) and a state machine cycling through attack patterns.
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
    this.stateT = 0;
    this.shotT = 0;
    this.count = 0;
    this.ci = 0;
    this.beams = [];
    this.beamOn = false;
  }
  get ratio() { return Math.max(0, this.hp / this.maxHp); }
  update(dt, game) {
    if (game.phase === 'bossIntro') {
      this.t += dt;
      this.flash -= dt;
      this.introUpdate(dt, game, game.introT);
      return;
    }
    super.update(dt, game);
  }
  introUpdate() {}
  introFinish() {}
  beginFight() {
    this.introFinish();
    this.invuln = false;
    this.rest(0.7);
  }
  takeHit(b, game) {
    if (this.invuln) { Sound.sfx('block'); return 'blocked'; }
    return super.takeHit(b, game);
  }
  hurt(d, game) {
    if (this.invuln) return;
    super.hurt(d, game);
    while (!this.dead && this.marks.length && this.ratio < this.marks[0]) {
      this.marks.shift();
      game.bossMark(this);
    }
  }
  keepInArena() { if (this.state !== 'intro') super.keepInArena(); }
  rest(t) { this.state = 'idle'; this.stateT = t; }
  nextPattern(cycle) {
    this.state = cycle[this.ci++ % cycle.length];
    this.count = 0;
    this.shotT = 0.25;
    this.stateT = 0;
  }
  ring(game, n, speed, offset = 0, opts) {
    for (let i = 0; i < n; i++) game.fireEnemyBullet(this.x, this.y, offset + (i / n) * TAU, speed, opts);
  }
  fan(game, x, y, n, spreadAng, speed, opts) {
    const base = angleTo(x, y, game.player.x, game.player.y);
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1) - 0.5;
      game.fireEnemyBullet(x, y, base + t * spreadAng, speed, opts);
    }
  }
  // rotating laser beams shared by CORE.AI and ARGENT
  startBeams(game, n) {
    const base = angleTo(this.x, this.y, game.player.x, game.player.y) + Math.PI / n;
    this.beams = Array.from({ length: n }, (_, i) => base + (i / n) * TAU);
    this.beamOn = false;
    this.state = 'beamCharge';
    this.stateT = 1.1;
    Sound.sfx('charge');
  }
  updateBeams(dt, game, speed) {
    const p = game.player;
    this.beams = this.beams.map((a) => a + speed * dt);
    for (const a of this.beams) {
      const L = rayLength(this.x, this.y, a);
      const ex = this.x + Math.cos(a) * L, ey = this.y + Math.sin(a) * L;
      if (segDist(p.x, p.y, this.x, this.y, ex, ey) < 3 + p.r) game.hurtPlayer();
      if (Math.random() < 0.5) {
        game.particles.push({ x: ex, y: ey, vx: rand(-60, 60), vy: rand(-60, 60), life: 0.25, max: 0.25, color: '#ff8fc8', size: 2 });
      }
    }
    if (this.count++ % 20 === 0) Sound.sfx('beam');
  }
  drawBeams(ctx, time) {
    for (const a of this.beams) {
      const L = rayLength(this.x, this.y, a);
      const ex = this.x + Math.cos(a) * L, ey = this.y + Math.sin(a) * L;
      if (this.beamOn) {
        pxLine(ctx, this.x, this.y, ex, ey, '#ff2a8a', 5);
        pxLine(ctx, this.x, this.y, ex, ey, Math.floor(time * 30) % 2 ? '#ffffff' : '#ff8fc8', 2);
      } else if (Math.floor(time * 16) % 2 === 0) {
        const c = Math.cos(a), s = Math.sin(a);
        for (let i = 16; i < L; i += 2) pxRect(ctx, this.x + c * i, this.y + s * i, 1, 1, '#ff2a8a');
      }
    }
  }
  glowBeams(ctx) {
    if (!this.beamOn) return;
    for (const a of this.beams) {
      const L = rayLength(this.x, this.y, a);
      for (let i = 10; i < L; i += 14) glow(ctx, this.x + Math.cos(a) * i, this.y + Math.sin(a) * i, '#ff2a8a', 12, 0.25);
    }
  }
  die(game) { game.bossDefeated(this); }
}

// ---------------------------------------------------------------------------
// SECTOR 1 — GUARD MK-1: radial bursts, aimed volleys, wall-slamming charge.
// Entrance: drops from the sky and slams into the street.
// ---------------------------------------------------------------------------
class GuardMech extends Boss {
  constructor() {
    super(ARENA.cx, ARENA.y0 - 40, { hp: 260, r: 10, score: 5000, shards: 30, sprite: 'guard', colors: ['#5a6488', '#ff3344', '#ffe14d', '#ff8a1f'] }, 'GUARD MK-1', 'guard');
    this.cycle = ['burst', 'aimed', 'charge', 'burst', 'charge', 'aimed'];
    this.dir = 0;
    this.homeY = ARENA.y0 + 42;
    this.landed = false;
    this.eyeOn = false;
  }
  get enraged() { return this.ratio < 0.5; }
  introUpdate(dt, game, t) {
    const k = clamp(t / 1.2, 0, 1);
    this.y = lerp(ARENA.y0 - 40, this.homeY, k * k);
    if (k >= 1 && !this.landed) { this.landed = true; game.impact(this.x, this.y + 6); }
    if (t > 2 && !this.eyeOn) { this.eyeOn = true; this.flash = 0.25; Sound.sfx('charge'); }
  }
  introFinish() { this.y = this.homeY; this.landed = this.eyeOn = true; }
  think(dt, game) {
    const p = game.player, e = this.enraged;
    this.stateT -= dt;
    this.shotT -= dt;
    switch (this.state) {
      case 'idle':
        this.seek(p.x, this.homeY + Math.sin(this.t) * 12, 35, 1.5, dt);
        if (this.stateT <= 0) {
          this.nextPattern(this.cycle);
          if (this.state === 'charge') { this.state = 'windup'; this.stateT = e ? 0.6 : 0.8; Sound.sfx('charge'); }
        }
        break;
      case 'burst':
        this.vx *= 0.9; this.vy *= 0.9;
        if (this.shotT <= 0) {
          const n = e ? 22 : 16;
          this.ring(game, n, 60, this.count * (TAU / n) * 0.5);
          Sound.sfx('enemyShot');
          this.shotT = e ? 0.36 : 0.5;
          if (++this.count >= (e ? 4 : 3)) this.rest(e ? 0.7 : 1.1);
        }
        break;
      case 'aimed':
        this.vx *= 0.9; this.vy *= 0.9;
        if (this.shotT <= 0) {
          this.fan(game, this.x, this.y + 6, e ? 5 : 3, e ? 0.8 : 0.5, 90);
          Sound.sfx('enemyShot');
          this.shotT = 0.26;
          if (++this.count >= 6) this.rest(0.9);
        }
        break;
      case 'windup':
        this.vx *= 0.8; this.vy *= 0.8;
        this.dir = angleTo(this.x, this.y, p.x, p.y);
        if (this.stateT <= 0) { this.state = 'charge'; this.stateT = 1.4; }
        break;
      case 'charge': {
        this.vx = Math.cos(this.dir) * 240;
        this.vy = Math.sin(this.dir) * 240;
        const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
        const wall = nx <= ARENA.x0 + this.r || nx >= ARENA.x1 - this.r || ny <= ARENA.y0 + this.r || ny >= ARENA.y1 - this.r;
        if (Math.random() < 0.8) game.particles.push({ x: this.x + rand(-6, 6), y: this.y + rand(-6, 6), vx: 0, vy: 0, life: 0.3, max: 0.3, color: '#ff8a1f', size: 2 });
        if (wall || this.stateT <= 0) {
          this.vx = this.vy = 0;
          game.addShake(5);
          Sound.sfx('impact');
          this.ring(game, e ? 18 : 10, 62, rand(0, TAU));
          this.state = 'stun'; this.stateT = 0.9;
        }
        break;
      }
      case 'stun':
        this.vx *= 0.8; this.vy *= 0.8;
        if (this.stateT <= 0) this.rest(0.5);
        break;
    }
  }
  draw(ctx, time, game) {
    if (game && game.phase === 'bossIntro' && !this.landed) {
      const k = clamp((this.y - (ARENA.y0 - 40)) / (this.homeY - ARENA.y0 + 40), 0, 1);
      ctx.globalAlpha = 0.5;
      const rw = Math.round(4 + k * 10);
      for (let dy = -2; dy <= 2; dy++) pxRect(ctx, this.x - rw + Math.abs(dy) * 2, this.homeY + 8 + dy, (rw - Math.abs(dy) * 2) * 2, 1, '#000');
      ctx.globalAlpha = 1;
    }
    const wind = this.state === 'windup';
    if (wind) {
      const L = rayLength(this.x, this.y, this.dir);
      const c = Math.cos(this.dir), s = Math.sin(this.dir);
      for (let i = 14; i < L; i += 3) pxRect(ctx, this.x + c * i, this.y + s * i, 1, 1, '#ff3344');
    }
    const jx = wind || this.state === 'stun' ? rand(-1, 1) : 0;
    const blink = wind && Math.floor(time * 20) % 2 === 0;
    drawSprite(ctx, SPR.guard, this.x + jx, this.y, this.flash > 0 || blink);
    if (this.eyeOn && Math.floor(time * 8) % 2 === 0) pxRect(ctx, this.x - 1, this.y - 4, 2, 1, '#ffffff');
  }
}

// ---------------------------------------------------------------------------
// SECTOR 2 — CORE.AI: spirals, nova rings, rotating laser beams, summons.
// Entrance: data fragments converge and assemble the core.
// ---------------------------------------------------------------------------
class ServerCore extends Boss {
  constructor() {
    super(ARENA.cx, ARENA.cy - 16, { hp: 330, r: 12, score: 8000, shards: 40, colors: ['#39ff88', '#b0ffcf', '#5a6488', '#ffffff'] }, 'CORE.AI', 'core');
    this.cycle = ['spiral', 'summon', 'beam', 'nova', 'spiral', 'beam'];
    this.spin = 0;
    this.spinDir = 1;
    this.nodeSpin = 0;
    this.appear = 0;
    this.formed = false;
  }
  get enraged() { return this.ratio < 0.5; }
  introUpdate(dt, game, t) {
    this.nodeSpin += dt * 3;
    this.appear = clamp(t / 1.8, 0, 1);
    if (!this.formed) {
      for (let i = 0; i < 4; i++) {
        const a = rand(0, TAU), d = rand(90, 140);
        const x = this.x + Math.cos(a) * d, y = this.y + Math.sin(a) * d;
        const life = rand(0.4, 0.7);
        game.particles.push({ x, y, vx: (this.x - x) / life, vy: (this.y - y) / life, life, max: life, color: Math.random() < 0.5 ? '#39ff88' : '#29f0ff', size: 1, drag: 0 });
      }
    }
    if (this.appear >= 1 && !this.formed) {
      this.formed = true;
      this.flash = 0.3;
      game.rings.push({ x: this.x, y: this.y, r0: 4, r1: 70, life: 0.5, max: 0.5, color: '#39ff88' });
      game.addShake(4);
      Sound.sfx('beam');
    }
  }
  introFinish() { this.appear = 1; this.formed = true; }
  think(dt, game) {
    const e = this.enraged;
    this.stateT -= dt;
    this.shotT -= dt;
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
          for (let k = 0; k < arms; k++) game.fireEnemyBullet(this.x, this.y, this.spin + (k / arms) * TAU, 56, { color: '#39ff88' });
          this.spin += 0.22 * this.spinDir;
          this.shotT = 0.1;
          if (this.count++ % 3 === 0) Sound.sfx('enemyShot');
        }
        if (this.stateT <= 0) this.rest(0.9);
        break;
      case 'nova':
        if (this.shotT <= 0) {
          this.ring(game, 24, 52, this.count % 2 ? Math.PI / 24 : 0, { kind: 'big', r: 3, color: '#39ff88' });
          Sound.sfx('enemyShot');
          this.shotT = 0.6;
          if (++this.count >= (e ? 4 : 3)) this.rest(0.9);
        }
        break;
      case 'summon': {
        const minions = game.enemies.filter((en) => !en.isBoss).length;
        if (minions < 6) for (let i = 0; i < (e ? 5 : 3); i++) game.queueSpawn(i % 2 ? 'drone' : 'virus');
        this.rest(1.3);
        break;
      }
      case 'beamCharge':
        if (this.stateT <= 0) { this.state = 'beamFire'; this.stateT = 3.4; this.beamOn = true; Sound.sfx('beam'); game.addShake(2); }
        break;
      case 'beamFire':
        this.updateBeams(dt, game, (e ? 1.05 : 0.8) * this.spinDir);
        if (this.stateT <= 0) { this.beamOn = false; this.beams = []; this.rest(1.1); }
        break;
    }
  }
  draw(ctx, time, game) {
    this.drawBeams(ctx, time);
    if (!this.formed) {
      const r = Math.round(this.appear * 15);
      if (Math.floor(time * 20) % 2) pxRing(ctx, this.x, this.y, 15, '#39ff88');
      pxCircle(ctx, this.x, this.y, r, '#2a2f4a');
      return;
    }
    const f = this.flash > 0;
    const W_ = (c) => (f ? '#ffffff' : c);
    const coreCol = this.enraged ? '#ff3344' : '#39ff88';
    const coreLight = this.enraged ? '#ff8fc8' : '#b0ffcf';
    pxCircle(ctx, this.x, this.y, 15, W_('#0b0b1a'));
    pxCircle(ctx, this.x, this.y, 14, W_('#2a2f4a'));
    pxRing(ctx, this.x, this.y, 12, W_('#5a6488'));
    for (let i = 0; i < 6; i++) {
      const a = this.nodeSpin + (i / 6) * TAU;
      const nx = this.x + Math.cos(a) * 11, ny = this.y + Math.sin(a) * 11;
      pxRect(ctx, nx - 1.5, ny - 1.5, 3, 3, W_('#0b0b1a'));
      pxRect(ctx, nx - 0.5, ny - 0.5, 1, 1, W_(Math.floor(time * 6 + i) % 3 ? coreCol : '#ffffff'));
    }
    const pulse = 6 + (Math.sin(time * 6) > 0 ? 1 : 0);
    pxCircle(ctx, this.x, this.y, 8, W_('#0b0b1a'));
    pxCircle(ctx, this.x, this.y, pulse, W_(coreCol));
    pxCircle(ctx, this.x, this.y, 4, W_(coreLight));
    const p = game && game.player;
    if (p) {
      const a = angleTo(this.x, this.y, p.x, p.y);
      pxRect(ctx, this.x + Math.cos(a) * 2 - 1, this.y + Math.sin(a) * 2 - 1, 2, 2, W_('#0b0b1a'));
    }
  }
}

// ---------------------------------------------------------------------------
// SECTOR 3 — HAVOC GUNSHIP: 3 phases. Gatling, fans, homing missiles,
// reinforcements, bullet-hell spiral. Entrance: searchlight sweep fly-in.
// ---------------------------------------------------------------------------
class Gunship extends Boss {
  constructor() {
    super(ARENA.x1 + 30, ARENA.y0 + 10, { hp: 420, r: 11, score: 18000, shards: 50, sprite: 'gunship', colors: ['#5a6488', '#ff2a8a', '#29f0ff', '#ff8a1f'] }, 'HAVOC GUNSHIP', 'gunship');
    this.cycles = {
      1: ['gatling', 'fan', 'gatling', 'fan'],
      2: ['gatling', 'missiles', 'fan', 'drop', 'missiles'],
      3: ['spiral', 'missiles', 'gatling', 'fan', 'spiral', 'drop'],
    };
    this.phase = 1;
    this.rotor = 0;
    this.side = 1;
    this.spin = 0;
    this.light = 0;
  }
  introUpdate(dt, game, t) {
    this.rotor += dt * 25;
    const k = easeOut(t / 2.2);
    this.x = lerp(ARENA.x1 + 30, ARENA.cx, k);
    this.y = lerp(ARENA.y0 + 10, ARENA.y0 + 40, k);
    this.light = Math.sin(t * 2.2) * 0.9;
    if (Math.random() < 0.5) {
      game.particles.push({ x: this.x + rand(-20, 20), y: this.y + rand(10, 30), vx: rand(-40, 40), vy: rand(20, 60), life: 0.4, max: 0.4, color: '#2a2f4a', size: 2 });
    }
  }
  introFinish() { this.x = ARENA.cx; this.y = ARENA.y0 + 40; this.light = 0; }
  think(dt, game) {
    const p = game.player;
    this.stateT -= dt;
    this.shotT -= dt;
    this.rotor += dt * 25;
    const ph = this.ratio > 0.66 ? 1 : this.ratio > 0.33 ? 2 : 3;
    if (ph !== this.phase) {
      this.phase = ph;
      this.ci = 0;
      game.phaseShift(this);
      this.rest(1.4);
    }
    if (this.state !== 'spiral') {
      const tx = ARENA.cx + Math.sin(this.t * 0.5) * 110;
      const ty = ARENA.y0 + 36 + Math.sin(this.t * 1.1) * 10 + (ph === 3 ? 12 : 0);
      this.seek(tx, ty, ph === 3 ? 78 : 56, 1.2, dt);
    } else {
      this.vx *= 0.9; this.vy *= 0.9;
    }
    const fast = ph === 3;
    switch (this.state) {
      case 'idle':
        if (this.stateT <= 0) {
          this.nextPattern(this.cycles[this.phase]);
          if (this.state === 'gatling') this.stateT = 2.3;
          if (this.state === 'spiral') this.stateT = 3.8;
        }
        break;
      case 'gatling':
        if (this.shotT <= 0) {
          this.side *= -1;
          const gx = this.x + this.side * 11, gy = this.y + 2;
          game.fireEnemyBullet(gx, gy, angleTo(gx, gy, p.x, p.y) + rand(-0.12, 0.12), fast ? 115 : 98, { color: '#ff8a1f' });
          if (this.count++ % 2 === 0) Sound.sfx('enemyShot');
          this.shotT = fast ? 0.07 : 0.09;
        }
        if (this.stateT <= 0) this.rest(0.8);
        break;
      case 'fan':
        if (this.shotT <= 0) {
          this.fan(game, this.x, this.y + 9, fast ? 11 : 7, 1.2, 72);
          Sound.sfx('enemyShot');
          this.shotT = 0.5;
          if (++this.count >= 3) this.rest(0.9);
        }
        break;
      case 'missiles':
        if (this.shotT <= 0) {
          this.side *= -1;
          const mx = this.x + this.side * 12, my = this.y;
          const a = Math.PI / 2 + this.side * 0.9;
          game.fireEnemyBullet(mx, my, a, 64, { kind: 'missile', r: 2, homing: true, turn: 1.7, speed: 64, life: 4.5, shootable: true });
          Sound.sfx('enemyShot');
          this.shotT = 0.24;
          if (++this.count >= (fast ? 6 : 4)) this.rest(1.1);
        }
        break;
      case 'drop': {
        const minions = game.enemies.filter((en) => !en.isBoss).length;
        if (minions < 5) {
          game.queueSpawn('charger');
          game.queueSpawn('charger');
          if (fast) { game.queueSpawn('sniper'); game.queueSpawn('drone'); }
        }
        this.rest(1);
        break;
      }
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
    if (game && game.phase === 'bossIntro') {
      // sweeping searchlight cone
      const a = Math.PI / 2 + this.light;
      ctx.globalAlpha = 0.13;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.moveTo(this.x, this.y + 6);
      ctx.lineTo(this.x + Math.cos(a - 0.22) * 260, this.y + Math.sin(a - 0.22) * 260);
      ctx.lineTo(this.x + Math.cos(a + 0.22) * 260, this.y + Math.sin(a + 0.22) * 260);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    drawSprite(ctx, SPR.gunship, this.x, this.y, this.flash > 0);
    if (Math.floor(time * 20) % 2) pxRect(ctx, this.x - 2, this.y - 11, 4, 1, '#ff8a1f');
    ctx.globalAlpha = 0.75;
    for (let k = 0; k < 2; k++) {
      const a = this.rotor + k * (Math.PI / 2);
      const c = Math.cos(a) * 16, s = Math.sin(a) * 16;
      pxLine(ctx, this.x - c, this.y - 2 - s, this.x + c, this.y - 2 + s, '#9aa6c8');
    }
    ctx.globalAlpha = 1;
    pxRect(ctx, this.x - 1, this.y - 3, 2, 2, '#0b0b1a');
    if (this.phase === 3 && Math.floor(time * 6) % 2) {
      pxRect(ctx, this.x + rand(-8, 8), this.y + rand(-6, 6), 2, 2, '#ff8a1f');
    }
  }
}

// ---------------------------------------------------------------------------
// SECTOR 4 — ARGENT: the CEO's digital ghost inside the Mindlink core.
// Lattice walls, teleport bursts, spirals, cross beams and SYSTEM REWRITE.
// Entrance: materialises scanline by scanline through heavy glitching.
// ---------------------------------------------------------------------------
class Argent extends Boss {
  constructor() {
    super(ARENA.cx, ARENA.y0 + 46, { hp: 480, r: 10, score: 25000, shards: 0, sprite: 'argent', colors: ['#e8e8ff', '#9aa6c8', '#ff3344', '#29f0ff'] }, 'ARGENT', 'argent');
    this.cycles = {
      1: ['lattice', 'spiral', 'teleport', 'lattice', 'summon'],
      2: ['beams', 'lattice', 'teleport', 'spiral', 'summon'],
      3: ['rewrite', 'beams', 'teleport', 'spiral', 'lattice'],
    };
    this.phase = 1;
    this.reveal = 0;
    this.spin = 0;
    this.spinDir = 1;
    this.blink = 0;
    this.glyphs = Array.from({ length: 10 }, (_, i) => '0123456789ABCDEF'[(i * 7) % 16]);
  }
  introUpdate(dt, game, t) {
    this.reveal = clamp(t / 2.4, 0, 1);
    if (Math.random() < 0.15) game.glitchT = Math.max(game.glitchT, 0.08);
    if (this.reveal >= 1 && !this.revealed) {
      this.revealed = true;
      this.flash = 0.3;
      game.rings.push({ x: this.x, y: this.y, r0: 4, r1: 80, life: 0.5, max: 0.5, color: '#e8e8ff' });
      game.addShake(4);
      Sound.sfx('glitch');
    }
  }
  introFinish() { this.reveal = 1; this.flash = 0; }
  lattice(game, k) {
    const gapW = this.phase === 3 ? 30 : 36;
    if (k % 2 === 0) {
      const gx = rand(ARENA.x0 + 30, ARENA.x1 - 30);
      for (let x = ARENA.x0 + 5; x < ARENA.x1 - 2; x += 10) {
        if (Math.abs(x - gx) < gapW / 2) continue;
        game.fireEnemyBullet(x, ARENA.y0 + 2, Math.PI / 2, 50, { color: '#e8e8ff' });
      }
    } else {
      const gy = rand(ARENA.y0 + 30, ARENA.y1 - 30);
      const fromLeft = Math.random() < 0.5;
      for (let y = ARENA.y0 + 5; y < ARENA.y1 - 2; y += 10) {
        if (Math.abs(y - gy) < gapW / 2) continue;
        game.fireEnemyBullet(fromLeft ? ARENA.x0 + 2 : ARENA.x1 - 2, y, fromLeft ? 0 : Math.PI, 50, { color: '#e8e8ff' });
      }
    }
    Sound.sfx('lock');
  }
  think(dt, game) {
    const p = game.player;
    this.stateT -= dt;
    this.shotT -= dt;
    this.blink -= dt;
    const ph = this.ratio > 0.66 ? 1 : this.ratio > 0.3 ? 2 : 3;
    if (ph !== this.phase) {
      this.phase = ph;
      this.ci = 0;
      this.beams = []; this.beamOn = false;
      game.phaseShift(this);
      this.rest(1.4);
    }
    if (!['beamCharge', 'beamFire', 'spiral', 'rewrite'].includes(this.state)) {
      this.seek(ARENA.cx + Math.sin(this.t * 0.4) * 80, ARENA.y0 + 46 + Math.sin(this.t * 0.9) * 12, 40, 1.2, dt);
    } else { this.vx *= 0.9; this.vy *= 0.9; }

    switch (this.state) {
      case 'idle':
        if (this.stateT <= 0) {
          this.nextPattern(this.cycles[this.phase]);
          if (this.state === 'spiral') { this.stateT = ph === 3 ? 3.4 : 4; this.spinDir *= -1; }
          if (this.state === 'beams') this.startBeams(game, ph === 3 ? 4 : 3);
          if (this.state === 'rewrite') { this.stateT = 5.5; game.flash('#ffffff', 0.3); Sound.sfx('overload'); }
        }
        break;
      case 'lattice':
        if (this.shotT <= 0) {
          this.lattice(game, this.count);
          this.shotT = ph === 3 ? 0.75 : 0.95;
          if (++this.count >= 4) this.rest(0.8);
        }
        break;
      case 'spiral':
        if (this.shotT <= 0) {
          const arms = ph === 3 ? 6 : 5;
          for (let k = 0; k < arms; k++) game.fireEnemyBullet(this.x, this.y, this.spin + (k / arms) * TAU, 58, { color: k % 2 ? '#ff3344' : '#e8e8ff' });
          this.spin += 0.19 * this.spinDir;
          this.shotT = 0.1;
          if (this.count++ % 3 === 0) Sound.sfx('enemyShot');
        }
        if (this.stateT <= 0) this.rest(0.8);
        break;
      case 'teleport':
        if (this.shotT <= 0) {
          let x = ARENA.cx, y = ARENA.cy;
          for (let i = 0; i < 20; i++) {
            x = rand(ARENA.x0 + 24, ARENA.x1 - 24); y = rand(ARENA.y0 + 24, ARENA.y1 - 60);
            if (dist(x, y, p.x, p.y) > 70) break;
          }
          game.derez(this.x, this.y, SPR.argent, 0.6);
          this.x = x; this.y = y;
          this.blink = 0.25;
          this.ring(game, ph === 3 ? 28 : 20, 55, rand(0, TAU), { color: '#ff3344' });
          this.fan(game, this.x, this.y, 3, 0.4, 90, { color: '#e8e8ff' });
          Sound.sfx('glitch');
          game.glitchT = Math.max(game.glitchT, 0.1);
          this.shotT = 0.85;
          if (++this.count >= 3) this.rest(0.9);
        }
        break;
      case 'summon': {
        const minions = game.enemies.filter((en) => !en.isBoss).length;
        if (minions < 5) { game.queueSpawn('sentinel'); game.queueSpawn('wraith'); if (ph >= 2) game.queueSpawn('sentinel'); }
        this.rest(1.2);
        break;
      }
      case 'beamCharge':
        if (this.stateT <= 0) { this.state = 'beamFire'; this.stateT = 3.4; this.beamOn = true; Sound.sfx('beam'); game.addShake(3); }
        break;
      case 'beamFire':
        this.updateBeams(dt, game, (ph === 3 ? 0.95 : 0.75) * this.spinDir);
        if (this.stateT <= 0) { this.beamOn = false; this.beams = []; this.rest(1); }
        break;
      case 'rewrite':
        // SYSTEM REWRITE: lattice walls + a slow double spiral at once
        game.rewriteT = 0.2;
        if (this.shotT <= 0) {
          this.lattice(game, this.count++);
          this.shotT = 1.15;
        }
        if ((this.spinT = (this.spinT || 0) - dt) <= 0) {
          this.spinT = 0.14;
          for (let k = 0; k < 2; k++) game.fireEnemyBullet(this.x, this.y, this.spin + k * Math.PI, 50, { color: '#ff3344' });
          this.spin += 0.23;
        }
        if (this.stateT <= 0) this.rest(1.2);
        break;
    }
  }
  draw(ctx, time, game) {
    this.drawBeams(ctx, time);
    const spr = SPR.argent;
    const ox = Math.round(this.x - spr.w / 2), oy = Math.round(this.y - spr.h / 2);
    // orbiting code glyphs
    for (let i = 0; i < this.glyphs.length; i++) {
      const a = time * 0.8 + (i / this.glyphs.length) * TAU;
      drawText(ctx, this.glyphs[(i + Math.floor(time * 3)) % this.glyphs.length], this.x + Math.cos(a) * 20 - 1, this.y + Math.sin(a) * 16 - 2, i % 2 ? '#ff3344' : '#5a6488');
    }
    if (this.reveal < 1) {
      // scanline materialisation
      const rows = Math.floor(spr.h * this.reveal);
      ctx.drawImage(spr.img, 0, 0, spr.w, rows, ox, oy, spr.w, rows);
      pxRect(ctx, ox - 4, oy + rows, spr.w + 8, 1, '#ffffff');
      return;
    }
    if (this.blink > 0) ctx.globalAlpha = 0.4;
    const j = Math.floor(time * 12) % 3 - 1;
    ctx.globalAlpha *= 0.6;
    ctx.drawImage(spr.tintM, ox - 2 + j, oy);
    ctx.drawImage(spr.tintC, ox + 2 - j, oy);
    ctx.globalAlpha = this.blink > 0 ? 0.4 : 1;
    drawSprite(ctx, spr, this.x, this.y, this.flash > 0);
    ctx.globalAlpha = 1;
    if (Math.random() < 0.08) {
      const sy = oy + randInt(0, spr.h - 3);
      ctx.drawImage(spr.img, 0, sy - oy, spr.w, 3, ox + randInt(-4, 4), sy, spr.w, 3);
    }
  }
}

// ---------------------------------------------------------------------------
// SECTOR 3 — MIRA: Nexus's companion idol AI. Heart bursts, stalking
// spotlights, ad-banner walls. Phase 2 "LIVE": two hologram decoys — only
// the real Mira casts a shadow. Entrance: descends under crossing spotlights.
// ---------------------------------------------------------------------------
class Mira extends Boss {
  constructor() {
    super(ARENA.cx, ARENA.y0 - 30, { hp: 360, r: 9, score: 15000, shards: 45, sprite: 'mira', colors: ['#ff8fc8', '#ff2a8a', '#29f0ff', '#ffffff'] }, 'MIRA', 'mira');
    this.cycles = {
      1: ['hearts', 'spot', 'fan', 'hearts', 'summon', 'spot'],
      2: ['broadcast', 'hearts', 'shuffle', 'spot', 'fan', 'hearts', 'summon', 'shuffle'],
    };
    this.phase = 1;
    this.homeY = ARENA.y0 + 48;
    this.decoys = [];
    this.spots = [];
    this.posed = false;
    this.fakeT = 0;
  }
  introUpdate(dt, game, t) {
    const k = easeOut(clamp(t / 1.6, 0, 1));
    this.y = lerp(ARENA.y0 - 30, this.homeY, k);
    if (Math.random() < 0.6) {
      game.particles.push({ x: this.x + rand(-22, 22), y: this.y + rand(-14, 14), vx: 0, vy: rand(-24, -6), life: 0.5, max: 0.5, color: pick(['#ff8fc8', '#ffffff', '#ffe14d']), size: 1 });
    }
    if (t > 1.8 && !this.posed) {
      this.posed = true;
      this.flash = 0.3;
      game.rings.push({ x: this.x, y: this.y, r0: 4, r1: 70, life: 0.5, max: 0.5, color: '#ff8fc8' });
      Sound.sfx('heal');
    }
  }
  introFinish() { this.y = this.homeY; this.posed = true; }
  origins() { return [this, ...this.decoys]; }
  heartBurst(game, o, n, speed, color) {
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU;
      const hx = 16 * Math.sin(t) ** 3;
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      const m = Math.hypot(hx, hy) / 17;
      game.fireEnemyBullet(o.x, o.y, Math.atan2(hy, hx), speed * (0.35 + m * 0.75), { color });
    }
  }
  place(n) {
    const pts = [];
    for (let i = 0; i < n; i++) pts.push({ x: ARENA.x0 + 40 + ((i + Math.random() * 0.6) / n) * (ARENA.w - 80), y: ARENA.y0 + 36 + rand(0, 26) });
    return shuffle(pts);
  }
  think(dt, game) {
    const p = game.player;
    this.stateT -= dt;
    this.shotT -= dt;
    this.fakeT -= dt;
    const ph = this.ratio > 0.55 ? 1 : 2;
    if (ph !== this.phase) {
      this.phase = ph;
      this.ci = 0;
      this.spots = [];
      const pts = this.place(3);
      this.x = pts[0].x; this.y = pts[0].y;
      this.decoys = pts.slice(1).map((q) => ({ x: q.x, y: q.y, seed: Math.random() * 10 }));
      game.phaseShift(this);
      this.rest(1.4);
    }
    if (this.state !== 'shuffle') {
      const tx = (this.phase === 1 ? ARENA.cx : this.x) + Math.sin(this.t * 0.6) * (this.phase === 1 ? 70 : 6);
      this.seek(tx, (this.phase === 1 ? this.homeY : this.y) + Math.sin(this.t * 1.3) * 4, 40, 1.4, dt);
    }
    for (const d of this.decoys) d.x += Math.sin(this.t * 0.6 + d.seed) * 6 * dt;
    // decoys are holograms: shots pass through with a "FAKE" glitch
    for (const d of this.decoys) {
      for (const b of game.pBullets) {
        if (!b.dead && dist2(b.x, b.y, d.x, d.y) < 100) {
          game.sparks(b.x, b.y, '#d1a8ff', 1);
          if (this.fakeT <= 0) { this.fakeT = 0.6; game.texts.push({ x: d.x, y: d.y - 16, text: 'FAKE', life: 0.6, max: 0.6, color: '#d1a8ff' }); }
        }
      }
    }
    // spotlights stalk the player, lock, then pop
    for (const s of this.spots) {
      s.t -= dt;
      if (s.t > 0.55) { s.x = lerp(s.x, p.x + s.ox, Math.min(1, dt * 3)); s.y = lerp(s.y, p.y + s.oy, Math.min(1, dt * 3)); }
      if (s.t <= 0 && !s.done) {
        s.done = true;
        if (dist2(s.x, s.y, p.x, p.y) < (s.r + p.r) ** 2) game.hurtPlayer();
        for (let i = 0; i < 8; i++) game.fireEnemyBullet(s.x, s.y, (i / 8) * TAU + 0.3, 46, { color: '#ffe14d' });
        game.rings.push({ x: s.x, y: s.y, r0: 2, r1: s.r + 4, life: 0.25, max: 0.25, color: '#ffe14d' });
        Sound.sfx('explode');
      }
    }
    this.spots = this.spots.filter((s) => !s.done);
    const two = this.phase === 2;
    switch (this.state) {
      case 'idle':
        if (this.stateT <= 0) this.nextPattern(this.cycles[this.phase]);
        break;
      case 'hearts':
        if (this.shotT <= 0) {
          this.heartBurst(game, this, two ? 30 : 26, 56, '#ff8fc8');
          for (const d of this.decoys) this.heartBurst(game, d, 14, 50, '#d1a8ff');
          Sound.sfx('enemyShot');
          this.shotT = 0.8;
          if (++this.count >= (two ? 3 : 2)) this.rest(0.8);
        }
        break;
      case 'spot':
        if (this.count === 0) {
          const n = two ? 4 : 3;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + rand(0, 1);
            this.spots.push({ x: p.x, y: p.y, ox: Math.cos(a) * 18 * (i ? 1 : 0), oy: Math.sin(a) * 18 * (i ? 1 : 0), t: 1.3 + i * 0.35, r: 13 });
          }
          this.count = 1;
          Sound.sfx('lock');
        }
        if (!this.spots.length) this.rest(0.6);
        break;
      case 'fan':
        if (this.shotT <= 0) {
          for (const o of this.origins()) this.fan(game, o.x, o.y, o === this ? 5 : 3, 0.7, 84, { color: o === this ? '#ff2a8a' : '#d1a8ff' });
          Sound.sfx('enemyShot');
          this.shotT = 0.38;
          if (++this.count >= 4) this.rest(0.8);
        }
        break;
      case 'broadcast':
        // scrolling ad-banner walls with a gap you have to find
        if (this.shotT <= 0) {
          const gy = rand(ARENA.y0 + 30, ARENA.y1 - 30);
          const fromLeft = this.count % 2 === 0;
          for (let y = ARENA.y0 + 5; y < ARENA.y1 - 2; y += 9) {
            if (Math.abs(y - gy) < 17) continue;
            game.fireEnemyBullet(fromLeft ? ARENA.x0 + 2 : ARENA.x1 - 2, y, fromLeft ? 0 : Math.PI, 48, { color: '#ffe14d' });
          }
          Sound.sfx('lock');
          this.shotT = 1;
          if (++this.count >= 3) this.rest(0.8);
        }
        break;
      case 'summon': {
        const minions = game.enemies.filter((en) => !en.isBoss).length;
        if (minions < 5) { game.queueSpawn('promoter'); game.queueSpawn('drone'); if (two) game.queueSpawn('drone'); }
        this.rest(1.1);
        break;
      }
      case 'shuffle': {
        if (this.count === 0) {
          game.derez(this.x, this.y, SPR.mira, 0.5);
          const pts = this.place(3);
          this.x = pts[0].x; this.y = pts[0].y; this.vx = this.vy = 0;
          this.decoys.forEach((d, i) => { d.x = pts[i + 1].x; d.y = pts[i + 1].y; });
          game.glitchT = Math.max(game.glitchT, 0.15);
          Sound.sfx('glitch');
          this.count = 1;
          this.stateT = 0.6;
        }
        if (this.stateT <= 0) this.rest(0.4);
        break;
      }
    }
  }
  drawImage(ctx, x, y, time, real) {
    const spr = SPR.mira;
    if (real) {
      ctx.globalAlpha = 0.45;
      for (let dy = -1; dy <= 1; dy++) pxRect(ctx, x - 7 + Math.abs(dy) * 2, y + 13 + dy, 14 - Math.abs(dy) * 4, 1, '#000');
      ctx.globalAlpha = 1;
    }
    const j = real ? 0 : (Math.random() < 0.2 ? randInt(-2, 2) : 0);
    ctx.globalAlpha = real ? 1 : 0.8;
    drawSprite(ctx, spr, x + j, y + Math.sin(time * 3) * 1, real && this.flash > 0);
    ctx.globalAlpha = 1;
    if (Math.floor(time * 3) % 2) drawHeart(ctx, x, y - 15, real ? '#ff2a8a' : '#d1a8ff');
  }
  draw(ctx, time, game) {
    if (game && game.phase === 'bossIntro') {
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#ffe9a8';
      for (const sx of [ARENA.x0 + 10, ARENA.x1 - 10]) {
        ctx.beginPath();
        ctx.moveTo(sx, ARENA.y0);
        ctx.lineTo(this.x - 14, this.y + 16);
        ctx.lineTo(this.x + 14, this.y + 16);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    for (const s of this.spots) {
      const lock = s.t <= 0.55;
      ctx.globalAlpha = lock ? 0.28 : 0.12;
      pxCircle(ctx, s.x, s.y, s.r, '#ffe9a8');
      ctx.globalAlpha = 1;
      if (!lock || Math.floor(time * 20) % 2) pxRing(ctx, s.x, s.y, s.r, lock ? '#ffffff' : '#ffe14d');
    }
    for (const d of this.decoys) this.drawImage(ctx, d.x, d.y, time + d.seed, false);
    this.drawImage(ctx, this.x, this.y, time, true);
  }
  glowBeams(ctx) {
    for (const o of this.origins()) glow(ctx, o.x, o.y, '#ff8fc8', 22, 0.2);
  }
}

// ---------------------------------------------------------------------------
// SECTOR 4 — HOUND: courier L-0446, chromed by Nexus until nothing was left.
// A mirror of the player: dashes, drones, and a volley copied from YOUR build.
// Phase 3: hits LOAD 100% -> OVERLOAD, then CRASH (stunned, takes 2x damage).
// Entrance: walks in from the dark as her red visor ignites.
// ---------------------------------------------------------------------------
class Hound extends Boss {
  constructor() {
    super(ARENA.x0 - 12, ARENA.y1 - 30, { hp: 380, r: 6, score: 16000, shards: 45, sprite: 'hound', colors: ['#ff6a4a', '#ff3344', '#5a6488', '#ffffff'] }, 'HOUND', 'hound');
    this.cycles = {
      1: ['volley', 'dash', 'volley', 'drones', 'dash'],
      2: ['mirror', 'dash', 'drones', 'volley', 'dash', 'mirror'],
      3: ['overload', 'mirror', 'dash', 'volley', 'dash', 'drones'],
    };
    this.phase = 1;
    this.trail = [];
    this.ghosts = [];
    this.drones = [];
    this.dir = 0;
    this.lit = false;
    this.strafe = 1;
    this.ghostT = 0;
    this.overT = 0;
  }
  introUpdate(dt, game, t) {
    const k = easeOut(clamp(t / 2, 0, 1));
    this.x = lerp(ARENA.x0 - 12, ARENA.cx, k);
    this.y = lerp(ARENA.y1 - 30, ARENA.y0 + 60, k);
    this.addGhost(dt);
    if (t > 2.2 && !this.lit) {
      this.lit = true;
      this.flash = 0.3;
      game.rings.push({ x: this.x, y: this.y, r0: 4, r1: 50, life: 0.4, max: 0.4, color: '#ff3344' });
      Sound.sfx('charge');
    }
    for (const g of this.ghosts) g.life -= dt;
    this.ghosts = this.ghosts.filter((g) => g.life > 0);
  }
  introFinish() { this.x = ARENA.cx; this.y = ARENA.y0 + 60; this.lit = true; }
  addGhost(dt, force) {
    this.ghostT -= dt;
    if (this.ghostT <= 0 || force) { this.ghostT = 0.06; this.ghosts.push({ x: this.x, y: this.y, life: 0.3 }); }
  }
  hurt(d, game) {
    if (this.state === 'crash') {
      d *= 2;
      if (Math.random() < 0.3) game.texts.push({ x: this.x + rand(-6, 6), y: this.y - 12, text: 'x2', life: 0.4, max: 0.4, color: '#ffe14d' });
    }
    super.hurt(d, game);
  }
  think(dt, game) {
    const p = game.player;
    this.stateT -= dt;
    this.shotT -= dt;
    const ph = this.ratio > 0.66 ? 1 : this.ratio > 0.3 ? 2 : 3;
    if (ph !== this.phase) {
      this.phase = ph;
      this.ci = 0;
      game.phaseShift(this);
      this.rest(1.2);
    }
    const over = this.state === 'overload';
    // drones orbit her and snipe
    for (const d of this.drones) {
      d.a += dt * 2.4;
      d.x = this.x + Math.cos(d.a) * 16; d.y = this.y + Math.sin(d.a) * 16;
      d.cd -= dt;
      if (d.cd <= 0) { d.cd = 0.9; game.fireEnemyBullet(d.x, d.y, angleTo(d.x, d.y, p.x, p.y), 78, { color: '#ff6a4a' }); }
    }
    if ((this.droneT = (this.droneT || 0) - dt) <= 0) this.drones = [];
    if (!['windup', 'dash', 'crash'].includes(this.state)) {
      const a = angleTo(p.x, p.y, this.x, this.y) + this.strafe * 0.7;
      this.seek(p.x + Math.cos(a) * 85, p.y + Math.sin(a) * 85, over ? 110 : 70, 2, dt);
      if (Math.random() < dt * 0.4) this.strafe *= -1;
    }
    if (over || this.state === 'dash') this.addGhost(dt);
    for (const g of this.ghosts) g.life -= dt;
    this.ghosts = this.ghosts.filter((g) => g.life > 0);
    // dash trail nodes detonate into perpendicular shots
    for (const n of this.trail) {
      n.t -= dt;
      if (n.t <= 0 && !n.done) {
        n.done = true;
        game.fireEnemyBullet(n.x, n.y, n.a + Math.PI / 2, 52, { color: '#ff3344' });
        game.fireEnemyBullet(n.x, n.y, n.a - Math.PI / 2, 52, { color: '#ff3344' });
      }
    }
    this.trail = this.trail.filter((n) => !n.done);

    switch (this.state) {
      case 'idle':
        if (this.stateT <= 0) {
          this.nextPattern(this.cycles[this.phase]);
          if (this.state === 'dash') { this.state = 'windup'; this.stateT = 0.55; Sound.sfx('charge'); }
          if (this.state === 'overload') {
            this.stateT = 4.5;
            game.flash('#ff2a8a', 0.3);
            game.texts.push({ x: this.x, y: this.y - 14, text: 'LOAD 100%', life: 1.2, max: 1.2, color: '#ff2a8a' });
            Sound.sfx('overload');
          }
        }
        break;
      case 'volley':
        if (this.shotT <= 0) {
          this.fan(game, this.x, this.y, 5, 0.6, 100, { color: '#ff6a4a' });
          Sound.sfx('enemyShot');
          this.shotT = 0.3;
          if (++this.count >= 4) this.rest(0.7);
        }
        break;
      case 'mirror':
        // copies the player's own spread
        if (this.shotT <= 0) {
          const n = clamp(game.stats.shots + 2, 3, 7);
          this.fan(game, this.x, this.y, n, 0.13 * n, 118, { kind: 'fast', r: 1.5 });
          Sound.sfx('laser');
          this.shotT = Math.max(0.2, game.stats.fireInterval * 2.5);
          if (++this.count >= 5) this.rest(0.8);
        }
        break;
      case 'windup':
        this.vx *= 0.8; this.vy *= 0.8;
        this.dir = angleTo(this.x, this.y, p.x, p.y);
        if (this.stateT <= 0) { this.state = 'dash'; this.stateT = 0.38; this.lastNode = { x: this.x, y: this.y }; Sound.sfx('dash'); }
        break;
      case 'dash': {
        this.vx = Math.cos(this.dir) * 300;
        this.vy = Math.sin(this.dir) * 300;
        if (dist2(this.x, this.y, this.lastNode.x, this.lastNode.y) > 64) {
          this.lastNode = { x: this.x, y: this.y };
          this.trail.push({ x: this.x, y: this.y, a: this.dir, t: 0.4 });
        }
        const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
        const wall = nx <= ARENA.x0 + this.r || nx >= ARENA.x1 - this.r || ny <= ARENA.y0 + this.r || ny >= ARENA.y1 - this.r;
        if (wall || this.stateT <= 0) {
          this.vx = this.vy = 0;
          this.count++;
          if (this.count < (this.phase >= 2 ? 2 : 1)) { this.state = 'windup'; this.stateT = 0.4; }
          else this.rest(0.6);
        }
        break;
      }
      case 'drones':
        this.drones = [0, 1, 2].slice(0, this.phase >= 2 ? 3 : 2).map((i) => ({ a: i * 2.1, x: this.x, y: this.y, cd: 0.5 + i * 0.3 }));
        this.droneT = 6;
        Sound.sfx('install');
        this.rest(0.5);
        break;
      case 'overload':
        if (this.shotT <= 0) {
          for (let k = 0; k < 3; k++) game.fireEnemyBullet(this.x, this.y, this.t * 4 + (k / 3) * TAU, 58, { color: '#ff2a8a' });
          this.shotT = 0.1;
          if (Math.random() < 0.15) game.glitchT = Math.max(game.glitchT, 0.05);
        }
        if (this.stateT <= 0) {
          this.state = 'crash';
          this.stateT = 2.6;
          this.vx = this.vy = 0;
          game.texts.push({ x: this.x, y: this.y - 14, text: 'CRASH', life: 1.4, max: 1.4, color: '#ffffff' });
          Sound.sfx('glitch');
          game.addShake(3);
        }
        break;
      case 'crash':
        this.vx *= 0.8; this.vy *= 0.8;
        if (Math.random() < 0.3) game.sparks(this.x + rand(-5, 5), this.y + rand(-5, 5), '#ffe14d', 1);
        if (this.stateT <= 0) this.rest(0.5);
        break;
    }
  }
  draw(ctx, time, game) {
    const spr = SPR.hound;
    for (const n of this.trail) if (Math.floor(time * 20) % 2) pxRect(ctx, n.x - 1, n.y - 1, 3, 3, '#ff3344');
    for (const g of this.ghosts) {
      ctx.globalAlpha = (g.life / 0.3) * 0.4;
      ctx.drawImage(spr.tintM, Math.round(g.x - spr.w / 2), Math.round(g.y - spr.h / 2));
    }
    ctx.globalAlpha = 1;
    if (this.state === 'windup') {
      const L = rayLength(this.x, this.y, this.dir);
      const c = Math.cos(this.dir), s = Math.sin(this.dir);
      for (let i = 10; i < L; i += 3) pxRect(ctx, this.x + c * i, this.y + s * i, 1, 1, '#ff3344');
    }
    const over = this.state === 'overload';
    const jx = over || this.state === 'crash' ? rand(-1, 1) : 0;
    if (over) {
      const j = Math.floor(time * 14) % 3 - 1;
      ctx.drawImage(spr.tintM, Math.round(this.x - spr.w / 2) - 2 + j, Math.round(this.y - spr.h / 2));
      ctx.drawImage(spr.tintC, Math.round(this.x - spr.w / 2) + 2 - j, Math.round(this.y - spr.h / 2));
    }
    ctx.globalAlpha = this.state === 'crash' && Math.floor(time * 10) % 2 ? 0.6 : 1;
    drawSprite(ctx, spr, this.x + jx, this.y, this.flash > 0);
    ctx.globalAlpha = 1;
    if (this.lit && Math.floor(time * 6) % 2) pxRect(ctx, this.x - 1, this.y - 1, 3, 1, '#ffffff');
    for (const d of this.drones) drawSprite(ctx, SPR.drone, d.x, d.y);
  }
  glowBeams(ctx) {
    glow(ctx, this.x, this.y, this.state === 'overload' ? '#ff2a8a' : '#ff3344', 18, this.state === 'crash' ? 0.1 : 0.25);
  }
}

const BOSS_TYPES = {
  guard: GuardMech,
  core: ServerCore,
  mira: Mira,
  hound: Hound,
  gunship: Gunship,
  argent: Argent,
};
