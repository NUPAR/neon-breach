'use strict';
// ---------------------------------------------------------------------------
// Wave objectives. They never end the run: doing well earns a bonus (shards and
// lower load), doing badly only loses it.
//
// An objective has: done (the wave may end), ok (bonus earned), title(),
// status() for the radio strip, progress (0..1 or null), markers() for the edge
// arrows / minimap, and optional update / draw / drawOver / lights / lure.
// ---------------------------------------------------------------------------

class Objective {
  constructor(def, game) { this.def = def; this.type = def.obj; this.t = 0; this.done = false; this.ok = null; this.progress = null; }
  title() { return T(`obj_${this.type}`); }
  status(game) { return T('obj_left', game.foesLeft()); }
  update(dt) { this.t += dt; }
  markers() { return []; }
  finish(game, ok) { if (this.done) return; this.done = true; this.ok = ok; if (ok) game.objectiveBonus(this); }
}

class ClearObjective extends Objective {
  constructor(def, game) { super(def, game); this.done = true; }
}

// stand next to each device until it is cracked (ad projectors: destroy them)
class NodesObjective extends Objective {
  constructor(def, game) {
    super(def, game);
    this.style = def.style;
    this.par = def.style === 'ad' ? 80 : 75;
    this.nodes = def.style === 'ad'
      ? World.solids.filter((s) => s.kind === 'J').map((s) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2, solid: s, k: 0, done: false }))
      : World.spots.N.map((n) => ({ x: n.x, y: n.y, k: 0, done: false, seed: Math.random() * 9 }));
  }
  title() { return T(`obj_nodes_${this.style}`); }
  get count() { return this.nodes.filter((n) => n.done).length; }
  status() { return T('obj_nodes_n', this.count, this.nodes.length) + (this.t < this.par && !this.done ? `   ${T('obj_par', Math.ceil(this.par - this.t))}` : ''); }
  update(dt, game) {
    super.update(dt);
    const p = game.player;
    this.active = null;
    for (const n of this.nodes) {
      if (n.done) continue;
      if (n.solid) { if (!n.solid.dead) continue; } else {
        if (p.dead || dist2(n.x, n.y, p.x, p.y + 4) > 44 * 44) continue;
        this.active = n;
        n.k += dt / 2.6;
        if (Math.random() < 0.4) { const a = rand(0, TAU); game.particles.push({ x: n.x + Math.cos(a) * 40, y: n.y + Math.sin(a) * 30, vx: -Math.cos(a) * 90, vy: -Math.sin(a) * 70, life: 0.4, max: 0.4, color: NODE_COL[this.style], size: 2, drag: 0 }); }
        if ((this.tick = (this.tick || 0) - dt) <= 0) { this.tick = 0.3; Sound.sfx('hover'); }
        if (n.k < 1) continue;
      }
      n.done = true;
      this.nodeDone(n, game);
    }
    this.progress = this.active ? this.active.k : this.count / this.nodes.length;
    if (!this.done && this.count === this.nodes.length) this.finish(game, this.t <= this.par);
  }
  nodeDone(n, game) {
    const p = game.player, c = NODE_COL[this.style];
    p.ram = Math.min(game.stats.maxRam, p.ram + 3); p.en = Math.min(game.stats.maxEn, p.en + 30);
    for (let i = 0; i < 2; i++) game.rings.push({ x: n.x, y: n.y - 6, r0: 6, r1: 60 + i * 24, life: 0.45 + i * 0.1, max: 0.45 + i * 0.1, color: i ? '#ffffff' : c });
    game.spawnShards(n.x, n.y, 4);
    game.emitText(n.x, n.y - 30, T(`node_done_${this.style}`), c);
    Sound.sfx('phase');
    if (this.style === 'pod') for (let i = 0; i < 2; i++) { const cv = new Civilian(n.x + (i ? 12 : -12), n.y + 10); game.civilians.push(cv); game.freeCivilian(cv); }
    if (this.style === 'knot') game.emitText(n.x, n.y - 44, L(pick(KNOT_LINES)), '#ffe9a8');
  }
  markers() { return this.nodes.filter((n) => !n.done).map((n) => ({ x: n.x, y: n.y, c: NODE_COL[this.style] })); }
  lights(out) { if (this.style !== 'ad') for (const n of this.nodes) out.push({ x: n.x, y: n.y, r: 70, c: n.done ? '#a8ffd0' : NODE_COL[this.style], a: 0.5 }); }
  draw(ctx, time) { // floor ring
    if (this.style === 'ad') return;
    for (const n of this.nodes) {
      const c = n.done ? '#2a6a50' : NODE_COL[this.style];
      ctx.globalAlpha = n.done ? 0.35 : 0.5; for (let a = 0; a < TAU; a += 0.16) if (n.done || Math.floor(a * 6 - time * 5) % 3) pxRect(ctx, n.x + Math.cos(a) * 40, n.y + 4 + Math.sin(a) * 26, 2, 1, c); ctx.globalAlpha = 1;
      if (n.k > 0 && !n.done) for (let a = 0; a < TAU * n.k; a += 0.05) pxRect(ctx, n.x + Math.cos(a - 1.57) * 36, n.y + 4 + Math.sin(a - 1.57) * 23, 2, 2, '#ffffff');
    }
  }
  // standing devices, sorted with the other solids
  things(out) { if (this.style !== 'ad') for (const n of this.nodes) out.push({ sortY: n.y + 8, draw: (c, t) => drawNode(c, this.style, n, t) }); }
}
const NODE_COL = { jammer: '#ff8a1f', lock: '#39ff88', ad: '#ff8fc8', pod: '#ffe9a8', knot: '#ff8fc8' };
const KNOT_LINES = [
  { en: '"the smell of rice at six"', ko: '"여섯 시의 밥 냄새"' }, { en: '"dad\'s bad whistle"', ko: '"아빠의 엉터리 휘파람"' },
  { en: '"the last day of summer"', ko: '"여름의 마지막 날"' }, { en: '"a dog called Kong"', ko: '"콩이라는 강아지"' },
];

