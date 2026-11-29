'use strict';
// ---------------------------------------------------------------------------
// Regular enemies (+ elite variants with a chromatic glitch outline)
// ---------------------------------------------------------------------------

// distance from (x,y) along angle until the arena wall
function rayLength(x, y, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const tx = c > 1e-6 ? (ARENA.x1 - x) / c : c < -1e-6 ? (ARENA.x0 - x) / c : Infinity;
  const ty = s > 1e-6 ? (ARENA.y1 - y) / s : s < -1e-6 ? (ARENA.y0 - y) / s : Infinity;
  return Math.max(0, Math.min(tx, ty));
}

class Enemy {
  constructor(x, y, o) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.t = 0;
    this.flash = 0;
    this.dead = false;
    this.isBoss = false;
    this.contact = true;
    this.heavy = false;
    this.hp = this.maxHp = o.hp;
    this.r = o.r;
    this.score = o.score;
    this.shards = o.shards || 1;
    this.colors = o.colors;
    this.sprite = o.sprite;
    this.seed = Math.random() * 100;
    this.spd = 1;
    this.elite = false;
    this.affix = null;
    this.bombT = 0;
    this.phased = false;          // phased enemies can't be hit or targeted
  }

  scaleHp(m) {
    this.hp = this.maxHp = this.maxHp * m;
    return this;
  }

  makeElite(affix) {
    this.elite = true;
    this.affix = affix;
    this.hp = this.maxHp = this.maxHp * 2.2;
    this.shards *= 4;
    this.score *= 3;
    this.spd = 1.15;
    if (affix === 'overclock') this.spd = 1.45;
    if (affix === 'armored') { this.hp = this.maxHp = this.maxHp * 1.6; this.heavy = true; }
    return this;
  }

  update(dt, game) {
    this.t += dt;
    this.flash -= dt;
    if (this.hype > 0) this.hype -= dt;
    if (this.bombT > 0) {
      this.bombT -= dt;
      if (this.bombT <= 0) { this.bombT = 0; game.logicBomb(this); }
    }
    if (this.dead) return;
    this.think(dt, game);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.keepInArena();
  }

  think() {}

  keepInArena() {
    this.x = clamp(this.x, ARENA.x0 + this.r, ARENA.x1 - this.r);
    this.y = clamp(this.y, ARENA.y0 + this.r, ARENA.y1 - this.r);
  }

  seek(tx, ty, speed, accel, dt) {
    const a = angleTo(this.x, this.y, tx, ty);
    const k = Math.min(1, accel * dt);
    speed *= this.spd * (this.hype > 0 ? 1.4 : 1);
    this.vx += (Math.cos(a) * speed - this.vx) * k;
    this.vy += (Math.sin(a) * speed - this.vy) * k;
  }

  knock(ux, uy, f) {
    if (this.heavy || this.isBoss) return;
    this.vx += ux * f;
    this.vy += uy * f;
  }

  // a player bullet touched us; returns 'hit' or 'blocked'
  takeHit(b, game) {
    this.hurt(b.dmg, game);
    return 'hit';
  }

  hurt(d, game) {
    if (this.dead) return;
    this.hp -= d;
    this.flash = 0.06;
    if (this.hp <= 0) {
      this.dead = true;
      this.die(game);
    } else {
      Sound.sfx('hit');
    }
  }

  die(game) {
    game.derez(this.x, this.y, SPR[this.sprite], this.elite ? 1.6 : 1);
    game.explode(this.x, this.y, this.colors, this.elite ? 14 : 6, this.elite ? 1.3 : 0.8);
    game.addScore(this.score, this.x, this.y);
    game.onEnemyKilled(this);
    if (this.affix === 'volatile') {
      for (let i = 0; i < 10; i++) game.fireEnemyBullet(this.x, this.y, (i / 10) * TAU + this.t, 55, { color: '#ff8a1f' });
    }
    Sound.sfx('explode');
  }

  drawBody(ctx, x, y, flash, time) {
    const spr = SPR[this.sprite];
    if (this.phased) {
      ctx.globalAlpha = 0.22 + (Math.random() < 0.1 ? 0.3 : 0);
      drawSprite(ctx, spr, x + (Math.random() < 0.15 ? randInt(-2, 2) : 0), y, false);
      ctx.globalAlpha = 1;
      return;
    }
    if (this.elite) {
      const j = Math.floor(time * 14 + this.seed) % 3 - 1;
      const ox = Math.round(x - spr.w / 2), oy = Math.round(y - spr.h / 2);
      ctx.drawImage(spr.tintM, ox - 1 + j, oy);
      ctx.drawImage(spr.tintC, ox + 1 - j, oy + (j ? 1 : 0));
    }
    drawSprite(ctx, spr, x, y, flash);
  }

  draw(ctx, time) {
    this.drawBody(ctx, this.x, this.y, this.flash > 0, time);
  }

  // status overlays (elite health bar, logic bomb)
  drawStatus(ctx, time) {
    if (this.hype > 0 && Math.floor(time * 6 + this.seed) % 3 === 0) drawHeart(ctx, this.x, this.y - this.r - 6, '#ff8fc8');
    if (this.bombT > 0) {
      const r = 4 + Math.round((1 - this.bombT / 1.2) * 5);
      if (Math.floor(time * 18) % 2) pxRing(ctx, this.x, this.y, r, '#d1a8ff');
      drawText(ctx, '!', this.x - 1, this.y - this.r - 8, '#d1a8ff');
    }
    if (this.elite && this.hp < this.maxHp) {
      const w = 12;
      pxRect(ctx, this.x - w / 2, this.y - this.r - 4, w, 1, '#2a1020');
      pxRect(ctx, this.x - w / 2, this.y - this.r - 4, Math.max(1, Math.round(w * this.hp / this.maxHp)), 1, '#ff2a8a');
    }
  }
}

