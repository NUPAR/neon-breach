'use strict';
// ---------------------------------------------------------------------------
// Player, bullets, data shards, heal pickups, particles & effects
// ---------------------------------------------------------------------------

class Player {
  constructor(x, y, st) {
    this.x = x; this.y = y;
    this.r = 2.5;                 // small, forgiving hitbox
    this.hp = st.maxHp;
    this.aim = -Math.PI / 2;
    this.fireCd = 0;
    this.invuln = 0;
    this.dashT = 0;
    this.dashDir = { x: 0, y: -1 };
    this.charges = st.dashCharges;
    this.chargeT = 0;
    this.ghosts = [];
    this.ghostT = 0;
    this.arcT = 0;
    this.dead = false;
    this.lastMove = { x: 0, y: -1 };
    this.shotCount = 0;
    this.shieldUp = st.shield > 0;
    this.shieldT = 0;
    this.droneAng = 0;
    this.droneCd = [];
    this.rebootUsed = false;
    this.arcHits = new Set();
    this.cutHits = new Set();
  }

  get dashing() { return this.dashT > 0; }

  maxHp() { return Game.stats.maxHp; }

  update(dt, game) {
    const st = game.stats;
    const mv = Input.move();
    if (mv.x || mv.y) this.lastMove = mv;

    this.fireCd -= dt;
    this.invuln -= dt;

    // dash charges regenerate one at a time
    if (this.charges < st.dashCharges) {
      this.chargeT += dt;
      if (this.chargeT >= st.dashCd) { this.charges++; this.chargeT = 0; }
    } else {
      this.charges = st.dashCharges;
      this.chargeT = 0;
    }

    // kinetic barrier recharge
    if (st.shield && !this.shieldUp) {
      this.shieldT -= dt;
      if (this.shieldT <= 0) { this.shieldUp = true; Sound.sfx('lock'); }
    }

    if (this.dashT > 0) {
      this.dashT -= dt;
      this.x += this.dashDir.x * 270 * dt;
      this.y += this.dashDir.y * 270 * dt;
      this.ghostT -= dt;
      if (this.ghostT <= 0) {
        this.ghostT = 0.025;
        this.ghosts.push({ x: this.x, y: this.y, life: 0.22 });
      }
      if (st.arc > 0) {
        this.arcT -= dt;
        if (this.arcT <= 0) { this.arcT = 0.02; game.arcNode(this.x, this.y); }
      }
      if (st.dashHit > 0) game.dashSlice(this);
    } else {
      this.x += mv.x * st.speed * dt;
      this.y += mv.y * st.speed * dt;
      if (Input.dashPressed() && this.charges >= 1) {
        const d = (mv.x || mv.y) ? mv : this.lastMove;
        this.dashDir = { x: d.x, y: d.y };
        this.dashT = st.dashTime;
        this.charges--;
        this.ghostT = 0;
        this.arcHits.clear();
        this.cutHits.clear();
        if (st.slowDash) game.slowT = st.slowDash;
        Sound.sfx('dash');
      }
    }

    this.x = clamp(this.x, ARENA.x0 + 5, ARENA.x1 - 5);
    this.y = clamp(this.y, ARENA.y0 + 5, ARENA.y1 - 5);

    for (const g of this.ghosts) g.life -= dt;
    this.ghosts = this.ghosts.filter((g) => g.life > 0);

    // aim: mouse by default, arrow keys as an alternative
    const ar = Input.arrows();
    if (!Input.usingMouse() && (ar.x || ar.y)) {
      this.aim = Math.atan2(ar.y, ar.x);
    } else {
      const m = Input.mouse;
      if (dist2(m.x, m.y, this.x, this.y) > 1) this.aim = angleTo(this.x, this.y, m.x, m.y);
    }
    if (Input.firing() && this.fireCd <= 0) this.fire(game);

    this.updateDrones(dt, game);
  }

