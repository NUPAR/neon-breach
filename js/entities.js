'use strict';
// ---------------------------------------------------------------------------
// Player, bullets, data shards, heal pickups, citizens, particles & effects.
// People are drawn 7px above their position so their feet meet the ground.
// ---------------------------------------------------------------------------

class Player {
  constructor(x, y, st, run) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;     // recoil / knockback only
    this.r = 4;                   // small, forgiving hitbox
    this.hp = st.maxHp;
    this.aim = Math.PI / 2;
    this.fireCd = 0; this.invuln = 0;
    this.dashT = 0; this.dashDir = { x: 0, y: 1 };
    this.charges = st.dashCharges; this.chargeT = 0;
    this.ghosts = []; this.ghostT = 0; this.arcT = 0;
    this.dead = false;
    this.lastMove = { x: 0, y: 1 };
    this.shotCount = 0;
    this.shieldUp = st.shield > 0; this.shieldT = 0;
    this.droneAng = 0; this.droneCd = [];
    this.rebootUsed = false;
    this.arcHits = new Set(); this.cutHits = new Set();
    this.en = st.maxEn; this.ram = st.maxRam;
    this.weapon = (run && run.weapon) || 'pulse';
    this.walkT = 0; this.moving = false; this.recoil = 0; this.slowT = 0;
    this.lowEn = 0; this.lowRam = 0; this.swapT = 0;
  }

  get dashing() { return this.dashT > 0; }
  maxHp() { return Game.stats.maxHp; }

  setWeapon(id, game) {
    if (!game.run.weapons[id] || id === this.weapon) return;
    this.weapon = game.run.weapon = id;
    this.swapT = 1.2;
    this.fireCd = Math.max(this.fireCd, 0.12);
    Sound.sfx('swap');
  }

  move(dt, game) {
    const st = game.stats, mv = Input.move();
    this.moving = !!(mv.x || mv.y);
    if (this.moving) this.lastMove = mv;
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.x += this.dashDir.x * 275 * K * dt;
      this.y += this.dashDir.y * 275 * K * dt;
      this.ghostT -= dt;
      if (this.ghostT <= 0) { this.ghostT = 0.022; const f = facing(this.aim); this.ghosts.push({ x: this.x, y: this.y, life: 0.24, d: f.dir, fl: f.flip, fr: Math.floor(this.walkT) % 4 }); }
      if (st.arc > 0 && (this.arcT -= dt) <= 0) { this.arcT = 0.02; game.arcNode(this.x, this.y); }
      if (st.dashHit > 0) game.dashSlice(this);
    } else {
      const sp = st.speed * K * (this.slowT > 0 ? 0.62 : 1);
      this.x += (mv.x * sp + this.vx) * dt;
      this.y += (mv.y * sp + this.vy) * dt;
      if (this.moving) {
        const w0 = Math.floor(this.walkT);
        this.walkT += dt * 9 * (this.slowT > 0 ? 0.62 : 1);
        if (Math.floor(this.walkT) !== w0 && w0 % 2 === 0) Sound.sfx('step');
      } else this.walkT = 0;
      if (Input.dashPressed() && this.charges >= 1) {
        const d = this.moving ? mv : this.lastMove;
        this.dashDir = { x: d.x, y: d.y };
        this.dashT = st.dashTime;
        this.charges--;
        this.ghostT = 0;
        this.arcHits.clear(); this.cutHits.clear();
        if (st.slowDash) game.slowT = st.slowDash;
        for (let i = 0; i < 6; i++) game.particles.push({ x: this.x, y: this.y + 9, vx: -d.x * rand(20, 90) + rand(-20, 20), vy: -d.y * rand(20, 90) + rand(-12, 12), life: 0.35, max: 0.35, color: '#6a7494', size: 2 });
        Sound.sfx('dash');
      }
    }
    this.vx -= this.vx * Math.min(1, 9 * dt); this.vy -= this.vy * Math.min(1, 9 * dt);
    if (World.wind) this.x += World.wind * dt * (this.dashing ? 0.3 : 1);
    World.push(this, 6);
    this.x = clamp(this.x, ARENA.x0 + 6, ARENA.x1 - 6);
    this.y = clamp(this.y, ARENA.y0 + 4, ARENA.y1 - 8);
    for (const g of this.ghosts) g.life -= dt;
    if (this.ghosts.length) this.ghosts = this.ghosts.filter((g) => g.life > 0);
  }

  update(dt, game) {
    const st = game.stats;
    this.fireCd -= dt; this.invuln -= dt; this.slowT -= dt; this.lowEn -= dt; this.lowRam -= dt; this.swapT -= dt;
    this.recoil = Math.max(0, this.recoil - dt * 9);
    this.en = Math.min(st.maxEn, this.en + st.enRegen * dt);
    this.ram = Math.min(st.maxRam, this.ram + st.ramRegen * dt);

    // dash charges regenerate one at a time
    if (this.charges < st.dashCharges) {
      this.chargeT += dt;
      if (this.chargeT >= st.dashCd) { this.charges++; this.chargeT = 0; }
    } else { this.charges = st.dashCharges; this.chargeT = 0; }

    // kinetic barrier recharge
    if (st.shield && !this.shieldUp && (this.shieldT -= dt) <= 0) { this.shieldUp = true; Sound.sfx('lock'); }

    this.move(dt, game);

    // aim: mouse by default, arrow keys as an alternative
    const ar = Input.arrows();
    if (!Input.usingMouse() && (ar.x || ar.y)) this.aim = Math.atan2(ar.y, ar.x);
    else if (Input.usingMouse()) { const m = Input.mouse; if (dist2(m.wx, m.wy, this.x, this.y) > 9) this.aim = angleTo(this.x, this.y - 2, m.wx, m.wy); }

    // weapon switching: 1-4 or the wheel
    WEAPON_KEYS.forEach((id, i) => { if (Input.wasPressed(`Digit${i + 1}`)) { if (game.run.weapons[id]) this.setWeapon(id, game); else { game.hint(T('no_weapon', L(WEAPONS[id].name))); Sound.sfx('deny'); } } });
    if (Input.mouse.wheel) {
      const own = WEAPON_KEYS.filter((id) => game.run.weapons[id]);
      if (own.length > 1) this.setWeapon(own[(own.indexOf(this.weapon) + Math.sign(Input.mouse.wheel) + own.length) % own.length], game);
    }
    if (Input.firing() && this.fireCd <= 0) fireWeapon(this, game);
    Hacking.update(game);
    this.updateDrones(dt, game);
  }

  dronePos(i, n) {
    const a = this.droneAng + (i / n) * TAU;
    return { x: this.x + Math.cos(a) * 24, y: this.y - 8 + Math.sin(a) * 17 };
  }

  updateDrones(dt, game) {
    const st = game.stats, n = st.drones;
    if (!n) return;
    this.droneAng += dt * 2.4;
    while (this.droneCd.length < n) this.droneCd.push(Math.random() * 0.5);
    for (let i = 0; i < n; i++) {
      this.droneCd[i] -= dt;
      if (this.droneCd[i] > 0) continue;
      const p = this.dronePos(i, n);
      const target = game.nearestEnemy(p.x, p.y, 210);
      if (!target || World.blocked(p.x, p.y, target.x, target.y)) continue;
      this.droneCd[i] = 0.5;
      const a = angleTo(p.x, p.y, target.x, target.y);
      game.pBullets.push(makeShot({ x: p.x, y: p.y, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340, r: 2.4, dmg: game.playerDamage() * 0.4, life: 1, bomb: st.droneBomb, kind: 'drone', push: 6 }));
    }
  }

  get sortY() { return this.y + GO; }

  draw(ctx, time, game) {
    const st = game.stats, set = humanSet('lumen');
    for (const g of this.ghosts) {
      ctx.globalAlpha = (g.life / 0.24) * 0.5;
      const s = set[g.d][g.fr], v = g.fl ? s.flipped : s;
      ctx.drawImage(Math.floor(g.life * 40) % 2 ? v.tintM : v.tintC, Math.round(g.x - v.w / 2), Math.round(g.y - 7 - v.h / 2));
    }
    ctx.globalAlpha = 1;
    drawShadow(ctx, this.x, this.y + 11, 9, 3.4, 0.45);
    // blink while invulnerable after a hit (not during dash / overload)
    if (this.invuln > 0 && !this.dashing && game.overloadT <= 0 && Math.floor(time * 20) % 2 === 0) return;

    const f = facing(this.aim), fr = this.moving || this.dashing ? Math.floor(this.walkT) % 4 : 0;
    const s = set[f.dir][fr];
    const y = this.y - 7;
    const gun = SPR[WEAPONS[this.weapon].icon].rot(this.aim), ca = Math.cos(this.aim), sa = Math.sin(this.aim);
    const k = 9 - this.recoil * 4;
    const gx = this.x + ca * k, gy = this.y - 1 + sa * k * 0.75;
    if (game.overloadT > 0) { const v = f.flip ? s.flipped : s; ctx.drawImage(v.tintM, Math.round(this.x - v.w / 2 + rand(-2, 2)), Math.round(y - v.h / 2 + rand(-1, 1))); }
    if (f.dir === 2) drawSprite(ctx, gun, gx, gy);
    drawSprite(ctx, s, this.x, y, this.dashing, f.flip);
    if (f.dir !== 2) drawSprite(ctx, gun, gx, gy);
    for (let i = 0; i < st.drones; i++) { const p = this.dronePos(i, st.drones); drawSprite(ctx, still(SPR.pdrone), p.x, p.y); }
  }

  // bright things on top of the lighting
  drawGlow(ctx, time, game) {
    if (this.muzzleT > 0) {
      this.muzzleT -= 1 / 60;
      const ca = Math.cos(this.aim), sa = Math.sin(this.aim), c = WEAPONS[this.weapon].color, x = this.x + ca * 19, y = this.y - 1 + sa * 16;
      pxCircle(ctx, x, y, this.weapon === 'pulse' ? 3 : 6, c); pxCircle(ctx, x, y, this.weapon === 'pulse' ? 2 : 4, '#ffffff');
      pxLine(ctx, x, y, x + ca * 7, y + sa * 7, '#ffffff', 2);
    }
    if (this.shieldUp) pxRing(ctx, this.x, this.y - 5, 17, Math.floor(time * 6) % 2 ? '#29f0ff' : '#1d6bff');
  }
}