// Chases the player with a little wobble. From sector 2 on, drones are armed.
class Drone extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 2, r: 4, score: 100, shards: 1, sprite: 'drone', colors: ['#ff3344', '#ffe14d', '#ff2a8a'] });
    this.shotCd = rand(2, 4);
  }
  think(dt, game) {
    const p = game.player;
    const perp = angleTo(this.x, this.y, p.x, p.y) + Math.PI / 2;
    const wob = Math.sin(this.t * 4 + this.seed) * 22;
    this.seek(p.x + Math.cos(perp) * wob, p.y + Math.sin(perp) * wob, 44, 3, dt);
    if (game.stageIndex >= 1) {
      this.shotCd -= dt;
      if (this.shotCd <= 0) {
        this.shotCd = rand(2.6, 4.2) / (this.affix === 'overclock' ? 1.6 : 1);
        game.fireEnemyBullet(this.x, this.y, angleTo(this.x, this.y, p.x, p.y), 62, { color: '#ff3344' });
        Sound.sfx('enemyShot');
      }
    }
  }
}

// Creeps closer, winds up, then dashes in a straight line.
class Charger extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 4, r: 5, score: 150, shards: 2, sprite: 'charger', colors: ['#ff8a1f', '#ffe14d', '#0b0b1a'] });
    this.state = 'approach';
    this.stateT = rand(1, 1.8);
    this.dir = 0;
  }
  think(dt, game) {
    const p = game.player;
    this.stateT -= dt;
    switch (this.state) {
      case 'approach':
        this.seek(p.x, p.y, 26, 2, dt);
        if (this.stateT <= 0) { this.state = 'windup'; this.stateT = 0.6; }
        break;
      case 'windup':
        this.vx *= 0.85; this.vy *= 0.85;
        this.dir = angleTo(this.x, this.y, p.x, p.y);
        if (this.stateT <= 0) { this.state = 'dash'; this.stateT = 0.5; }
        break;
      case 'dash': {
        const sp = 200 * this.spd;
        this.vx = Math.cos(this.dir) * sp;
        this.vy = Math.sin(this.dir) * sp;
        const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
        const wall = nx <= ARENA.x0 + this.r || nx >= ARENA.x1 - this.r || ny <= ARENA.y0 + this.r || ny >= ARENA.y1 - this.r;
        if (this.stateT <= 0 || wall) {
          if (wall) game.addShake(1.5);
          this.state = 'recover'; this.stateT = 0.7;
          this.vx = this.vy = 0;
        } else if (Math.random() < 0.6) {
          game.particles.push({ x: this.x, y: this.y, vx: 0, vy: 0, life: 0.25, max: 0.25, color: '#ff8a1f', size: 2 });
        }
        break;
      }
      case 'recover':
        this.vx *= 0.8; this.vy *= 0.8;
        if (this.stateT <= 0) { this.state = 'approach'; this.stateT = rand(1.2, 2); }
        break;
    }
  }
  draw(ctx, time) {
    const winding = this.state === 'windup';
    const jx = winding ? rand(-1, 1) : 0;
    this.drawBody(ctx, this.x + jx, this.y, this.flash > 0 || (winding && Math.floor(time * 20) % 2 === 0), time);
    if (winding) {
      const L = Math.min(rayLength(this.x, this.y, this.dir), 40);
      for (let i = 8; i < L; i += 4) {
        pxRect(ctx, this.x + Math.cos(this.dir) * i, this.y + Math.sin(this.dir) * i, 1, 1, '#ff8a1f');
      }
    }
  }
}

