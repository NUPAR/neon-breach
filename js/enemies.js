'use strict';
// ---------------------------------------------------------------------------
// Regular enemies (+ elite variants with a chromatic glitch outline).
// Speeds are in design units (x K when applied); distances are world pixels.
// Every enemy acts on `this.tg`: usually the player, but the relay or escorted
// citizens can draw fire, and hijacked enemies hunt their former friends.
// ---------------------------------------------------------------------------

// distance from (x,y) along an angle until the map edge or the first solid
function rayLength(x, y, ang, solids = true) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const tx = c > 1e-6 ? (ARENA.x1 - x) / c : c < -1e-6 ? (ARENA.x0 - x) / c : Infinity;
  const ty = s > 1e-6 ? (ARENA.y1 - y) / s : s < -1e-6 ? (ARENA.y0 - y) / s : Infinity;
  let L_ = Math.max(0, Math.min(tx, ty));
  if (solids && World.solids.length) for (let d = 8; d < L_; d += 6) if (World.at(x + c * d, y + 6 + s * d, 1)) { L_ = d; break; }
  return L_;
}

const NOBODY = { x: 0, y: 0, vx: 0, vy: 0, dead: true };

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
    this.human = o.human || null;
    this.hover = o.hover || 0;     // flying height (visual)
    this.sh = o.sh || o.r;         // shadow size
    this.seed = Math.random() * 100;
    this.spd = 1;
    this.elite = false; this.affix = null;
    this.phased = false;           // phased enemies can't be hit or targeted
    this.bombT = 0; this.freezeT = 0; this.burnT = 0; this.slowT = 0; this.hackT = 0; this.hype = 0; this.allyT = 0;
    this.ally = false;
    this.los = true; this.losT = rand(0, 0.2);
    this.walkT = rand(0, 4); this.look = Math.PI / 2;
    this.tg = NOBODY;
  }

  scaleHp(m) { this.hp = this.maxHp = this.maxHp * m; return this; }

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

  pickTarget(game) {
    if (this.ally) {
      let best = null, bd = 1e9;
      for (const e of game.enemies) { if (e === this || e.dead || e.ally || e.phased || e.invuln) continue; const d = dist2(this.x, this.y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
      return best || game.player;
    }
    const o = game.obj && !game.obj.done && game.obj.lure ? game.obj.lure(this, game) : null;
    return o || game.player;
  }

  update(dt, game) {
    this.t += dt;
    this.flash -= dt; this.hype -= dt; this.hackT -= dt;
    if (this.bombT > 0 && (this.bombT -= dt) <= 0) { this.bombT = 0; game.logicBomb(this); }
    if (this.burnT > 0) this.burning(dt, game);
    if (this.dead) return;
    if (this.ally && (this.allyT -= dt) <= 0) return this.selfDestruct(game);
    if (this.slowT > 0) { this.slowT -= dt; dt *= 0.5; }
    if (this.freezeT > 0) { this.freezeT -= dt; this.vx *= 0.8; this.vy *= 0.8; } else {
      if ((this.losT -= dt) <= 0) {
        this.losT = 0.16;
        this.tg = this.pickTarget(game);
        this.los = !World.blocked(this.x, this.y, this.tg.x, this.tg.y);
      }
      this.think(dt, game);
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
    const sp = Math.hypot(this.vx, this.vy);
    if (sp > 8) this.walkT += dt * clamp(sp / 9, 2, 10);
    this.bumped = false;
    if (!this.phased && World.solids.length) World.push(this, Math.min(this.r, 10));
    this.keepInArena();
  }

  burning(dt, game) {
    this.burnT -= dt;
    this.burnTick = (this.burnTick || 0) - dt;
    if (Math.random() < 0.5) game.particles.push({ x: this.x + rand(-this.r, this.r), y: this.y - rand(0, this.r), vx: 0, vy: rand(-50, -20), life: 0.4, max: 0.4, color: pick(['#ff8a1f', '#ffe14d', '#ff3344']), size: 3 });
    if (this.burnTick > 0) return;
    this.burnTick = 0.25;
    this.hurt(0.62 * game.playerDamage() * (1 + game.stats.hackVuln * 0.5), game, true);
    if (this.burnSpread > 0 && Math.random() < 0.3) {
      for (const e of game.enemies) if (e !== this && !e.dead && !e.ally && !(e.burnT > 0) && dist2(e.x, e.y, this.x, this.y) < 52 * 52) { e.burnT = this.burnT > 0.5 ? 2.4 : 1.5; e.hackT = e.burnT; e.burnSpread = 0; this.burnSpread--; break; }
    }
  }

  selfDestruct(game) {
    this.dead = true;
    game.derez(this.x, this.y, this.still(), 1.4);
    game.blast(this.x, this.y, 46, 5 * game.playerDamage(), ['#39ff88', '#b0ffcf', '#ffffff'], this);
    game.onEnemyKilled(this);
  }

  think() {}

  keepInArena() {
    this.x = clamp(this.x, ARENA.x0 + this.r, ARENA.x1 - this.r);
    this.y = clamp(this.y, ARENA.y0 + this.r * 0.6, ARENA.y1 - this.r - 2);
  }

  seek(tx, ty, speed, accel, dt) {
    const a = angleTo(this.x, this.y, tx, ty);
    const k = Math.min(1, accel * dt);
    speed *= K * this.spd * (this.hype > 0 ? 1.4 : 1);
    this.vx += (Math.cos(a) * speed - this.vx) * k;
    this.vy += (Math.sin(a) * speed - this.vy) * k;
  }

  // head for the target; walks around cover when it is out of sight
  chase(ox, oy, speed, accel, dt) {
    const tg = this.tg;
    if (this.los || !World.solids.length) return this.seek(tg.x + ox, tg.y + oy, speed, accel, dt);
    const f = tg === Game.player ? World.flow : tg.flow;
    const s = f && World.step(f, this.x, this.y);
    if (s) this.seek(s.x, s.y, speed, accel * 1.6, dt); else this.seek(tg.x, tg.y, speed, accel, dt);
  }

  // hijacked enemies fire player bullets
  shoot(game, x, y, ang, speed, opts = {}) {
    if (this.ally) { const sp = speed * K * 1.5; game.pBullets.push(makeShot({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, dmg: 1.6 * game.playerDamage(), kind: 'ally', life: 2 })); } else game.fireEnemyBullet(x, y, ang, speed, opts);
  }

  knock(ux, uy, f) {
    if (this.heavy || this.isBoss) return;
    this.vx += ux * f; this.vy += uy * f;
  }

  // a player bullet touched us; returns 'hit', 'blocked' or 'pass'
  takeHit(b, game) { this.hurt(b.dmg, game); return 'hit'; }

  hurt(d, game, quiet) {
    if (this.dead) return;
    if (this.hackT > 0) d *= 1 + game.stats.hackVuln;
    this.hp -= d;
    this.flash = 0.06;
    if (this.hp <= 0) { this.dead = true; this.die(game); } else if (!quiet) Sound.sfx('hit');
  }

  still() { return this.human ? humanSet(this.human)[0][0] : still(SPR[this.sprite]); }

  die(game) {
    game.derez(this.x, this.y - this.hover, this.still(), this.elite ? 1.6 : 1);
    game.explode(this.x, this.y - this.hover, this.colors, this.elite ? 18 : 9, this.elite ? 1.5 : 0.9);
    World.debris(this.x, this.y + 8, this.colors, this.elite ? 10 : 5);
    game.addScore(this.score, this.x, this.y);
    if (!this.ally) game.onEnemyKilled(this);
    if (this.affix === 'volatile' && !this.ally) for (let i = 0; i < 10; i++) game.fireEnemyBullet(this.x, this.y, (i / 10) * TAU + this.t, 55, { color: '#ff8a1f' });
    Sound.sfx('explode');
  }

  get sortY() { return this.y + GO; }

  frame(time) {
    if (this.human) {
      const f = facing(this.look);
      this._flip = f.flip;
      return humanSet(this.human)[f.dir][Math.hypot(this.vx, this.vy) > 8 && this.freezeT <= 0 ? Math.floor(this.walkT) % 4 : 0];
    }
    const a = SPR[this.sprite];
    this._flip = false;
    return Array.isArray(a) ? a[this.freezeT > 0 ? 0 : Math.floor(time * 9 + this.seed) % a.length] : a;
  }

  drawBody(ctx, x, y, flash, time) {
    const spr = this.frame(time), s = this._flip ? spr.flipped : spr;
    y -= this.hover + (this.hover ? Math.sin(time * 4 + this.seed) * 2 : 0) + (this.human ? 7 : 0);
    const ox = Math.round(x - s.w / 2), oy = Math.round(y - s.h / 2);
    if (this.phased) {
      ctx.globalAlpha = 0.22 + (Math.random() < 0.1 ? 0.3 : 0);
      ctx.drawImage(s.img, ox + (Math.random() < 0.15 ? randInt(-3, 3) : 0), oy);
      ctx.globalAlpha = 1;
      return;
    }
    if (this.elite) { const j = Math.floor(time * 14 + this.seed) % 3 - 1; ctx.drawImage(s.tintM, ox - 2 + j, oy); ctx.drawImage(s.tintC, ox + 2 - j, oy + (j ? 1 : 0)); }
    if (this.ally) { ctx.drawImage(s.tint('#39ff88'), ox - 1, oy); ctx.drawImage(s.tint('#39ff88'), ox + 1, oy); ctx.drawImage(s.tint('#39ff88'), ox, oy - 1); }
    ctx.drawImage(flash ? s.flash : s.img, ox, oy);
    if (this.freezeT > 0) { ctx.globalAlpha = 0.5; ctx.drawImage(s.tint('#a8fbff'), ox, oy); ctx.globalAlpha = 1; }
  }

  shadow(ctx) { if (!this.phased) drawShadow(ctx, this.x, this.y + (this.human ? 11 : this.sh * 0.8 + 1), this.sh, this.sh * 0.36, this.hover ? 0.3 : 0.45); }

  draw(ctx, time) { this.shadow(ctx); this.drawBody(ctx, this.x, this.y, this.flash > 0, time); }

  // status overlays (health, quickhacks, hype); drawn above the lighting
  drawStatus(ctx, time) {
    const top = this.y - this.hover - (this.human ? 30 : this.r + 10);
    if (this.hype > 0 && Math.floor(time * 6 + this.seed) % 3 === 0) drawHeart(ctx, this.x, top - 4, '#ff8fc8');
    if (this.bombT > 0) {
      if (Math.floor(time * 18) % 2) pxRing(ctx, this.x, this.y - this.hover, 7 + Math.round((1 - this.bombT / 1.2) * 9), '#d1a8ff');
      drawText(ctx, '!', this.x - 2, top - 10, '#d1a8ff', 2);
    }
    if (this.freezeT > 0) { const k = Math.min(1, this.freezeT / 3); pxRect(ctx, this.x - 8, top, Math.round(16 * k), 1, '#a8fbff'); } else if (this.ally) { const k = this.allyT / 9; pxRect(ctx, this.x - 9, top - 1, 18, 3, '#07050f'); pxRect(ctx, this.x - 8, top, Math.round(16 * clamp(k, 0, 1)), 1, '#39ff88'); }
    if (this.hp < this.maxHp && !this.ally && (this.elite || this.maxHp > 6)) {
      const w = this.elite ? 22 : 14;
      pxRect(ctx, this.x - w / 2 - 1, top - 5, w + 2, 4, '#07050f');
      pxRect(ctx, this.x - w / 2, top - 4, Math.max(1, Math.round(w * this.hp / this.maxHp)), 2, this.elite ? AFFIX_COLOR[this.affix] || '#ff2a8a' : '#ff3344');
    }
  }
}

// --- machines -------------------------------------------------------------------

// Chases with a little wobble. From sector 2 on, drones are armed.
class Drone extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 2, r: 8, sh: 7, hover: 8, score: 100, shards: 1, sprite: 'drone', colors: ['#ff3344', '#ffe14d', '#ff2a8a'] });
    this.shotCd = rand(1.6, 3.4);
  }
  think(dt, game) {
    const p = this.tg, perp = angleTo(this.x, this.y, p.x, p.y) + Math.PI / 2, wob = Math.sin(this.t * 4 + this.seed) * 34;
    this.chase(Math.cos(perp) * wob, Math.sin(perp) * wob, 50, 3, dt);
    if ((game.stageIndex >= 1 || this.ally) && (this.shotCd -= dt) <= 0) {
      this.shotCd = rand(2.4, 3.8) / (this.affix === 'overclock' ? 1.6 : 1) / (this.ally ? 3 : 1);
      if (this.los) { this.shoot(game, this.x, this.y, angleTo(this.x, this.y, p.x, p.y), 64, { color: '#ff3344' }); Sound.sfx('enemyShot'); }
    }
  }
}