// --- bullets -----------------------------------------------------------------

function outOfArena(b, margin = 6) {
  return b.x < ARENA.x0 - margin || b.x > ARENA.x1 + margin || b.y < ARENA.y0 - margin || b.y > ARENA.y1 + margin;
}

function updatePlayerBullets(list, dt, game) {
  for (const b of list) {
    if (b.kind === 'rocket') {
      b.wait -= dt;
      b.speed = Math.min(420, b.speed + 520 * dt);
      const t = b.wait <= 0 ? game.nearestEnemy(b.x, b.y, 260) : null;
      let a = Math.atan2(b.vy, b.vx);
      if (t) a = rotateTowards(a, angleTo(b.x, b.y, t.x, t.y), 7.5 * dt);
      b.vx = Math.cos(a) * b.speed; b.vy = Math.sin(a) * b.speed;
      if (Math.random() < 0.8) game.particles.push({ x: b.x, y: b.y, vx: rand(-10, 10), vy: rand(-10, 10), life: 0.4, max: 0.4, color: pick(['#ffe14d', '#ff8a1f', '#6a7494']), size: 2 });
    } else if (b.homing > 0) {
      const t = game.nearestEnemy(b.x, b.y, 145, b.hits);
      if (t) {
        const sp = Math.hypot(b.vx, b.vy);
        const na = rotateTowards(Math.atan2(b.vy, b.vx), angleTo(b.x, b.y, t.x, t.y), b.homing * dt);
        b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
      }
    }
    const ox = b.x, oy = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.life -= dt;
    // rockets fly over cover; everything else hits it
    const s = b.kind === 'rocket' ? null : World.at(b.x, b.y + 6, 1);
    if (s) {
      if (s.hp !== Infinity) World.hitSolid(s, b.dmg, game);
      game.sparks(ox, oy, '#c8d0e8', 2);
      if (b.bounce > 0) {
        b.bounce--; b.hits.clear();
        const hx = World.at(b.x, oy + 6, 1), hy = World.at(ox, b.y + 6, 1);
        if (hx || !hy) b.vx = -b.vx;
        if (hy || !hx) b.vy = -b.vy;
        b.x = ox; b.y = oy;
      } else { b.dead = true; if (b.kind !== 'pellet') Sound.sfx('ding'); }
    }
    if (b.bounce > 0 && !b.dead) {
      let bounced = false;
      if (b.x < ARENA.x0 || b.x > ARENA.x1) { b.vx = -b.vx; b.x = clamp(b.x, ARENA.x0, ARENA.x1); bounced = true; }
      if (b.y < ARENA.y0 || b.y > ARENA.y1) { b.vy = -b.vy; b.y = clamp(b.y, ARENA.y0, ARENA.y1); bounced = true; }
      if (bounced) { b.bounce--; b.hits.clear(); game.sparks(b.x, b.y, '#ff8a1f', 2); }
    }
    if (b.life <= 0 || outOfArena(b)) { if (b.kind === 'rocket' && !b.dead) game.rocketBlast(b); b.dead = true; }
  }
}