  fire(game) {
    const st = game.stats;
    this.fireCd = st.fireInterval * (game.overloadT > 0 ? 0.6 : 1);
    this.shotCount++;
    this.muzzleT = 0.05;
    const zero = st.zeroDay && this.shotCount % 7 === 0;
    const n = zero ? 1 : st.shots;
    const base = game.playerDamage() * shotDamageFactor(n);
    const mx = this.x + Math.cos(this.aim) * 6;
    const my = this.y + Math.sin(this.aim) * 6;
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : (i - (n - 1) / 2) * st.spread;
      const ang = this.aim + off;
      const crit = Math.random() < st.crit;
      const sp = zero ? 320 : st.bulletSpeed;
      game.pBullets.push({
        x: mx, y: my, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        r: zero ? 3.5 : 2, dmg: base * (crit ? st.critMult : 1) * (zero ? 6 : 1),
        crit, life: 1.5, pierce: zero ? 99 : st.pierce, bounce: st.bounce,
        homing: zero ? 0 : st.homing, hits: new Set(), bomb: st.bomb,
        kind: zero ? 'zero' : crit ? 'crit' : 'basic',
      });
    }
    Sound.sfx(zero ? 'laser' : 'shoot');
  }

  dronePos(i, n) {
    const a = this.droneAng + (i / n) * TAU;
    return { x: this.x + Math.cos(a) * 14, y: this.y + Math.sin(a) * 14 };
  }

  updateDrones(dt, game) {
    const st = game.stats;
    const n = st.drones;
    if (!n) return;
    this.droneAng += dt * 2.4;
    while (this.droneCd.length < n) this.droneCd.push(Math.random() * 0.5);
    for (let i = 0; i < n; i++) {
      this.droneCd[i] -= dt;
      if (this.droneCd[i] > 0) continue;
      const p = this.dronePos(i, n);
      const target = game.nearestEnemy(p.x, p.y, 130);
      if (!target) continue;
      this.droneCd[i] = 0.5;
      const a = angleTo(p.x, p.y, target.x, target.y);
      game.pBullets.push({
        x: p.x, y: p.y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220,
        r: 1.5, dmg: game.playerDamage() * 0.4, crit: false, life: 1, pierce: 0, bounce: 0,
        homing: 0, hits: new Set(), bomb: st.droneBomb, kind: 'drone',
      });
    }
  }

  draw(ctx, time, game) {
    const st = game.stats;
    for (const g of this.ghosts) {
      ctx.globalAlpha = (g.life / 0.22) * 0.55;
      ctx.drawImage(Math.floor(g.life * 40) % 2 ? SPR.player.tintM : SPR.player.tintC, Math.round(g.x - 5.5), Math.round(g.y - 5.5));
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < st.drones; i++) {
      const p = this.dronePos(i, st.drones);
      drawSprite(ctx, SPR.pdrone, p.x, p.y);
    }

    // blink while invulnerable after a hit (not during dash / overload)
    if (this.invuln > 0 && !this.dashing && game.overloadT <= 0 && Math.floor(time * 20) % 2 === 0) return;

    if (game.overloadT > 0) {
      ctx.drawImage(SPR.player.tintM, Math.round(this.x - 6.5 + rand(-1, 1)), Math.round(this.y - 5.5));
    }
    const mv = Input.move();
    const bob = (mv.x || mv.y) && Math.floor(time * 10) % 2 ? 1 : 0;
    drawSprite(ctx, SPR.player, this.x, this.y - bob, this.dashing);
    const cx = Math.cos(this.aim), cy = Math.sin(this.aim);
    pxLine(ctx, this.x + cx * 3, this.y - bob + cy * 3, this.x + cx * 7, this.y - bob + cy * 7, '#9aa6c8');
    pxRect(ctx, this.x + cx * 8, this.y - bob + cy * 8, 1, 1, '#29f0ff');
    if (this.muzzleT > 0) {
      this.muzzleT -= 1 / 60;
      pxRect(ctx, this.x + cx * 9 - 1, this.y - bob + cy * 9 - 1, 3, 3, '#ffffff');
    }

    if (this.shieldUp) {
      const c = Math.floor(time * 6) % 2 ? '#29f0ff' : '#1d6bff';
      pxRing(ctx, this.x, this.y, 8, c);
    }
  }
}

// --- bullets -----------------------------------------------------------------

function outOfArena(b, margin = 4) {
  return b.x < ARENA.x0 - margin || b.x > ARENA.x1 + margin ||
         b.y < ARENA.y0 - margin || b.y > ARENA.y1 + margin;
}