// Creeps closer, winds up, then dashes in a straight line.
class Charger extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 4, r: 10, score: 150, shards: 2, sprite: 'charger', colors: ['#ff8a1f', '#ffe14d', '#3a2a20'] });
    this.state = 'approach'; this.stateT = rand(0.8, 1.6); this.dir = 0;
  }
  think(dt, game) {
    const p = this.tg;
    this.stateT -= dt;
    switch (this.state) {
      case 'approach':
        this.chase(0, 0, 36, 2.4, dt);
        if (this.stateT <= 0 && this.los && dist2(this.x, this.y, p.x, p.y) < 190 * 190) { this.state = 'windup'; this.stateT = 0.6; }
        break;
      case 'windup':
        this.vx *= 0.85; this.vy *= 0.85;
        this.dir = angleTo(this.x, this.y, p.x, p.y);
        if (this.stateT <= 0) { this.state = 'dash'; this.stateT = 0.55; this.hitWall = false; }
        break;
      case 'dash': {
        const sp = 205 * K * this.spd;
        this.vx = Math.cos(this.dir) * sp; this.vy = Math.sin(this.dir) * sp;
        const s = World.at(this.x + Math.cos(this.dir) * (this.r + 5), this.y + 6 + Math.sin(this.dir) * (this.r + 5), 3);
        const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
        const wall = s || nx <= ARENA.x0 + this.r || nx >= ARENA.x1 - this.r || ny <= ARENA.y0 + this.r || ny >= ARENA.y1 - this.r;
        if (this.stateT <= 0 || wall) {
          if (s) World.hitSolid(s, 12, game);
          this.state = 'recover'; this.stateT = wall ? 1.3 : 0.7;      // slamming a wall leaves it dizzy
          if (wall) { this.vx *= -0.2; this.vy *= -0.2; Sound.sfx('crate'); game.sparks(this.x, this.y, '#ffe14d', 6); if (dist2(this.x, this.y, game.player.x, game.player.y) < 160 * 160) game.addShake(2); } else this.vx = this.vy = 0;
        } else if (Math.random() < 0.8) game.particles.push({ x: this.x, y: this.y + 6, vx: 0, vy: 0, life: 0.3, max: 0.3, color: '#ff8a1f', size: 3 });
        break;
      }
      case 'recover':
        this.vx *= 0.85; this.vy *= 0.85;
        if (this.stateT <= 0) { this.state = 'approach'; this.stateT = rand(0.8, 1.6); }
        break;
    }
  }
  draw(ctx, time) {
    const w = this.state === 'windup' && this.freezeT <= 0;
    this.shadow(ctx);
    if (w) { const n = Math.min(rayLength(this.x, this.y, this.dir), 120); for (let i = 14; i < n; i += 7) pxRect(ctx, this.x + Math.cos(this.dir) * i, this.y + 4 + Math.sin(this.dir) * i, 3, 2, Math.floor(time * 20 - i * 0.1) % 2 ? '#ffe14d' : '#ff8a1f'); }
    this.drawBody(ctx, this.x + (w ? rand(-1.5, 1.5) : 0), this.y, this.flash > 0 || (w && Math.floor(time * 20) % 2 === 0), time);
  }
}