function drawNode(ctx, style, n, time) {
  const x = Math.round(n.x), y = Math.round(n.y), on = n.done, bl = Math.floor(time * 5 + n.seed) % 2;
  drawShadow(ctx, x, y + 9, 15, 5, 0.45);
  if (style === 'jammer') {
    pxRect(ctx, x - 9, y - 2, 18, 11, '#07050f'); pxRect(ctx, x - 8, y - 1, 16, 9, '#5a6488'); pxRect(ctx, x - 8, y - 1, 16, 3, '#8a96b8'); pxRect(ctx, x - 2, y - 30, 4, 29, '#07050f'); pxRect(ctx, x - 1, y - 29, 2, 28, '#9aa6c8');
    for (let i = 0; i < 3; i++) { pxRect(ctx, x - 7 + i, y - 27 + i * 6, 14 - i * 2, 2, '#07050f'); pxRect(ctx, x - 6 + i, y - 27 + i * 6, 12 - i * 2, 1, on ? '#39ff88' : '#ff8a1f'); }
    pxCircle(ctx, x, y - 31, 3, on ? '#39ff88' : bl ? '#ff3344' : '#7a1420');
    if (!on) for (let i = 0; i < 2; i++) { const r = ((time * 26 + i * 14) % 28) + 5; ctx.globalAlpha = 1 - r / 34; pxRing(ctx, x, y - 31, r, '#ff8a1f'); ctx.globalAlpha = 1; }
  } else if (style === 'lock') {
    pxRect(ctx, x - 13, y - 26, 26, 34, '#07050f'); pxRect(ctx, x - 12, y - 25, 24, 32, '#1c3a34'); pxRect(ctx, x - 12, y - 25, 24, 3, '#3a6a5e'); pxRect(ctx, x - 9, y - 19, 18, 13, '#06120e');
    if (on) { drawText(ctx, 'OK', x - 7, y - 17, '#39ff88', 2); } else { pxRect(ctx, x - 4, y - 13, 8, 6, bl ? '#ff3344' : '#ff8a90'); pxRing(ctx, x, y - 14, 3, '#ff3344'); }
    for (let i = 0; i < 4; i++) pxRect(ctx, x - 9 + i * 5, y - 2, 3, 3, on ? '#39ff88' : i < n.k * 4 ? '#ffe14d' : '#2a5a4c');
  } else if (style === 'pod') {
    pxRect(ctx, x - 14, y - 34, 28, 43, '#07050f'); pxRect(ctx, x - 13, y - 33, 26, 41, '#3a4668'); pxRect(ctx, x - 13, y - 33, 26, 3, '#6a7aa8');
    pxRect(ctx, x - 9, y - 28, 18, 30, on ? '#12182c' : '#2a5a7a'); if (!on) { pxRect(ctx, x - 8, y - 27, 16, 28, '#4a9ab8'); const s = humanSet(CIV_KEYS[Math.floor(n.seed) % CIV_KEYS.length])[0][0]; ctx.globalAlpha = 0.75; ctx.drawImage(s.img, Math.round(x - s.w / 2), y - 14 - Math.round(s.h / 2) + Math.round(Math.sin(time * 2 + n.seed))); ctx.globalAlpha = 1; pxRect(ctx, x - 7, y - 26, 2, 20, '#c8f4ff'); }
    pxRect(ctx, x - 9, y + 4, 18, 2, on ? '#39ff88' : bl ? '#9a4dff' : '#5a2aa8');
  } else {
    const h = Math.sin(time * 2 + n.seed) * 3;
    for (let k = 0; k < 14; k++) { const a = k * 0.9 + time * (on ? 0.4 : 1.4), r = on ? 15 + (k % 3) * 3 : 9 + (k % 4) * 2; pxRect(ctx, x + Math.cos(a) * r - 2, y - 14 + h + Math.sin(a * 1.3) * r * 0.8 - 2, 4, 4, '#07050f'); pxRect(ctx, x + Math.cos(a) * r - 1, y - 14 + h + Math.sin(a * 1.3) * r * 0.8 - 1, 2, 2, on ? '#ffe9a8' : k % 2 ? '#ff2a8a' : '#ff8fc8'); }
    pxCircle(ctx, x, y - 14 + h, 5, on ? '#ffffff' : '#a81c54'); pxCircle(ctx, x - 1, y - 15 + h, 3, on ? '#ffe9a8' : '#ff8fc8');
  }
}