function drawPlayerBullet(ctx, b, time) {
  const sp = Math.hypot(b.vx, b.vy) || 1;
  const ux = b.vx / sp, uy = b.vy / sp;
  switch (b.kind) {
    case 'zero':
      pxLine(ctx, b.x - ux * 22, b.y - uy * 22, b.x, b.y, '#ff2a8a', 6);
      pxLine(ctx, b.x - ux * 18, b.y - uy * 18, b.x, b.y, Math.floor(time * 30) % 2 ? '#ffffff' : '#ffe14d', 3);
      break;
    case 'crit':
      pxLine(ctx, b.x - ux * 9, b.y - uy * 9, b.x, b.y, '#ff8a1f', 3);
      pxLine(ctx, b.x - ux * 4, b.y - uy * 4, b.x, b.y, '#ffffff', 2);
      break;
    case 'drone': pxLine(ctx, b.x - ux * 5, b.y - uy * 5, b.x, b.y, '#39ff88', 2); break;
    case 'ally': pxCircle(ctx, b.x, b.y, 3, '#39ff88'); pxRect(ctx, b.x - 1, b.y - 1, 2, 2, '#ffffff'); break;
    case 'mirror': pxCircle(ctx, b.x, b.y, 3, '#d1a8ff'); pxRect(ctx, b.x - 1, b.y - 1, 2, 2, '#ffffff'); break;
    case 'pellet':
      pxLine(ctx, b.x - ux * 7, b.y - uy * 7, b.x, b.y, '#ff8a1f', 2);
      pxRect(ctx, b.x - 1, b.y - 1, 2, 2, '#fff4c8');
      break;
    case 'rocket':
      pxLine(ctx, b.x - ux * 6, b.y - uy * 6, b.x + ux * 3, b.y + uy * 3, '#07050f', 5);
      pxLine(ctx, b.x - ux * 5, b.y - uy * 5, b.x + ux * 2, b.y + uy * 2, '#d8dce8', 3);
      pxRect(ctx, b.x + ux * 3 - 1, b.y + uy * 3 - 1, 3, 3, '#39ff88');
      pxRect(ctx, b.x - ux * 8 - 1, b.y - uy * 8 - 1, 3, 3, Math.floor(time * 30) % 2 ? '#ffe14d' : '#ff8a1f');
      break;
    default:
      pxLine(ctx, b.x - ux * 8, b.y - uy * 8, b.x, b.y, '#29f0ff', 3);
      pxLine(ctx, b.x - ux * 4, b.y - uy * 4, b.x, b.y, '#ffffff', 2);
  }
}