// Stationary gun platform that fires aimed 3-way volleys.
class Turret extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 6, r: 5, score: 200, shards: 3, sprite: 'turret', colors: ['#5a6488', '#ff3344', '#9aa6c8'] });
    this.aim = 0;
    this.cd = rand(1.2, 2);
    this.heavy = true;
  }
  think(dt, game) {
    const p = game.player;
    this.aim = rotateTowards(this.aim, angleTo(this.x, this.y, p.x, p.y), 2.2 * dt);
    this.cd -= dt;
    if (this.cd <= 0) {
      this.cd = this.elite ? 1.6 : 2.2;
      const spread = this.elite ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.22, 0, 0.22];
      for (const off of spread) {
        game.fireEnemyBullet(this.x + Math.cos(this.aim) * 7, this.y + Math.sin(this.aim) * 7, this.aim + off, 72);
      }
      Sound.sfx('enemyShot');
    }
  }
  draw(ctx, time) {
    super.draw(ctx, time);
    const c = Math.cos(this.aim), s = Math.sin(this.aim);
    const tip = this.cd < 0.3 ? '#ffffff' : '#9aa6c8';
    pxLine(ctx, this.x + c * 3, this.y + s * 3, this.x + c * 8, this.y + s * 8, '#0b0b1a', 3);
    pxLine(ctx, this.x + c * 3, this.y + s * 3, this.x + c * 8, this.y + s * 8, tip);
  }
}

// Wobbles toward the player; splits into two minis on death.
class Virus extends Enemy {
  constructor(x, y, mini = false) {
    super(x, y, mini
      ? { hp: 1, r: 2.5, score: 40, shards: 0.4, sprite: 'miniVirus', colors: ['#39ff88', '#b0ffcf'] }
      : { hp: 3, r: 4, score: 120, shards: 1, sprite: 'virus', colors: ['#39ff88', '#b0ffcf', '#0b0b1a'] });
    this.mini = mini;
  }
  think(dt, game) {
    const p = game.player;
    const sp = this.mini ? 62 : 34;
    const a = angleTo(this.x, this.y, p.x, p.y) + Math.sin(this.t * 3 + this.seed) * 0.9;
    this.seek(this.x + Math.cos(a) * 20, this.y + Math.sin(a) * 20, sp, 2.5, dt);
  }
  die(game) {
    super.die(game);
    if (!this.mini) {
      for (let i = 0; i < (this.elite ? 4 : 2); i++) {
        const m = new Virus(this.x, this.y, true).scaleHp(game.threat);
        const a = rand(0, TAU);
        m.vx = Math.cos(a) * 90; m.vy = Math.sin(a) * 90;
        game.enemies.push(m);
      }
    }
  }
}