function updatePlayerBullets(list, dt, game) {
  for (const b of list) {
    if (b.homing > 0) {
      const t = game.nearestEnemy(b.x, b.y, 90, b.hits);
      if (t) {
        const sp = Math.hypot(b.vx, b.vy);
        const na = rotateTowards(Math.atan2(b.vy, b.vx), angleTo(b.x, b.y, t.x, t.y), b.homing * dt);
        b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.bounce > 0) {
      let bounced = false;
      if (b.x < ARENA.x0 || b.x > ARENA.x1) { b.vx = -b.vx; b.x = clamp(b.x, ARENA.x0, ARENA.x1); bounced = true; }
      if (b.y < ARENA.y0 || b.y > ARENA.y1) { b.vy = -b.vy; b.y = clamp(b.y, ARENA.y0, ARENA.y1); bounced = true; }
      if (bounced) { b.bounce--; b.hits.clear(); game.sparks(b.x, b.y, '#ff8a1f', 2); }
    }
    if (b.life <= 0 || outOfArena(b)) b.dead = true;
  }
}

function drawPlayerBullet(ctx, b, time) {
  const sp = Math.hypot(b.vx, b.vy) || 1;
  const ux = b.vx / sp, uy = b.vy / sp;
  switch (b.kind) {
    case 'zero':
      pxLine(ctx, b.x - ux * 12, b.y - uy * 12, b.x, b.y, '#ff2a8a', 4);
      pxLine(ctx, b.x - ux * 10, b.y - uy * 10, b.x, b.y, Math.floor(time * 30) % 2 ? '#ffffff' : '#ffe14d', 2);
      break;
    case 'crit':
      pxRect(ctx, b.x - ux * 4 - 1, b.y - uy * 4 - 1, 2, 2, '#ff8a1f');
      pxRect(ctx, b.x - 1.5, b.y - 1.5, 3, 3, '#ffe14d');
      pxRect(ctx, b.x - 0.5, b.y - 0.5, 1, 1, '#ffffff');
      break;
    case 'drone':
      pxLine(ctx, b.x - ux * 3, b.y - uy * 3, b.x, b.y, '#39ff88');
      break;
    case 'mirror':
      pxRect(ctx, b.x - 1.5, b.y - 1.5, 3, 3, '#d1a8ff');
      pxRect(ctx, b.x - 0.5, b.y - 0.5, 1, 1, '#ffffff');
      break;
    default:
      pxRect(ctx, b.x - ux * 3 - 1, b.y - uy * 3 - 1, 2, 2, '#29f0ff');
      pxRect(ctx, b.x - 1, b.y - 1, 2, 2, '#ffffff');
  }
}

function updateEnemyBullets(list, dt, game) {
  const p = game.player;
  for (const b of list) {
    if (b.homing && p && !p.dead) {
      const ang = Math.atan2(b.vy, b.vx);
      const na = rotateTowards(ang, angleTo(b.x, b.y, p.x, p.y), b.turn * dt);
      b.vx = Math.cos(na) * b.speed;
      b.vy = Math.sin(na) * b.speed;
      b.trailT = (b.trailT || 0) - dt;
      if (b.trailT <= 0) {
        b.trailT = 0.05;
        game.particles.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.35, max: 0.35, color: '#5a6488', size: 1 });
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || outOfArena(b, 8)) b.dead = true;
  }
}

function drawEnemyBullet(ctx, b, time) {
  switch (b.kind) {
    case 'fast': {
      const sp = Math.hypot(b.vx, b.vy) || 1;
      const ux = b.vx / sp, uy = b.vy / sp;
      pxLine(ctx, b.x - ux * 6, b.y - uy * 6, b.x, b.y, '#9a4dff', 2);
      pxLine(ctx, b.x - ux * 3, b.y - uy * 3, b.x, b.y, '#ffffff');
      break;
    }
    case 'missile':
      pxRect(ctx, b.x - 2, b.y - 2, 4, 4, '#0b0b1a');
      pxRect(ctx, b.x - 1, b.y - 1, 3, 3, Math.floor(time * 16) % 2 ? '#ff8a1f' : '#ffe14d');
      break;
    case 'big':
      pxCircle(ctx, b.x, b.y, 4, b.color || '#ff2a8a');
      pxCircle(ctx, b.x, b.y, 2, '#ffffff');
      break;
    default:
      pxCircle(ctx, b.x, b.y, 2, b.color || '#ff2a8a');
      pxRect(ctx, b.x, b.y, 1, 1, '#ffffff');
  }
}

// neon bloom passes (called between beginGlow/endGlow)
function glowPlayerBullet(ctx, b) {
  const col = b.kind === 'zero' ? '#ff2a8a' : b.crit ? '#ffe14d' : b.kind === 'drone' ? '#39ff88' : b.kind === 'mirror' ? '#d1a8ff' : '#29f0ff';
  glow(ctx, b.x, b.y, col, b.kind === 'zero' ? 14 : 6, 0.32);
}
function glowEnemyBullet(ctx, b) {
  const col = b.kind === 'fast' ? '#9a4dff' : b.kind === 'missile' ? '#ff8a1f' : b.color || '#ff2a8a';
  glow(ctx, b.x, b.y, col, b.kind === 'big' ? 10 : 6, 0.42);
}