function updateEnemyBullets(list, dt, game) {
  const p = game.player;
  for (const b of list) {
    if (b.homing && p && !p.dead) {
      const na = rotateTowards(Math.atan2(b.vy, b.vx), angleTo(b.x, b.y, p.x, p.y), b.turn * dt);
      b.vx = Math.cos(na) * b.speed; b.vy = Math.sin(na) * b.speed;
      if ((b.trailT = (b.trailT || 0) - dt) <= 0) { b.trailT = 0.04; game.particles.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.45, max: 0.45, color: '#5a6488', size: 2 }); }
    }
    if (b.lob) {
      b.lob.t += dt;
      const k = Math.min(1, b.lob.t / b.lob.dur);
      b.x = lerp(b.lob.x0, b.lob.x1, k); b.y = lerp(b.lob.y0, b.lob.y1, k); b.h = Math.sin(k * Math.PI) * 70;
      if (k >= 1) { b.dead = true; game.mortarBlast(b.x, b.y, b.lob.r); }
      continue;
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || outOfArena(b, 12)) { b.dead = true; continue; }
    if (World.solids.length) {
      const s = World.at(b.x, b.y + 6, 1);
      if (s) { b.dead = true; game.sparks(b.x, b.y, b.color || '#ff2a8a', 2); if (s.kind === 'B') World.hitSolid(s, 1, game); if (s.kind === 'R' && game.relayGuard) game.relayGuard.damage(b.kind === 'missile' ? 5 : 2, game); if (b.kind === 'missile') game.explode(b.x, b.y, ['#ff8a1f', '#ffe14d'], 6, 0.6); }
    }
  }
}