// Stationary gun platform that fires aimed 3-way volleys.
class Turret extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 8, r: 11, score: 200, shards: 3, sprite: 'turret', colors: ['#5a6488', '#ff3344', '#9aa6c8'] });
    this.aim = 0; this.cd = rand(1.2, 2); this.heavy = true;
  }
  think(dt, game) {
    const p = this.tg;
    this.vx = this.vy = 0;
    this.aim = rotateTowards(this.aim, angleTo(this.x, this.y, p.x, p.y), 2.4 * dt);
    if (!this.los && !this.ally) { this.cd = Math.max(this.cd, 0.5); return; }
    if ((this.cd -= dt) <= 0) {
      this.cd = (this.elite ? 1.5 : 2.1) / (this.ally ? 2.4 : 1);
      for (const off of this.elite ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.22, 0, 0.22]) this.shoot(game, this.x + Math.cos(this.aim) * 14, this.y - 4 + Math.sin(this.aim) * 14, this.aim + off, 76);
      Sound.sfx('enemyShot');
    }
  }
  draw(ctx, time) {
    super.draw(ctx, time);
    drawSprite(ctx, SPR.barrel.rot(this.aim), this.x + Math.cos(this.aim) * 7, this.y - 5 + Math.sin(this.aim) * 7, this.flash > 0 || (this.cd < 0.25 && Math.floor(time * 24) % 2 === 0));
  }
}