// Keeps its distance, paints the player with a laser, then fires a fast shot.
class Sniper extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 3, r: 4, score: 200, shards: 2, sprite: 'sniper', colors: ['#9a4dff', '#d1a8ff', '#ffffff'] });
    this.state = 'move';
    this.stateT = rand(1.5, 2.5);
    this.aim = 0;
    this.strafe = Math.random() < 0.5 ? 1 : -1;
  }
  think(dt, game) {
    const p = game.player;
    const d = dist(this.x, this.y, p.x, p.y);
    const toP = angleTo(this.x, this.y, p.x, p.y);
    this.stateT -= dt;
    if (this.state === 'move') {
      let a = toP + (Math.PI / 2) * this.strafe;
      if (d < 85) a = toP + Math.PI;
      else if (d > 130) a = toP;
      this.seek(this.x + Math.cos(a) * 20, this.y + Math.sin(a) * 20, 38, 2, dt);
      if (Math.random() < dt * 0.5) this.strafe *= -1;
      if (this.stateT <= 0) { this.state = 'aim'; this.stateT = 0.9; }
    } else if (this.state === 'aim') {
      this.vx *= 0.85; this.vy *= 0.85;
      if (this.stateT > 0.3) this.aim = toP;
      if (this.stateT <= 0) {
        game.fireEnemyBullet(this.x, this.y, this.aim, 165, { kind: 'fast', r: 1.5 });
        if (this.elite) {
          game.fireEnemyBullet(this.x, this.y, this.aim - 0.25, 150, { kind: 'fast', r: 1.5 });
          game.fireEnemyBullet(this.x, this.y, this.aim + 0.25, 150, { kind: 'fast', r: 1.5 });
        }
        Sound.sfx('enemyShot');
        this.state = 'move';
        this.stateT = rand(1.8, 2.6);
      }
    }
  }
  draw(ctx, time) {
    if (this.state === 'aim') {
      const locked = this.stateT <= 0.3;
      if (!locked || Math.floor(time * 24) % 2 === 0) {
        const L = rayLength(this.x, this.y, this.aim);
        const c = Math.cos(this.aim), s = Math.sin(this.aim);
        const step = locked ? 1 : 3;
        for (let i = 6; i < L; i += step) pxRect(ctx, this.x + c * i, this.y + s * i, 1, 1, locked ? '#ff3344' : '#9a4dff');
      }
    }
    super.draw(ctx, time);
  }
}

// Slow tank with a frontal shield. Shots from the front are blocked: flank it!
class ShieldBot extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 7, r: 5, score: 250, shards: 3, sprite: 'shield', colors: ['#5a6488', '#9aa6c8', '#29f0ff'] });
    this.facing = 0;
    this.blockFlash = 0;
    this.arc = 1.05;
  }
  think(dt, game) {
    const p = game.player;
    this.blockFlash -= dt;
    const toP = angleTo(this.x, this.y, p.x, p.y);
    this.facing = rotateTowards(this.facing, toP, 1.3 * dt);
    this.seek(p.x, p.y, 22, 1.5, dt);
  }
  takeHit(b, game) {
    const a = angleTo(this.x, this.y, b.x, b.y);
    if (Math.abs(angleDiff(this.facing, a)) < this.arc) {
      this.blockFlash = 0.08;
      Sound.sfx('block');
      for (let i = 0; i < 3; i++) {
        const sa = a + rand(-0.8, 0.8);
        game.particles.push({ x: b.x, y: b.y, vx: Math.cos(sa) * 70, vy: Math.sin(sa) * 70, life: 0.2, max: 0.2, color: '#a8fbff', size: 1 });
      }
      return 'blocked';
    }
    return super.takeHit(b, game);
  }
  draw(ctx, time) {
    super.draw(ctx, time);
    const col = this.blockFlash > 0 ? '#ffffff' : '#29f0ff';
    for (let a = -this.arc; a <= this.arc; a += 0.1) {
      const ang = this.facing + a;
      pxRect(ctx, this.x + Math.cos(ang) * 8, this.y + Math.sin(ang) * 8, 1, 1, col);
      pxRect(ctx, this.x + Math.cos(ang) * 9, this.y + Math.sin(ang) * 9, 1, 1, '#1d6bff');
    }
  }
}