function drawEnemyBullet(ctx, b, time) {
  switch (b.kind) {
    case 'fast': {
      const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp, c = b.color || '#9a4dff';
      pxLine(ctx, b.x - ux * 12, b.y - uy * 12, b.x, b.y, c, 4);
      pxLine(ctx, b.x - ux * 8, b.y - uy * 8, b.x, b.y, '#ffffff', 2);
      break;
    }
    case 'missile': {
      const a = Math.atan2(b.vy, b.vx), ux = Math.cos(a), uy = Math.sin(a);
      pxLine(ctx, b.x - ux * 5, b.y - uy * 5, b.x + ux * 4, b.y + uy * 4, '#07050f', 6);
      pxLine(ctx, b.x - ux * 4, b.y - uy * 4, b.x + ux * 3, b.y + uy * 3, '#ff5a3a', 4);
      pxRect(ctx, b.x + ux * 3 - 1, b.y + uy * 3 - 1, 3, 3, '#ffffff');
      pxRect(ctx, b.x - ux * 7 - 1, b.y - uy * 7 - 1, 3, 3, Math.floor(time * 16) % 2 ? '#ff8a1f' : '#ffe14d');
      break;
    }
    case 'mortar': pxCircle(ctx, b.x, b.y - (b.h || 0), 5, '#07050f'); pxCircle(ctx, b.x, b.y - (b.h || 0), 4, '#ff8a1f'); pxCircle(ctx, b.x - 1, b.y - (b.h || 0) - 1, 2, '#ffe14d'); break;
    case 'heart': drawHeart(ctx, b.x, b.y, '#07050f', 2); drawHeart(ctx, b.x, b.y, b.color || '#ff8fc8', 1); break;
    case 'big':
      pxCircle(ctx, b.x, b.y, 7, '#07050f'); pxCircle(ctx, b.x, b.y, 6, b.color || '#ff2a8a'); pxCircle(ctx, b.x, b.y, 3, '#ffffff');
      break;
    default:
      pxCircle(ctx, b.x, b.y, 4, '#07050f'); pxCircle(ctx, b.x, b.y, 3, b.color || '#ff2a8a'); pxRect(ctx, b.x - 1, b.y - 1, 2, 2, '#ffffff');
  }
}

// neon bloom passes (called between beginGlow/endGlow)
const SHOT_GLOW = { zero: '#ff2a8a', crit: '#ffe14d', drone: '#39ff88', ally: '#39ff88', mirror: '#d1a8ff', pellet: '#ff8a1f', rocket: '#ffb43a' };
function glowPlayerBullet(ctx, b) { glow(ctx, b.x, b.y, SHOT_GLOW[b.kind] || '#29f0ff', b.kind === 'zero' ? 26 : b.kind === 'rocket' ? 18 : 12, 0.34); }
function glowEnemyBullet(ctx, b) {
  const col = b.color || (b.kind === 'fast' ? '#9a4dff' : b.kind === 'missile' || b.kind === 'mortar' ? '#ff8a1f' : '#ff2a8a');
  glow(ctx, b.x, b.y - (b.h || 0), col, b.kind === 'big' ? 20 : 12, 0.45);
}

// --- data shards (currency) --------------------------------------------------

function updateShards(list, dt, game) {
  const p = game.player, magnet = game.stats.magnet;
  for (const s of list) {
    s.life -= dt; s.t += dt;
    s.vx -= s.vx * 3 * dt; s.vy -= s.vy * 3 * dt;
    if (p && !p.dead && s.t > 0.25) {
      const d = dist(s.x, s.y, p.x, p.y);
      if (game.vacuum || d < magnet) {
        const a = angleTo(s.x, s.y, p.x, p.y);
        const pull = (game.vacuum ? 620 : 480 * (1 - d / magnet) + 130) * dt * 4;
        s.vx += Math.cos(a) * pull; s.vy += Math.sin(a) * pull;
        const sp = Math.hypot(s.vx, s.vy), max = game.vacuum ? 620 : 330;
        if (sp > max) { s.vx *= max / sp; s.vy *= max / sp; }
      }
      if (d < 11) { s.dead = true; game.collectShard(s); }
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.life <= 0) s.dead = true;
  }
}