// Wobbles toward the player; splits into two minis on death.
class Virus extends Enemy {
  constructor(x, y, mini = false) {
    super(x, y, mini
      ? { hp: 1, r: 5, hover: 3, score: 40, shards: 0.4, sprite: 'miniVirus', colors: ['#39ff88', '#b0ffcf'] }
      : { hp: 3, r: 9, hover: 4, score: 120, shards: 1, sprite: 'virus', colors: ['#39ff88', '#b0ffcf', '#1a6a3a'] });
    this.mini = mini;
  }
  think(dt) {
    const a = this.t * 3 + this.seed, w = this.los ? 40 : 0;
    this.chase(Math.cos(a) * w, Math.sin(a) * w, this.mini ? 64 : 40, 2.5, dt);
  }
  die(game) {
    super.die(game);
    if (this.mini) return;
    for (let i = 0; i < (this.elite ? 4 : 2); i++) {
      const m = new Virus(this.x, this.y, true).scaleHp(game.threat), a = rand(0, TAU);
      m.vx = Math.cos(a) * 150; m.vy = Math.sin(a) * 150; m.ally = this.ally; m.allyT = this.allyT;
      game.enemies.push(m);
    }
  }
}

// Heals wounded machines with a green beam. Always kill (or hijack) it first.
class Mender extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 4, r: 9, hover: 10, score: 260, shards: 3, sprite: 'mender', colors: ['#39ff88', '#ffffff', '#5a6488'] });
    this.pt = null;
  }
  think(dt, game) {
    const p = game.player;
    if (this.ally) { this.seek(p.x + 26, p.y - 24, 70, 3, dt); if ((this.healT = (this.healT || 3) - dt) <= 0) { this.healT = 99; if (p.hp < game.stats.maxHp) { p.hp++; Sound.sfx('heal'); game.texts.push({ x: p.x, y: p.y - 26, text: '+1 HP', life: 1, max: 1, color: '#39ff88' }); } } return; }
    this.pt = null;
    let worst = 0.98;
    for (const e of game.enemies) if (e !== this && !e.dead && !e.ally && !e.isBoss && !(e instanceof Mender) && dist2(e.x, e.y, this.x, this.y) < 130 * 130 && e.hp / e.maxHp < worst) { worst = e.hp / e.maxHp; this.pt = e; }
    if (this.pt) { this.pt.hp = Math.min(this.pt.maxHp, this.pt.hp + this.pt.maxHp * 0.16 * dt); this.seek(this.pt.x, this.pt.y - 40, 40, 2, dt); if (Math.random() < 0.3) game.particles.push({ x: this.pt.x + rand(-8, 8), y: this.pt.y, vx: 0, vy: -30, life: 0.4, max: 0.4, color: '#39ff88', size: 2 }); } else {
      let n = null, bd = 1e9;
      for (const e of game.enemies) { if (e === this || e.dead || e.ally || e instanceof Mender) continue; const d = dist2(e.x, e.y, this.x, this.y); if (d < bd) { bd = d; n = e; } }
      const a = angleTo(p.x, p.y, this.x, this.y);
      if (n && dist2(this.x, this.y, p.x, p.y) > 120 * 120) this.seek(n.x + 30, n.y - 30, 36, 2, dt); else if (this.los) this.seek(p.x + Math.cos(a) * 190, p.y + Math.sin(a) * 190, 46, 2, dt); else this.chase(0, 0, 30, 2, dt);
    }
  }
  draw(ctx, time) {
    if (this.pt && !this.pt.dead) for (let i = 0; i < 1; i += 0.06) if ((i * 16 + time * 20 | 0) % 3) pxRect(ctx, lerp(this.x, this.pt.x, i), lerp(this.y - 10, this.pt.y - 6, i) + Math.sin(i * 12 + time * 12) * 3, 2, 2, i % 0.12 < 0.06 ? '#39ff88' : '#b0ffcf');
    super.draw(ctx, time);
  }
}