// keep the enemies off the relay while the code uploads
class DefendObjective extends Objective {
  constructor(def, game) {
    super(def, game);
    this.need = def.time;
    this.solid = World.solids.find((s) => s.kind === 'R');
    const r = World.spots.R;
    this.relay = { x: r.x, y: r.y, vx: 0, vy: 0, hp: 100, max: 100, flow: null, isRelay: true };
    this.progress = 0;
    game.relayGuard = this;
  }
  status(game) { return this.done ? T('obj_left', game.foesLeft()) : T('obj_defend_n', Math.floor(this.progress * 100), Math.max(0, Math.ceil(this.relay.hp))); }
  lure(e, game) {
    if (this.done || e.isBoss || e.phased || (e.seed * 10) % 10 > 5.5) return null;
    const p = game.player;
    return dist2(e.x, e.y, p.x, p.y) > 90 * 90 ? this.relay : null;
  }
  damage(n, game) {
    if (this.done) return;
    this.relay.hp -= n; this.solid.flash = 0.08;
    if ((this.warnT || 0) < this.t) { this.warnT = this.t + 1.2; Sound.sfx('alarm'); }
    if (this.relay.hp <= 0) {
      this.relay.hp = 0;
      game.explode(this.relay.x, this.relay.y - 20, ['#ff8a1f', '#ffe14d', '#ffffff'], 24, 1.4);
      game.say('obj_relay_down');
      this.finish(game, false);
    }
  }
  update(dt, game) {
    super.update(dt);
    if (this.done) return;
    const r = this.relay;
    if (this.gridV !== World.gridV) { this.gridV = World.gridV; r.flow = World.field(r.x, r.y); }
    for (const e of game.enemies) if (!e.dead && !e.ally && e.contact && !e.phased && dist2(e.x, e.y, r.x, r.y) < (e.r + 30) ** 2) { this.damage(5 * dt, game); if (Math.random() < 0.2) game.sparks(r.x + rand(-14, 14), r.y - rand(0, 30), '#ffe14d', 1); }
    this.progress = Math.min(1, this.progress + dt / this.need);
    if (Math.random() < 0.3) game.particles.push({ x: r.x + rand(-12, 12), y: r.y - 10, vx: 0, vy: rand(-90, -40), life: 0.7, max: 0.7, color: pick(['#ffe9a8', '#a8ffd0', '#ffffff']), size: 2, drag: 0 });
    if (this.progress >= 1) {
      game.say('obj_upload_ok');
      this.finish(game, true);
      game.uploadPulse(r.x, r.y - 14);
    }
  }
  markers() { return this.done ? [] : [{ x: this.relay.x, y: this.relay.y, c: '#ffe9a8' }]; }
  lights(out) { out.push({ x: this.relay.x, y: this.relay.y, r: 110, c: '#ffe9a8', a: 0.4 + this.progress * 0.5 }); }
  drawOver(ctx, time) {
    if (this.done) return;
    const { x, y, hp } = this.relay, w = 46;
    for (let i = 0; i < 3; i++) { const k = (time * 0.8 + i / 3) % 1; ctx.globalAlpha = 1 - k; pxRing(ctx, x, y - 20 - k * 40, 6 + k * 10, '#ffe9a8'); } ctx.globalAlpha = 1;
    pxRect(ctx, x - w / 2 - 2, y - 62, w + 4, 11, '#07050f');
    pxRect(ctx, x - w / 2, y - 60, Math.round(w * hp / 100), 3, hp < 35 ? '#ff3344' : '#39ff88');
    pxRect(ctx, x - w / 2, y - 56, Math.round(w * this.progress), 3, '#ffe9a8');
  }
}