function drawShard(ctx, s, time) {
  if (s.life < 2 && Math.floor(time * 12) % 2) return;
  const big = s.v >= 5, c = big ? '#ffe14d' : '#29f0ff', hi = Math.floor(time * 8 + s.seed) % 3 === 0;
  const x = Math.round(s.x), y = Math.round(s.y + Math.sin(time * 5 + s.seed) * 1.5), r = big ? 5 : 3;
  for (let i = -r; i <= r; i++) { const hw = Math.ceil((r - Math.abs(i)) * 0.7); pxRect(ctx, x - hw, y + i, hw * 2 + 1, 1, '#07050f'); }
  for (let i = -r + 1; i < r; i++) { const hw = Math.floor((r - 1 - Math.abs(i)) * 0.8); pxRect(ctx, x - hw, y + i, hw * 2 + 1, 1, i < 0 ? '#ffffff' : hi ? '#ffffff' : c); }
}

function drawHealPickup(ctx, pk, time) {
  if (pk.life < 3 && Math.floor(time * 10) % 2 === 0) return;
  const y = pk.y + Math.round(Math.sin(time * 4 + pk.x) * 2);
  drawShadow(ctx, pk.x, pk.y + 9, 6, 2, 0.4);
  pxRect(ctx, pk.x - 7, y - 7, 14, 14, '#07050f');
  pxRect(ctx, pk.x - 6, y - 6, 12, 12, '#ff3344'); pxRect(ctx, pk.x - 6, y - 6, 12, 2, '#ff8a9a');
  pxRect(ctx, pk.x - 1, y - 4, 2, 8, '#ffffff'); pxRect(ctx, pk.x - 4, y - 1, 8, 2, '#ffffff');
  if (pk.v > 1) { pxRing(ctx, pk.x, y, 12 + (Math.floor(time * 4) % 2), '#ff8a9a'); drawText(ctx, '+2', pk.x + 10, y - 12, '#ffffff', 1); }
}

// ---------------------------------------------------------------------------
// Citizens. 'trance': hooked on Mindlink, dash through them to cut the link.
// 'escort': follows a route and needs protection. 'free': walks off home.
// ---------------------------------------------------------------------------
class Civilian {
  constructor(x, y, key) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.t = rand(0, 3);
    this.state = 'trance';
    this.retarget = 0; this.tx = x; this.ty = y;
    this.seed = Math.random() * 10;
    this.dead = false; this.r = 7; this.fade = 1;
    this.key = key || pick(CIV_KEYS);
    this.face = Math.PI / 2; this.walkT = rand(0, 4);
    this.hp = this.maxHp = 5; this.flash = 0;
  }
  walk(tx, ty, sp, dt) {
    const a = angleTo(this.x, this.y, tx, ty);
    this.vx += (Math.cos(a) * sp - this.vx) * Math.min(1, dt * 4);
    this.vy += (Math.sin(a) * sp - this.vy) * Math.min(1, dt * 4);
    if (sp > 0) this.face = a;
  }
  update(dt, game) {
    this.t += dt; this.flash -= dt;
    if (this.state === 'trance') {
      if ((this.retarget -= dt) <= 0) { this.retarget = rand(2, 4); this.tx = this.x + rand(-90, 90); this.ty = this.y + rand(-60, 60); }
      this.walk(this.tx, this.ty, dist(this.x, this.y, this.tx, this.ty) > 5 ? 18 : 0, dt);
    } else if (this.state === 'free') {
      const out = World.spots.E || World.spots.P || { x: ARENA.x1, y: ARENA.cy };
      const s = World.kind === 'field' && this.route ? World.step(this.route, this.x, this.y) : null;
      if (World.kind === 'field' && !this.route) this.route = World.field(out.x, out.y);
      this.walk(s ? s.x : out.x, s ? s.y : out.y, 62, dt);
      if (this.t > 2.4) this.fade -= dt * 0.7;
      if (this.fade <= 0) this.dead = true;
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (Math.hypot(this.vx, this.vy) > 6) this.walkT += dt * Math.min(8, Math.hypot(this.vx, this.vy) / 8);
    World.push(this, 6);
    this.x = clamp(this.x, ARENA.x0 + 8, ARENA.x1 - 8); this.y = clamp(this.y, ARENA.y0 + 6, ARENA.y1 - 8);
  }
  free() { this.state = 'free'; this.t = 0; }
  get sortY() { return this.y + GO; }
  draw(ctx, time) {
    const set = humanSet(this.key), f = facing(this.face), moving = Math.hypot(this.vx, this.vy) > 6;
    ctx.globalAlpha = clamp(this.fade, 0, 1);
    if (this.fade >= 1) drawShadow(ctx, this.x, this.y + 11, 8, 3, 0.4);
    ctx.globalAlpha = clamp(this.fade, 0, 1);
    drawSprite(ctx, set[f.dir][moving ? Math.floor(this.walkT) % 4 : 0], this.x, this.y - 7, this.flash > 0, f.flip);
    ctx.globalAlpha = 1;
  }
  drawOver(ctx, time) {
    const y = this.y - 33;
    if (this.state === 'trance') {
      const k = Math.floor(time * 3 + this.seed) % 4;
      pxRect(ctx, this.x - 6, y - 3, 12, 9, '#07050f'); pxRect(ctx, this.x - 5, y - 2, 10, 7, '#ff2a8a'); drawHeart(ctx, this.x, y + 1, k ? '#ffffff' : '#ffb0d8');
      if (k === 1) for (let i = 0; i < 3; i++) pxRect(ctx, this.x - 1, y + 8 + i * 3, 2, 1, '#ff8fc8');
    } else if (this.state === 'escort') {
      const w = 16; pxRect(ctx, this.x - w / 2 - 1, y + 2, w + 2, 4, '#07050f'); pxRect(ctx, this.x - w / 2, y + 3, Math.round(w * Math.max(0, this.hp) / this.maxHp), 2, this.hp <= 2 ? '#ff3344' : '#39ff88');
    }
  }
}