// Lobs shells over cover: keeps the player from camping behind a wall.
class Mortar extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 6, r: 11, score: 240, shards: 3, sprite: 'mortar', colors: ['#ff8a1f', '#5a6488', '#ffe14d'] });
    this.cd = rand(1.5, 2.5); this.heavy = true;
  }
  think(dt, game) {
    const p = this.tg, d = dist(this.x, this.y, p.x, p.y);
    if (d > 250) this.chase(0, 0, 24, 2, dt); else if (d < 100 && this.los) { const a = angleTo(p.x, p.y, this.x, this.y); this.seek(this.x + Math.cos(a) * 40, this.y + Math.sin(a) * 40, 22, 2, dt); } else { this.vx *= 0.9; this.vy *= 0.9; }
    if ((this.cd -= dt) <= 0 && d < 300) {
      this.cd = this.elite ? 1.7 : 2.7;
      const n = this.elite ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const tx = p.x + (p.vx || 0) * 0.2 + rand(-18, 18) * (i ? 3 : 1), ty = p.y + rand(-14, 14) * (i ? 3 : 1);
        if (this.ally) { this.shoot(game, this.x, this.y, angleTo(this.x, this.y, tx, ty), 110); continue; }
        game.lob(this.x, this.y - 8, tx, ty, 1.05 + i * 0.12, 26);
      }
      Sound.sfx('smart');
      this.flash = 0.05;
    }
  }
}

// --- people in armour ---------------------------------------------------------------

// Nexus security: strafes, fires short bursts, falls back when pressed.
class Trooper extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 4, r: 9, score: 170, shards: 2, human: 'trooper', colors: ['#5a6488', '#ff3344', '#2a2f4a'] });
    this.cd = rand(0.8, 1.8); this.burst = 0; this.strafe = Math.random() < 0.5 ? 1 : -1; this.aim = 0;
  }
  think(dt, game) {
    const p = this.tg, d = dist(this.x, this.y, p.x, p.y), toP = angleTo(this.x, this.y, p.x, p.y);
    this.aim = this.look = rotateTowards(this.look, this.los ? toP : Math.atan2(this.vy, this.vx), 7 * dt);
    if (this.burst > 0) {
      this.vx *= 0.8; this.vy *= 0.8;
      if ((this.shotT -= dt) <= 0) {
        this.shotT = 0.13; this.burst--;
        this.shoot(game, this.x + Math.cos(toP) * 14, this.y - 2 + Math.sin(toP) * 10, toP + rand(-0.08, 0.08), 104, { color: '#ff5a3a' });
        this.muz = 0.05;
        Sound.sfx('enemyShot');
      }
      return;
    }
    if (!this.los) this.chase(0, 0, 42, 3, dt);
    else {
      let a = toP + (Math.PI / 2) * this.strafe;
      if (d < 90) a = toP + Math.PI; else if (d > 190) a = toP;
      this.seek(this.x + Math.cos(a) * 30, this.y + Math.sin(a) * 30, 38, 3, dt);
      if (this.bumped || Math.random() < dt * 0.5) this.strafe *= -1;
      if ((this.cd -= dt) <= 0 && d < 280) { this.cd = rand(1.6, 2.6); this.burst = this.elite ? 6 : 3; this.shotT = 0.22; this.flash = 0.05; }
    }
  }
  draw(ctx, time) {
    const gun = SPR.wPulse.rot(this.aim), c = Math.cos(this.aim), s = Math.sin(this.aim), back = facing(this.look).dir === 2;
    this.shadow(ctx);
    if (back) drawSprite(ctx, gun, this.x + c * 9, this.y - 1 + s * 7);
    this.drawBody(ctx, this.x, this.y, this.flash > 0, time);
    if (!back) drawSprite(ctx, gun, this.x + c * 9, this.y - 1 + s * 7);
    if (this.muz > 0) { this.muz -= 1 / 60; pxCircle(ctx, this.x + c * 20, this.y - 1 + s * 16, 3, '#ffe14d'); }
  }
}