// --- data shards (currency) --------------------------------------------------

function updateShards(list, dt, game) {
  const p = game.player;
  const magnet = game.stats.magnet;
  for (const s of list) {
    s.life -= dt;
    s.t += dt;
    s.vx -= s.vx * 3 * dt;
    s.vy -= s.vy * 3 * dt;
    if (p && !p.dead && s.t > 0.25) {
      const d = dist(s.x, s.y, p.x, p.y);
      if (game.vacuum || d < magnet) {
        const a = angleTo(s.x, s.y, p.x, p.y);
        const pull = game.vacuum ? 420 : 300 * (1 - d / magnet) + 80;
        s.vx += Math.cos(a) * pull * dt * 4;
        s.vy += Math.sin(a) * pull * dt * 4;
        const sp = Math.hypot(s.vx, s.vy), max = game.vacuum ? 320 : 200;
        if (sp > max) { s.vx *= max / sp; s.vy *= max / sp; }
      }
      if (d < 6) { s.dead = true; game.collectShard(s); }
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life <= 0) s.dead = true;
  }
}

function drawShard(ctx, s, time) {
  if (s.life < 2 && Math.floor(time * 12) % 2) return;
  const c = Math.floor(time * 8 + s.seed) % 3 === 0 ? '#ffffff' : s.v >= 5 ? '#ffe14d' : '#29f0ff';
  const x = Math.round(s.x), y = Math.round(s.y);
  pxRect(ctx, x, y - 1, 1, 3, c);
  pxRect(ctx, x - 1, y, 3, 1, c);
  if (s.v >= 5) { pxRect(ctx, x, y - 2, 1, 5, c); pxRect(ctx, x - 2, y, 5, 1, c); }
}

// --- heal pickup ---------------------------------------------------------------

function drawHealPickup(ctx, pk, time) {
  if (pk.life < 3 && Math.floor(time * 10) % 2 === 0) return;
  const y = pk.y + Math.round(Math.sin(time * 4 + pk.x) * 1.5);
  pxRect(ctx, pk.x - 4, y - 4, 9, 9, '#0b0b1a');
  pxRect(ctx, pk.x - 3, y - 3, 7, 7, '#ff3344');
  pxRect(ctx, pk.x - 1, y - 2, 3, 5, '#ffffff');
  pxRect(ctx, pk.x - 2, y - 1, 5, 3, '#ffffff');
}

// --- particles & fx ----------------------------------------------------------

function updateParticles(list, dt) {
  for (const p of list) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const drag = p.drag ?? 4;
    p.vx -= p.vx * drag * dt;
    p.vy -= p.vy * drag * dt;
  }
}

function drawParticle(ctx, p) {
  const s = p.size * Math.max(0.35, p.life / p.max);
  const sz = Math.max(1, Math.round(s));
  pxRect(ctx, p.x - sz / 2, p.y - sz / 2, sz, sz, p.color);
}

function drawRing(ctx, ring) {
  const t = 1 - ring.life / ring.max;
  pxRing(ctx, ring.x, ring.y, lerp(ring.r0, ring.r1, t), ring.color);
}

// jagged lightning between two points
function makeBolt(x0, y0, x1, y1) {
  const pts = [{ x: x0, y: y0 }];
  const n = Math.max(2, Math.round(dist(x0, y0, x1, y1) / 7));
  const a = angleTo(x0, y0, x1, y1) + Math.PI / 2;
  for (let i = 1; i < n; i++) {
    const t = i / n, j = rand(-4, 4);
    pts.push({ x: lerp(x0, x1, t) + Math.cos(a) * j, y: lerp(y0, y1, t) + Math.sin(a) * j });
  }
  pts.push({ x: x1, y: y1 });
  return { pts, life: 0.16, max: 0.16 };
}

function drawBolt(ctx, b) {
  const col = b.life > b.max * 0.5 ? '#ffffff' : '#ffe14d';
  for (let i = 0; i < b.pts.length - 1; i++) {
    pxLine(ctx, b.pts[i].x, b.pts[i].y, b.pts[i + 1].x, b.pts[i + 1].y, col);
  }
}