// --- particles & fx ----------------------------------------------------------

function updateParticles(list, dt) {
  for (const p of list) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.grav) p.vy += p.grav * dt;
    const drag = Math.min(1, (p.drag ?? 4) * dt);
    p.vx -= p.vx * drag; p.vy -= p.vy * drag;
    if (p.life <= 0 && p.stamp && World.dctx) { World.dctx.globalAlpha = 0.8; pxRect(World.dctx, p.x, p.y, 2, 1, p.color); World.dctx.globalAlpha = 1; }
  }
}

function drawParticle(ctx, p) {
  const sz = Math.max(1, Math.round(p.size * Math.max(0.35, p.life / p.max)));
  pxRect(ctx, p.x - sz / 2, p.y - sz / 2, sz, sz, p.color);
}

function drawRing(ctx, ring) {
  const t = 1 - ring.life / ring.max, r = lerp(ring.r0, ring.r1, 1 - (1 - t) * (1 - t));
  pxRing(ctx, ring.x, ring.y, r, ring.color);
  if (r > 8 && t < 0.7) pxRing(ctx, ring.x, ring.y, r - 1, ring.color);
}

// jagged lightning between two points
function makeBolt(x0, y0, x1, y1) {
  const pts = [{ x: x0, y: y0 }];
  const n = Math.max(2, Math.round(dist(x0, y0, x1, y1) / 10));
  const a = angleTo(x0, y0, x1, y1) + Math.PI / 2;
  for (let i = 1; i < n; i++) { const t = i / n, j = rand(-7, 7); pts.push({ x: lerp(x0, x1, t) + Math.cos(a) * j, y: lerp(y0, y1, t) + Math.sin(a) * j }); }
  pts.push({ x: x1, y: y1 });
  return { pts, life: 0.18, max: 0.18 };
}

function drawBolt(ctx, b) {
  const hot = b.life > b.max * 0.5;
  for (let i = 0; i < b.pts.length - 1; i++) {
    const p = b.pts[i], q = b.pts[i + 1];
    pxLine(ctx, p.x, p.y, q.x, q.y, hot ? '#ffe14d' : '#ff8a1f', 3);
    pxLine(ctx, p.x, p.y, q.x, q.y, '#ffffff', 1);
  }
}

// data link drawn when a quickhack lands
function drawLink(ctx, l) {
  const k = l.life / l.max, x1 = l.e.x, y1 = l.e.y - 4;
  for (let i = 0; i <= 1; i += 0.03) {
    if ((i * 33 + l.life * 60 | 0) % 3 === 0) continue;
    const j = Math.sin(i * 14 + l.life * 40) * 5 * k;
    pxRect(ctx, lerp(l.x0, x1, i) + j, lerp(l.y0, y1, i) - j, 2, 2, i > 1 - k ? '#ffffff' : l.color);
  }
}