// Keeps its distance, paints the player with a laser, then fires a fast shot.
class Sniper extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 3, r: 9, score: 200, shards: 2, human: 'sniper', colors: ['#9a4dff', '#d1a8ff', '#ffffff'] });
    this.state = 'move'; this.stateT = rand(1.2, 2.2); this.aim = 0; this.strafe = Math.random() < 0.5 ? 1 : -1;
  }
  think(dt, game) {
    const p = this.tg, d = dist(this.x, this.y, p.x, p.y), toP = angleTo(this.x, this.y, p.x, p.y);
    this.stateT -= dt;
    if (this.state === 'move') {
      if (!this.los) { this.chase(0, 0, 40, 3, dt); this.stateT = Math.max(this.stateT, 0.4); } else {
        let a = toP + (Math.PI / 2) * this.strafe;
        if (d < 150) a = toP + Math.PI; else if (d > 260) a = toP;
        this.seek(this.x + Math.cos(a) * 30, this.y + Math.sin(a) * 30, 40, 2, dt);
        if (this.bumped || Math.random() < dt * 0.5) this.strafe *= -1;
      }
      this.look = this.los ? toP : Math.atan2(this.vy, this.vx);
      if (this.stateT <= 0) { this.state = 'aim'; this.stateT = 0.95; this.aim = toP; Sound.sfx('lock'); }
    } else {
      this.vx *= 0.85; this.vy *= 0.85;
      if (this.stateT > 0.32) this.aim = rotateTowards(this.aim, toP, 5 * dt);
      this.look = this.aim;
      if (this.stateT <= 0) {
        for (const o of this.elite ? [0, -0.25, 0.25] : [0]) this.shoot(game, this.x + Math.cos(this.aim) * 14, this.y - 2 + Math.sin(this.aim) * 12, this.aim + o, 185, { kind: 'fast', r: 3 });
        Sound.sfx('laser');
        this.state = 'move'; this.stateT = rand(1.6, 2.4);
      }
    }
  }
  draw(ctx, time) {
    const c = Math.cos(this.aim), s = Math.sin(this.aim);
    super.draw(ctx, time);
    drawSprite(ctx, SPR.wRail.rot(this.state === 'aim' ? this.aim : this.look), this.x + Math.cos(this.state === 'aim' ? this.aim : this.look) * 8, this.y - 1 + Math.sin(this.state === 'aim' ? this.aim : this.look) * 7);
    if (this.state === 'aim' && this.freezeT <= 0) {
      const locked = this.stateT <= 0.32;
      if (!locked || Math.floor(time * 24) % 2 === 0) { const n = rayLength(this.x, this.y, this.aim); for (let i = 22; i < n; i += locked ? 2 : 6) pxRect(ctx, this.x + c * i, this.y - 2 + s * i, 2, locked ? 2 : 1, locked ? '#ff3344' : '#9a4dff'); }
    }
  }
}

// Slow tank with a frontal shield. Flank it, freeze it, or use the rail.
class ShieldBot extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 8, r: 11, sh: 10, score: 250, shards: 3, human: 'shield', colors: ['#5a6488', '#9aa6c8', '#29f0ff'] });
    this.facing = Math.PI / 2; this.blockFlash = 0; this.arc = 1.05; this.bashT = 2;
  }
  think(dt, game) {
    const p = this.tg, toP = angleTo(this.x, this.y, p.x, p.y), d = dist(this.x, this.y, p.x, p.y);
    this.blockFlash -= dt; this.bashT -= dt;
    this.facing = rotateTowards(this.facing, this.los ? toP : Math.atan2(this.vy, this.vx), 1.4 * dt);
    this.look = this.facing;
    if (this.bash > 0) { this.bash -= dt; this.vx = Math.cos(this.facing) * 230; this.vy = Math.sin(this.facing) * 230; if (this.bash <= 0) this.vx = this.vy = 0; return; }
    if (this.los && d < 70 && this.bashT <= 0) { this.bashT = 3; this.bash = 0.22; Sound.sfx('dash'); return; }
    this.chase(0, 0, 25, 1.8, dt);
  }
  takeHit(b, game) {
    const a = angleTo(this.x, this.y, b.x, b.y);
    if (this.freezeT <= 0 && !this.ally && b.kind !== 'rail' && b.kind !== 'zero' && Math.abs(angleDiff(this.facing, a)) < this.arc) {
      this.blockFlash = 0.08;
      Sound.sfx('block');
      for (let i = 0; i < 3; i++) { const sa = a + rand(-0.8, 0.8); game.particles.push({ x: b.x, y: b.y, vx: Math.cos(sa) * 110, vy: Math.sin(sa) * 110, life: 0.2, max: 0.2, color: '#a8fbff', size: 2 }); }
      return 'blocked';
    }
    return super.takeHit(b, game);
  }
  draw(ctx, time) {
    const x = this.x + Math.cos(this.facing) * 11, y = this.y - 1 + Math.sin(this.facing) * 8, plate = SPR.shieldPlate.rot(this.facing);
    const back = Math.sin(this.facing) < -0.3;
    this.shadow(ctx);
    if (back) drawSprite(ctx, plate, x, y, this.blockFlash > 0);
    this.drawBody(ctx, this.x, this.y, this.flash > 0, time);
    if (!back) drawSprite(ctx, plate, x, y, this.blockFlash > 0);
  }
}