// walk with the residents to the exit. Anyone who falls is pulled back into
// the trance and can be woken again with a dash.
class EscortObjective extends Objective {
  constructor(def, game) {
    super(def, game);
    const a = World.spots.A;
    this.fell = 0; this.saved = 0;
    this.people = Array.from({ length: def.n }, (_, i) => { const c = new Civilian(a.x + (i % 2) * 22, a.y - Math.floor(i / 2) * 22, null); c.state = 'escort'; c.vip = true; c.order = i; return c; });
    game.civilians.push(...this.people);
    this.exit = World.spots.E;
  }
  status() { return T('obj_escort_n', this.saved, this.people.length) + (this.people.some((c) => c.state === 'trance') ? `   ${T('obj_rewake')}` : this.wait ? `   ${T('obj_wait')}` : ''); }
  lure(e, game) {
    if ((e.seed * 10) % 10 > 4.5) return null;
    let best = null, bd = 170 * 170;
    for (const c of this.people) { if (c.state !== 'escort') continue; const d = dist2(e.x, e.y, c.x, c.y); if (d < bd) { bd = d; best = c; } }
    if (best) best.flow = null;
    return best;
  }
  update(dt, game) {
    super.update(dt);
    if (this.done) return;
    if (this.gridV !== World.gridV) { this.gridV = World.gridV; this.flow = World.field(this.exit.x, this.exit.y - 8); }
    const p = game.player;
    this.wait = true;
    for (const c of this.people) {
      if (c.state !== 'escort') continue;
      const near = dist2(c.x, c.y, p.x, p.y) < 150 * 150;
      if (near) this.wait = false;
      if (dist2(c.x, c.y, this.exit.x, this.exit.y) < 34 * 34) {
        c.free(); c.t = 2; c.out = true; this.saved++;
        game.countFreed(c);
        continue;
      }
      const s = near ? World.step(this.flow, c.x, c.y) || this.exit : null;
      c.walk(s ? s.x + (c.order % 2) * 5 : c.x, s ? s.y : c.y, s ? 58 + c.order * 2 : 0, dt);
    }
    // keep the group from standing inside each other
    for (let i = 0; i < this.people.length; i++) for (let j = i + 1; j < this.people.length; j++) { const a = this.people[i], b = this.people[j], d = dist(a.x, a.y, b.x, b.y); if (d < 15 && d > 0) { const k = (15 - d) / d * 0.5; a.x -= (b.x - a.x) * k; a.y -= (b.y - a.y) * k; b.x += (b.x - a.x) * k; b.y += (b.y - a.y) * k; } }
    this.progress = this.saved / this.people.length;
    if (this.saved === this.people.length) { game.say(this.fell ? 'obj_escort_part' : 'obj_escort_ok'); this.finish(game, this.fell < 2); }
  }
  // game calls this when an escorted citizen runs out of health
  down(c, game) {
    this.fell++;
    c.state = 'trance'; c.hp = c.maxHp; c.vx = c.vy = 0;
    game.emitText(c.x, c.y - 40, T('relinked'), '#ff8fc8');
    Sound.sfx('glitch');
  }
  markers() {
    if (this.done) return [];
    const m = this.people.filter((c) => c.state === 'trance').map((c) => ({ x: c.x, y: c.y, c: '#ff8fc8' }));
    const g = this.people.find((c) => c.state === 'escort');
    if (g) m.push({ x: g.x, y: g.y, c: '#a8ffd0' });
    m.push({ x: this.exit.x, y: this.exit.y, c: '#39ff88' });
    return m;
  }
  lights(out) { out.push({ x: this.exit.x, y: this.exit.y, r: 90, c: '#39ff88', a: 0.7 }); }
  draw(ctx, time) { // exit gate on the floor
    const { x, y } = this.exit;
    for (let i = 0; i < 3; i++) { const k = (time * 0.7 + i / 3) % 1; ctx.globalAlpha = (1 - k) * 0.7; pxRing(ctx, x, y + 4, 8 + k * 26, '#39ff88'); } ctx.globalAlpha = 1;
    pxRect(ctx, x - 16, y - 2, 32, 12, '#0c3a22'); pxRect(ctx, x - 15, y - 1, 30, 10, '#146a3a'); drawText(ctx, 'EXIT', x, y + 2, Math.floor(time * 3) % 2 ? '#ffffff' : '#a8ffd0', 1, 'center');
  }
}