// ICE Sentinel (cyberspace): blinks next to the player, then fires a ring.
class Sentinel extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 6, r: 5, score: 260, shards: 3, sprite: 'sentinel', colors: ['#29f0ff', '#a8fbff', '#1d6bff', '#ffffff'] });
    this.state = 'drift';
    this.stateT = rand(1.5, 2.8);
  }
  think(dt, game) {
    const p = game.player;
    this.stateT -= dt;
    if (this.state === 'drift') {
      this.seek(p.x + Math.cos(this.t + this.seed) * 60, p.y + Math.sin(this.t + this.seed) * 60, 26, 1.5, dt);
      if (this.stateT <= 0) { this.state = 'out'; this.stateT = 0.3; this.phased = true; Sound.sfx('glitch'); }
    } else if (this.state === 'out') {
      this.vx = this.vy = 0;
      if (this.stateT <= 0) {
        const a = rand(0, TAU), d = rand(60, 95);
        this.x = clamp(p.x + Math.cos(a) * d, ARENA.x0 + 10, ARENA.x1 - 10);
        this.y = clamp(p.y + Math.sin(a) * d, ARENA.y0 + 10, ARENA.y1 - 10);
        this.state = 'in'; this.stateT = 0.45;
      }
    } else if (this.state === 'in') {
      if (this.stateT <= 0) {
        this.phased = false;
        const n = this.elite ? 14 : 9;
        const off = rand(0, TAU);
        for (let i = 0; i < n; i++) game.fireEnemyBullet(this.x, this.y, off + (i / n) * TAU, 58, { color: '#29f0ff' });
        Sound.sfx('enemyShot');
        this.state = 'drift'; this.stateT = rand(2.4, 3.4);
      }
    }
  }
  takeHit(b, game) { return this.phased ? 'pass' : super.takeHit(b, game); }
  draw(ctx, time) {
    if (this.state === 'in' && Math.floor(time * 20) % 2) pxRing(ctx, this.x, this.y, 4 + this.stateT * 20, '#29f0ff');
    super.draw(ctx, time);
  }
}

// Glitch Wraith (cyberspace): drifts phased, materialises and lunges.
class Wraith extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 5, r: 4, score: 240, shards: 3, sprite: 'wraith', colors: ['#9a4dff', '#d1a8ff', '#ff2a8a'] });
    this.state = 'phase';
    this.stateT = rand(1.2, 2);
    this.phased = true;
    this.dir = 0;
    this.contact = false;
  }
  think(dt, game) {
    const p = game.player;
    this.stateT -= dt;
    switch (this.state) {
      case 'phase':
        this.phased = true; this.contact = false;
        this.seek(p.x, p.y, 30, 1.5, dt);
        if (this.stateT <= 0) { this.state = 'form'; this.stateT = 0.5; }
        break;
      case 'form':
        this.vx *= 0.8; this.vy *= 0.8;
        this.phased = false; this.contact = true;
        this.dir = angleTo(this.x, this.y, p.x, p.y);
        if (this.stateT <= 0) { this.state = 'lunge'; this.stateT = 0.4; Sound.sfx('dash'); }
        break;
      case 'lunge':
        this.vx = Math.cos(this.dir) * 175 * this.spd;
        this.vy = Math.sin(this.dir) * 175 * this.spd;
        if (Math.random() < 0.7) game.particles.push({ x: this.x, y: this.y, vx: 0, vy: 0, life: 0.3, max: 0.3, color: '#d1a8ff', size: 2 });
        if (this.stateT <= 0) { this.state = 'solid'; this.stateT = 1.1; }
        break;
      case 'solid':
        this.vx *= 0.85; this.vy *= 0.85;
        if (this.stateT <= 0) { this.state = 'phase'; this.stateT = rand(1.4, 2.2); }
        break;
    }
  }
  takeHit(b, game) { return this.phased ? 'pass' : super.takeHit(b, game); }
  draw(ctx, time) {
    if (this.state === 'form' && Math.floor(time * 24) % 2) {
      for (let i = 6; i < 26; i += 3) pxRect(ctx, this.x + Math.cos(this.dir) * i, this.y + Math.sin(this.dir) * i, 1, 1, '#ff2a8a');
    }
    super.draw(ctx, time);
  }
}