// --- creatures of the network -----------------------------------------------------------

// Blinks next to the player, then fires a ring.
class Sentinel extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 6, r: 10, hover: 6, score: 260, shards: 3, sprite: 'sentinel', colors: ['#29f0ff', '#a8fbff', '#1d6bff', '#ffffff'] });
    this.state = 'drift'; this.stateT = rand(1.5, 2.8);
  }
  think(dt, game) {
    const p = this.tg;
    this.stateT -= dt;
    if (this.state === 'drift') {
      const a = this.t + this.seed;
      this.chase(Math.cos(a) * 96, Math.sin(a) * 96, 30, 1.5, dt);
      if (this.stateT <= 0) { this.state = 'out'; this.stateT = 0.3; this.phased = true; Sound.sfx('glitch'); }
    } else if (this.state === 'out') {
      this.vx = this.vy = 0;
      if (this.stateT <= 0) { const s = World.freeSpot(p.x, p.y, 80, 150); this.x = s.x; this.y = s.y; this.state = 'in'; this.stateT = 0.5; }
    } else if (this.stateT <= 0) {
      this.phased = false;
      const n = this.elite ? 14 : 9, off = rand(0, TAU);
      for (let i = 0; i < n; i++) this.shoot(game, this.x, this.y - 4, off + (i / n) * TAU, 58, { color: '#29f0ff' });
      Sound.sfx('enemyShot');
      this.state = 'drift'; this.stateT = rand(2.4, 3.4);
    }
  }
  takeHit(b, game) { return this.phased ? 'pass' : super.takeHit(b, game); }
  draw(ctx, time) { if (this.state === 'in' && Math.floor(time * 20) % 2) pxRing(ctx, this.x, this.y - 6, 8 + this.stateT * 34, '#29f0ff'); super.draw(ctx, time); }
}

// Drifts phased through walls, materialises and lunges.
class Wraith extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 5, r: 9, hover: 4, score: 240, shards: 3, sprite: 'wraith', colors: ['#9a4dff', '#d1a8ff', '#ff2a8a'] });
    this.state = 'phase'; this.stateT = rand(1.2, 2); this.phased = true; this.dir = 0; this.contact = false;
  }
  think(dt, game) {
    const p = this.tg;
    this.stateT -= dt;
    switch (this.state) {
      case 'phase':
        this.phased = true; this.contact = false;
        this.seek(p.x, p.y, 42, 1.5, dt);
        if (this.stateT <= 0 && dist2(this.x, this.y, p.x, p.y) < 170 * 170 && !World.at(this.x, this.y + GO, 9)) { this.state = 'form'; this.stateT = 0.55; Sound.sfx('charge'); }
        break;
      case 'form':
        this.vx *= 0.8; this.vy *= 0.8;
        this.phased = false; this.contact = true;
        this.dir = angleTo(this.x, this.y, p.x, p.y);
        if (this.stateT <= 0) { this.state = 'lunge'; this.stateT = 0.42; Sound.sfx('dash'); }
        break;
      case 'lunge':
        this.vx = Math.cos(this.dir) * 178 * K * this.spd; this.vy = Math.sin(this.dir) * 178 * K * this.spd;
        if (Math.random() < 0.9) game.particles.push({ x: this.x, y: this.y - 4, vx: 0, vy: 0, life: 0.35, max: 0.35, color: '#d1a8ff', size: 3 });
        if (this.stateT <= 0 || this.bumped) { this.state = 'solid'; this.stateT = 1.1; }
        break;
      case 'solid':
        this.vx *= 0.85; this.vy *= 0.85;
        if (this.stateT <= 0) { this.state = 'phase'; this.stateT = rand(1.4, 2.2); }
        break;
    }
  }
  takeHit(b, game) { return this.phased ? 'pass' : super.takeHit(b, game); }
  draw(ctx, time) {
    if (this.state === 'form' && Math.floor(time * 24) % 2) for (let i = 12; i < 90; i += 6) pxRect(ctx, this.x + Math.cos(this.dir) * i, this.y + Math.sin(this.dir) * i, 2, 2, '#ff2a8a');
    super.draw(ctx, time);
  }
}