// a data courier runs off with something that belongs to Lumen
class ChaseObjective extends Objective {
  constructor(def, game) {
    super(def, game);
    this.left = def.time;
    this.golden = !!def.golden;
    const p = game.player, s = World.freeSpot(p.x, p.y, 150, 260);
    const b = this.bot = new CourierBot(s.x, s.y);
    b.scaleHp(game.threat);
    b.vip = true;
    game.enemies.push(b);
    game.rings.push({ x: b.x, y: b.y, r0: 40, r1: 6, life: 0.6, max: 0.6, color: '#ffe14d' });
  }
  title() { return T(this.golden ? 'obj_chase_gold' : 'obj_chase'); }
  status(game) { return this.done ? T('obj_left', game.foesLeft()) : T('obj_chase_n', Math.max(0, Math.ceil(this.left))); }
  update(dt, game) {
    super.update(dt);
    if (this.done) return;
    this.left -= dt;
    this.progress = clamp(this.left / this.def.time, 0, 1);
    if (this.bot.dead || this.bot.ally) { game.say('obj_chase_ok'); this.finish(game, true); return; }
    if (this.left <= 0) {
      this.bot.dead = true;
      game.derez(this.bot.x, this.bot.y, this.bot.still(), 1);
      game.rings.push({ x: this.bot.x, y: this.bot.y, r0: 4, r1: 60, life: 0.5, max: 0.5, color: '#ffe14d' });
      Sound.sfx('glitch');
      game.say('obj_chase_fail');
      this.finish(game, false);
    }
  }
  markers() { return this.done ? [] : [{ x: this.bot.x, y: this.bot.y, c: '#ffe14d' }]; }
  lights(out) { if (!this.done) out.push({ x: this.bot.x, y: this.bot.y, r: 80, c: '#ffe14d', a: 0.8 }); }
}

const OBJECTIVES = { clear: ClearObjective, nodes: NodesObjective, defend: DefendObjective, escort: EscortObjective, chase: ChaseObjective };