// Promoter (Halcyon Heights): a flying ad screen. Hypes nearby enemies (they
// move 40% faster) and showers the player with slow heart rings. Kill it first.
class Promoter extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 5, r: 5, score: 220, shards: 3, sprite: 'promoter', colors: ['#ff8fc8', '#ff2a8a', '#ffffff'] });
    this.cd = rand(1.5, 2.5);
    this.orbit = Math.random() < 0.5 ? 1 : -1;
  }
  think(dt, game) {
    const p = game.player;
    const a = angleTo(p.x, p.y, this.x, this.y) + 0.6 * this.orbit;
    this.seek(p.x + Math.cos(a) * 80, p.y + Math.sin(a) * 80, 30, 1.6, dt);
    for (const e of game.enemies) {
      if (e !== this && !e.isBoss && !(e instanceof Promoter) && dist2(e.x, e.y, this.x, this.y) < 48 * 48) e.hype = 0.3;
    }
    this.cd -= dt;
    if (this.cd <= 0) {
      this.cd = this.elite ? 2.2 : 3.2;
      const n = this.elite ? 10 : 7, off = rand(0, TAU);
      for (let i = 0; i < n; i++) game.fireEnemyBullet(this.x, this.y, off + (i / n) * TAU, 40, { color: '#ff8fc8' });
      Sound.sfx('enemyShot');
    }
  }
  draw(ctx, time, game) {
    if (Math.floor(time * 3 + this.seed) % 2) {
      ctx.globalAlpha = 0.12;
      pxRing(ctx, this.x, this.y, 48, '#ff8fc8');
      ctx.globalAlpha = 1;
    }
    super.draw(ctx, time);
  }
}

// Leech (Lethe Archive): latches a data tether onto the player and siphons
// shards like rent. Killing it returns everything it took, with interest.
class Leech extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 4, r: 4, score: 180, shards: 2, sprite: 'leech', colors: ['#39ff88', '#9a4dff', '#ff3344'] });
    this.tether = 0;
    this.acc = 0;
    this.stolen = 0;
  }
  think(dt, game) {
    const p = game.player;
    const d = dist(this.x, this.y, p.x, p.y);
    this.seek(p.x, p.y, d < 30 ? 10 : 30, 1.8, dt);
    if (d < 40 && !p.dead) {
      this.tether += dt;
      if (this.tether > 0.6) {
        this.acc += dt * (this.elite ? 6 : 4);
        while (this.acc >= 1) {
          this.acc -= 1;
          if (game.run.shards > 0) {
            game.run.shards--;
            this.stolen++;
            if (this.stolen % 3 === 1) game.texts.push({ x: p.x, y: p.y - 10, text: '-*', life: 0.5, max: 0.5, color: '#39ff88' });
            Sound.sfx('hover');
          }
        }
      }
    } else {
      this.tether = 0;
    }
  }
  die(game) {
    super.die(game);
    if (this.stolen) game.spawnShards(this.x, this.y, this.stolen + 2);
  }
  draw(ctx, time, game) {
    if (this.tether > 0.6 && game && game.player) {
      const p = game.player;
      const col = Math.floor(time * 12) % 2 ? '#39ff88' : '#9a4dff';
      pxLine(ctx, this.x, this.y, p.x, p.y, col);
      const k = (time * 2) % 1;
      pxRect(ctx, lerp(p.x, this.x, k) - 0.5, lerp(p.y, this.y, k) - 0.5, 2, 2, '#29f0ff');
    } else if (this.tether > 0 && Math.floor(time * 20) % 2) {
      pxRing(ctx, this.x, this.y, 7, '#39ff88');
    }
    super.draw(ctx, time);
  }
}