// Halcyon Heights: a flying ad screen. Hypes nearby enemies (40% faster) and
// showers the player with slow heart rings. Kill it first.
class Promoter extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 5, r: 10, hover: 12, score: 220, shards: 3, sprite: 'promoter', colors: ['#ff8fc8', '#ff2a8a', '#ffffff'] });
    this.cd = rand(1.5, 2.5); this.orbit = Math.random() < 0.5 ? 1 : -1;
  }
  think(dt, game) {
    const p = this.tg, a = angleTo(p.x, p.y, this.x, this.y) + 0.6 * this.orbit;
    if (this.los) this.seek(p.x + Math.cos(a) * 130, p.y + Math.sin(a) * 110, 34, 1.6, dt); else this.chase(0, 0, 38, 2, dt);
    if (this.bumped) this.orbit *= -1;
    if (!this.ally) for (const e of game.enemies) if (e !== this && !e.isBoss && !(e instanceof Promoter) && dist2(e.x, e.y, this.x, this.y) < 78 * 78) e.hype = 0.3;
    if ((this.cd -= dt) <= 0) {
      this.cd = this.elite ? 2.2 : 3.1;
      const n = this.elite ? 10 : 7, off = rand(0, TAU);
      for (let i = 0; i < n; i++) this.shoot(game, this.x, this.y - 6, off + (i / n) * TAU, 42, { color: '#ff8fc8', kind: 'heart' });
      Sound.sfx('enemyShot');
    }
  }
  draw(ctx, time) {
    if (!this.ally) { ctx.globalAlpha = 0.3; pxRing(ctx, this.x, this.y, 40 + (time * 30 + this.seed) % 38, '#ff8fc8'); ctx.globalAlpha = 1; }
    super.draw(ctx, time);
  }
}

// Lethe Archive: latches a tether onto the player and siphons shards like rent.
// Killing it returns everything it took, with interest.
class Leech extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 4, r: 9, hover: 3, score: 180, shards: 2, sprite: 'leech', colors: ['#39ff88', '#9a4dff', '#ff3344'] });
    this.tether = 0; this.acc = 0; this.stolen = 0;
  }
  think(dt, game) {
    const p = this.tg, d = dist(this.x, this.y, p.x, p.y);
    this.chase(0, 0, d < 48 && !this.ally ? 12 : 40, 2, dt);
    if (d < 66 && !p.dead && this.los) {
      this.tether += dt;
      if (this.tether > 0.6) {
        this.acc += dt * (this.elite ? 6 : 4);
        while (this.acc >= 1) {
          this.acc -= 1;
          if (this.ally) { p.hurt && p.hurt(1.2 * game.playerDamage(), game); continue; }
          if (p === game.player && game.run.shards > 0) { game.run.shards--; this.stolen++; if (this.stolen % 3 === 1) game.texts.push({ x: p.x, y: p.y - 28, text: '-*', life: 0.5, max: 0.5, color: '#39ff88' }); Sound.sfx('hover'); }
        }
      }
    } else this.tether = 0;
  }
  die(game) { super.die(game); if (this.stolen) game.spawnShards(this.x, this.y, this.stolen + 2); }
  draw(ctx, time) {
    const p = this.tg;
    if (this.tether > 0.6) {
      const col = Math.floor(time * 12) % 2 ? '#39ff88' : '#9a4dff';
      pxLine(ctx, this.x, this.y - 3, p.x, p.y - 4, col, 2);
      const k = (time * 2) % 1;
      pxRect(ctx, lerp(p.x, this.x, k) - 2, lerp(p.y, this.y, k) - 5, 4, 4, '#29f0ff');
    } else if (this.tether > 0 && Math.floor(time * 20) % 2) pxRing(ctx, this.x, this.y, 13, '#39ff88');
    super.draw(ctx, time);
  }
}

// The runaway data courier of the 'chase' objective: never attacks, just flees.
class CourierBot extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 16, r: 9, hover: 9, score: 600, shards: 12, sprite: 'courierBot', colors: ['#ffe14d', '#ffffff', '#ff8a1f'] });
    this.contact = false; this.way = null; this.wayT = 0;
  }
  think(dt, game) {
    const p = game.player, d = dist(this.x, this.y, p.x, p.y);
    if (!this.way || dist2(this.x, this.y, this.way.x, this.way.y) < 34 * 34 || (this.wayT -= dt) <= 0) {
      // pick the reachable point that gets us furthest from the player
      let best = null, bs = -1e9;
      for (let i = 0; i < 12; i++) { const s = World.freeSpot(this.x, this.y, 110, 420); const v = dist(s.x, s.y, p.x, p.y) + rand(-60, 60) - Math.max(0, 200 - segDist(p.x, p.y, this.x, this.y, s.x, s.y)); if (v > bs) { bs = v; best = s; } }
      this.way = best; this.wayT = 5; this.path = World.field(best.x, best.y);
    }
    const s = World.step(this.path, this.x, this.y) || this.way;
    this.seek(s.x, s.y, d < 150 ? 74 : 52, 5, dt);
    if (Math.random() < 0.6) game.particles.push({ x: this.x, y: this.y - 6, vx: 0, vy: 0, life: 0.6, max: 0.6, color: '#ffe14d', size: 2 });
  }
}

const ENEMY_TYPES = {
  drone: Drone, charger: Charger, turret: Turret, virus: Virus, mender: Mender, mortar: Mortar,
  trooper: Trooper, sniper: Sniper, shield: ShieldBot,
  sentinel: Sentinel, wraith: Wraith, promoter: Promoter, leech: Leech, courierBot: CourierBot,
};
const ELITE_AFFIXES = ['volatile', 'overclock', 'armored'];
const AFFIX_COLOR = { volatile: '#ff8a1f', overclock: '#ffe14d', armored: '#9aa6c8' };