// Mindlink-entranced citizen. Harmless; bullets pass through. Dash through one
// to cut their link: it lowers SYSTEM LOAD and they wake up.
class Civilian {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.t = rand(0, 3);
    this.state = 'trance';
    this.retarget = 0;
    this.tx = x; this.ty = y;
    this.seed = Math.random() * 10;
    this.dead = false;
    this.r = 4;
    this.fade = 1;
  }
  update(dt) {
    this.t += dt;
    const A = ARENA;
    if (this.state === 'trance') {
      this.retarget -= dt;
      if (this.retarget <= 0) {
        this.retarget = rand(2, 4);
        this.tx = clamp(this.x + rand(-60, 60), A.x0 + 10, A.x1 - 10);
        this.ty = clamp(this.y + rand(-40, 40), A.y0 + 10, A.y1 - 10);
      }
      const a = angleTo(this.x, this.y, this.tx, this.ty);
      const sp = dist(this.x, this.y, this.tx, this.ty) > 3 ? 12 : 0;
      this.vx += (Math.cos(a) * sp - this.vx) * Math.min(1, dt * 2);
      this.vy += (Math.sin(a) * sp - this.vy) * Math.min(1, dt * 2);
    } else {
      // walk to the nearest edge and leave
      const ex = this.x < A.cx ? A.x0 - 10 : A.x1 + 10;
      const a = angleTo(this.x, this.y, ex, this.y + 10);
      this.vx = Math.cos(a) * 26; this.vy = Math.sin(a) * 26;
      if (this.t > 1.2) this.fade -= dt * 0.6;
      if (this.fade <= 0) this.dead = true;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.state === 'trance') {
      this.x = clamp(this.x, A.x0 + 6, A.x1 - 6);
      this.y = clamp(this.y, A.y0 + 6, A.y1 - 6);
    }
  }
  free() { this.state = 'free'; this.t = 0; }
  draw(ctx, time) {
    const spr = SPR.civilian;
    const bob = Math.floor(this.t * 4) % 2;
    ctx.globalAlpha = clamp(this.fade, 0, 1) * (this.state === 'trance' ? 0.85 : 1);
    drawSprite(ctx, spr, this.x, this.y - bob * 0.5, false);
    const ox = Math.round(this.x - spr.w / 2), oy = Math.round(this.y - bob * 0.5 - spr.h / 2);
    if (this.state === 'trance') {
      if (Math.floor(time * 4 + this.seed) % 4 === 0) pxRect(ctx, ox + 2, oy + 2, 3, 1, '#ffffff');
      // feed icon floating overhead
      if (Math.floor(time * 2 + this.seed) % 2) drawHeart(ctx, this.x, oy - 4, '#ff8fc8');
    } else {
      pxRect(ctx, ox + 2, oy + 2, 3, 1, '#c98a6c');
      pxRect(ctx, ox + 2, oy + 2, 1, 1, '#0b0b1a');
      pxRect(ctx, ox + 4, oy + 2, 1, 1, '#0b0b1a');
    }
    ctx.globalAlpha = 1;
  }
}

const ENEMY_TYPES = {
  promoter: Promoter,
  leech: Leech,
  drone: Drone,
  charger: Charger,
  turret: Turret,
  virus: Virus,
  sniper: Sniper,
  shield: ShieldBot,
  sentinel: Sentinel,
  wraith: Wraith,
};
const ELITE_AFFIXES = ['volatile', 'overclock', 'armored'];
const AFFIX_COLOR = { volatile: '#ff8a1f', overclock: '#ffe14d', armored: '#9aa6c8' };
