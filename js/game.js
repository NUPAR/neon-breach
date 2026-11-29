'use strict';
// ---------------------------------------------------------------------------
// Game: state machine, main loop, combat rules, cinematics.
//
// states : title | archive | narration | scene | play | pause | clinic |
//          breach | gameover | endingStats
// phases (inside play): intro | wave | waveBreak | bossWarn | bossIntro |
//                       boss | bossDeath | purify | dying
// ---------------------------------------------------------------------------

const STEP = 1 / 60;
const WAVES_PER_STAGE = 3;
const INTRO_DUR = 4.6;
const ADAPT_WEIGHT = 0.5;             // how strongly Nexus adapts to the build
const ADAPT_MAX = 8;
let S = 2;                            // device pixels per logical pixel
const glitchBuf = makeCanvas(1, 1);
const gctx = glitchBuf.getContext('2d');

const Game = {
  state: 'title',
  phase: '',
  phaseT: 0,
  stageIndex: 0,
  stage: STAGES[0],
  wave: 0,
  spawnList: [],
  spawnT: 0,
  score: 0,
  run: { implants: {}, load: 0, shards: 0, repairs: 0, freed: 0, memories: [] },
  stats: computeStats({}),
  threat: 1,
  adapt: 1,
  snapshot: null,
  flags: {},
  time: 0,
  playTime: 0,
  stateT: 0,
  shake: 0,
  hitstop: 0,
  flashT: 0,
  flashMax: 1,
  flashColor: '#fff',
  glitchT: 0,
  rewriteT: 0,
  slowT: 0,
  overloadT: 0,
  combo: 0,
  comboT: 0,
  banner: null,
  boss: null,
  bossFxT: 0,
  introT: 0,
  cam: { z: 1, x: ARENA.cx, y: ARENA.cy },
  bg: null,
  bgPure: null,
  amb: null,
  pure: false,
  purifyX: 0,
  vacuum: false,
  kills: 0,
  breachScore: 0,
  endingType: 'human',
  newBest: false,
  toast: null,
  trans: null,
  player: null,
  enemies: [],
  telegraphs: [],
  pBullets: [],
  eBullets: [],
  particles: [],
  rings: [],
  pickups: [],
  civilians: [],
  echo: null,
  echoPending: null,
  psaT: 0,
  psaI: 0,
  shardList: [],
  texts: [],
  bolts: [],
  arcNodes: [],

  // --- flow ------------------------------------------------------------------
  setState(s) { this.state = s; this.stateT = 0; },

  // glitch wipe; the callback runs at the midpoint while the screen is covered
  transitionTo(fn) {
    if (this.trans) return;
    this.trans = { t: 0, dur: 0.55, fn, fired: false };
    Sound.sfx('glitch');
  },

  menuSelect(key) {
    Sound.sfx('select');
    if (key === 'menu_start') {
      this.transitionTo(() => {
        this.setState('narration');
        Narration.open(PROLOGUE, () => this.transitionTo(() => this.startCampaign()), 'dark');
      });
    } else if (key === 'menu_lang') {
      setLanguage(LANG === 'en' ? 'ko' : 'en');
    } else if (key === 'menu_full') {
      toggleFullscreen();
    } else if (key === 'menu_archive') {
      Archive.reading = null;
      this.setState('archive');
    }
  },

  startCampaign() {
    this.score = 0;
    this.run = { implants: {}, load: 0, shards: 0, repairs: 0, freed: 0, memories: [] };
    this.stats = computeStats({});
    this.flags = {};
    this.kills = 0;
    this.playTime = 0;
    this.openScene('briefing', () => this.transitionTo(() => this.startStage(0)));
  },

  openScene(key, onDone) {
    this.setState('scene');
    Scene.open(key, this, onDone);
    Sound.music(SCENES[key].music || 'safehouse');
  },

  retryStage() {
    const s = this.snapshot;
    this.run = { implants: { ...s.implants }, load: s.load, shards: s.shards, repairs: s.repairs, freed: s.freed, memories: s.memories.slice() };
    this.score = s.score;
    this.startStage(this.stageIndex);
  },

  toTitle() {
    this.setState('title');
    Comms.clear();
    Sound.music('title');
  },

  updateThreat() {
    const power = estimatePower(this.stats, this.run.load) / BASE_POWER;
    this.adapt = Math.min(ADAPT_MAX, 1 + ADAPT_WEIGHT * Math.max(0, power - 1));
    this.threat = this.stage.hpMul * this.adapt;
    if (this.adapt >= 1.5 && !this.flags.threat) { this.flags.threat = true; Comms.say('threat'); }
  },

  startStage(i) {
    this.stageIndex = i;
    this.stage = STAGES[i];
    const r = this.run;
    r.freed = r.freed || 0;
    r.memories = r.memories || [];
    this.snapshot = { implants: { ...r.implants }, load: r.load, shards: r.shards, repairs: r.repairs, score: this.score, freed: r.freed, memories: r.memories.slice() };
    this.civilians = [];
    this.echo = null;
    this.echoPending = null;
    this.psaT = 26;
    this.psaI = randInt(0, 3);
    this.stats = computeStats(r.implants);
    this.player = new Player(ARENA.cx, ARENA.y1 - 24, this.stats);
    this.enemies = [];
    this.telegraphs = [];
    this.pBullets = [];
    this.eBullets = [];
    this.particles = [];
    this.rings = [];
    this.pickups = [];
    this.shardList = [];
    this.texts = [];
    this.bolts = [];
    this.arcNodes = [];
    this.boss = null;
    this.wave = 0;
    this.spawnList = [];
    this.combo = this.comboT = 0;
    this.hitstop = this.shake = this.flashT = this.slowT = this.overloadT = this.rewriteT = 0;
    this.cam = { z: 1, x: ARENA.cx, y: ARENA.cy };
    this.vacuum = false;
    this.pure = false;
    this.bg = buildBackground(this.stage, false);
    this.bgPure = buildBackground(this.stage, true);
    this.amb = new Ambience(this.stage, false);
    Comms.clear();
    this.updateThreat();
    this.setState('play');
    this.setPhase('intro', 2.8);
    this.showBanner(`SECTOR 0${this.stage.id}`, stageName(this.stage), 2.8);
    Sound.music(this.stage.music);
    if (this.stage.theme === 'core') { Sound.sfx('dive'); this.glitchT = 0.6; }
    Comms.say(`s${this.stage.id}_intro`);
    if (this.stage.id > Save.data.furthest) { Save.data.furthest = this.stage.id; Save.write(); }
  },

  setPhase(name, t = 0) { this.phase = name; this.phaseT = t; },

  showBanner(title, sub, t, small = false) { this.banner = { title, sub, t, max: t, small }; },

  startWave(n) {
    this.wave = n;
    this.spawnList = buildSpawnList(this.stage.waves[n]);
    this.spawnT = 0.4;
    this.setPhase('wave');
    this.showBanner(`WAVE ${n + 1}/${WAVES_PER_STAGE}`, '', 1.3, true);
    Sound.sfx('wave');
    Comms.say(`s${this.stage.id}_w${n}`);
    this.spawnCivilians(this.stage.civilians[n] || 0);
    const echo = ECHOES.find((e) => e.sector === this.stage.id && e.wave === n);
    if (echo && !this.run.memories.includes(echo.id)) this.echoPending = { def: echo, t: 4 };
  },

  // --- citizens & memory echoes ------------------------------------------------
  spawnCivilians(n) {
    const p = this.player;
    for (let i = 0; i < n && this.civilians.length < 9; i++) {
      let x = ARENA.cx, y = ARENA.cy;
      for (let k = 0; k < 20; k++) {
        x = rand(ARENA.x0 + 14, ARENA.x1 - 14); y = rand(ARENA.y0 + 14, ARENA.y1 - 14);
        if (dist(x, y, p.x, p.y) > 50) break;
      }
      this.civilians.push(new Civilian(x, y));
    }
  },

  freeCivilian(c) {
    c.free();
    const run = this.run;
    run.freed++;
    Save.data.freed = (Save.data.freed || 0) + 1;
    Save.write();
    const before = run.load;
    run.load = Math.max(0, run.load - 3);
    this.updateThreat();
    this.spawnShards(c.x, c.y, 2);
    this.texts.push({ x: c.x, y: c.y - 12, text: L(pick(FREED_LINES)), life: 2, max: 2, color: '#ffe9a8', ui: true });
    if (before > run.load) this.texts.push({ x: c.x, y: c.y - 3, text: `LOAD -${before - run.load}`, life: 1, max: 1, color: '#39ff88' });
    this.rings.push({ x: c.x, y: c.y, r0: 3, r1: 18, life: 0.4, max: 0.4, color: '#ffe9a8' });
    Sound.sfx('heal');
    const p = this.player;
    if (run.freed % 5 === 0 && p.hp < this.stats.maxHp) {
      p.hp++;
      this.texts.push({ x: p.x, y: p.y - 14, text: T('freed_heal'), life: 1.4, max: 1.4, color: '#ff8fc8', ui: true });
    }
  },

  updateEcho(dt) {
    if (this.echoPending && this.phase === 'wave') {
      if ((this.echoPending.t -= dt) <= 0) {
        const p = this.player;
        let x = ARENA.cx, y = ARENA.cy;
        for (let k = 0; k < 20; k++) {
          x = rand(ARENA.x0 + 20, ARENA.x1 - 20); y = rand(ARENA.y0 + 20, ARENA.y1 - 20);
          if (dist(x, y, p.x, p.y) > 70) break;
        }
        this.echo = { def: this.echoPending.def, x, y, t: 0, life: 15 };
        this.echoPending = null;
        Sound.sfx('spawn');
      }
    }
    const e = this.echo;
    if (!e) return;
    e.t += dt;
    e.life -= dt;
    const p = this.player;
    const d = dist(e.x, e.y, p.x, p.y);
    // drifts lazily, and shies away a little when you get close
    e.x += Math.sin(e.t * 0.9) * 10 * dt;
    e.y += Math.cos(e.t * 0.7) * 8 * dt;
    if (d < 40 && d > 0) { e.x += ((e.x - p.x) / d) * 12 * dt; e.y += ((e.y - p.y) / d) * 12 * dt; }
    e.x = clamp(e.x, ARENA.x0 + 8, ARENA.x1 - 8);
    e.y = clamp(e.y, ARENA.y0 + 8, ARENA.y1 - 8);
    if (!p.dead && d < 10) {
      this.run.memories.push(e.def.id);
      Save.addUnique('memories', e.def.id);
      if (Save.data.memories.length >= ECHOES.length) this.unlockLogs('mem');
      Comms.cur = null;
      Comms.queue.unshift(e.def);
      this.toast = { text: T('echo_got', this.run.memories.length, ECHOES.length), t: 2.6, color: '#ffe9a8' };
      for (let i = 0; i < 3; i++) this.rings.push({ x: e.x, y: e.y, r0: 2 + i * 4, r1: 30 + i * 12, life: 0.5 + i * 0.1, max: 0.5 + i * 0.1, color: i % 2 ? '#ffffff' : '#ffe9a8' });
      this.flash('#ffe9a8', 0.2);
      Sound.sfx('purify');
      this.echo = null;
    } else if (e.life <= 0) {
      this.derez(e.x, e.y, SPR.pdrone, 0.5);
      this.echo = null;
    }
  },

  drawEcho(time) {
    const e = this.echo;
    if (!e || (e.life < 3 && Math.floor(time * 10) % 2)) return;
    const x = Math.round(e.x), y = Math.round(e.y + Math.sin(time * 3) * 1.5);
    beginGlow(ctx); glow(ctx, x, y, '#ffe9a8', 18, 0.45); endGlow(ctx);
    const r = 3 + (Math.floor(time * 6) % 2);
    for (let i = -r; i <= r; i++) {
      const hw = r - Math.abs(i);
      pxRect(ctx, x - hw, y + i, hw * 2 + 1, 1, Math.abs(i) < 2 ? '#ffffff' : '#ffe9a8');
    }
    pxRing(ctx, x, y, 7 + (time * 8) % 5, '#ffe9a8');
    if (Math.random() < 0.3) this.particles.push({ x: x + rand(-4, 4), y, vx: 0, vy: -16, life: 0.5, max: 0.5, color: '#fff4c8', size: 1 });
  },

  openClinic(mode, next) {
    Clinic.open(this, mode, next);
    this.setState('clinic');
    Sound.music('clinic');
  },

  closeClinic() {
    const next = Clinic.next;
    this.setState('play');
    if (next === 'wave') {
      this.startWave(this.wave + 1);
      Sound.music(this.stage.music);
    } else if (next === 'boss') {
      this.setPhase('bossWarn', 2.8);
      Sound.music(null);
      Sound.sfx('warning');
      Comms.say(`s${this.stage.id}_boss`);
    } else if (next === 'scene') {
      this.afterBreach();
    }
  },

  finishBreach(score) {
    this.breachScore = score;
    if (score > 0) this.openClinic('legend', 'scene');
    else {
      this.run.shards += 40;
      this.run.load = Math.max(0, this.run.load - 15);
      this.afterBreach();
    }
  },

  afterBreach() {
    this.transitionTo(() => this.openScene(`interlude${this.stage.id}`, () => this.transitionTo(() => this.startStage(this.stageIndex + 1))));
  },

  startEnding() {
    const type = this.endingType = this.run.load < 60 ? 'human' : 'machine';
    Save.addUnique('endings', type);
    this.saveBest();
    const lines = ENDINGS[type].slice();
    if (this.run.memories.length >= 6) lines.splice(ENDING_MEM[type].at + 1, 0, ENDING_MEM[type]);
    this.setState('narration');
    Narration.open(lines, () => this.transitionTo(() => {
      this.setState('credits');
      Credits.open(this, () => this.transitionTo(() => this.setState('endingStats')));
    }), 'dark');
    Sound.music('ending');
  },

  saveBest() {
    this.newBest = this.score > Save.data.best;
    if (this.newBest) { Save.data.best = this.score; Save.write(); }
  },

  unlockLogs(tag) {
    const fresh = Save.unlockLogs(tag);
    if (fresh.length) this.toast = { text: T('log_decrypted', L(fresh[fresh.length - 1].title)), t: 3.5, color: '#29f0ff' };
  },

  installCard(card) {
    const def = card.def, run = this.run;
    const cur = run.implants[def.id] || 0;
    const add = Math.min(card.stacks, def.max - cur);
    run.implants[def.id] = cur + add;
    run.load += card.load;
    const before = this.stats.synergies;
    this.stats = computeStats(run.implants);
    const p = this.player;
    if (def.id === 'core_hp') p.hp += add;
    p.hp = Math.min(p.hp, this.stats.maxHp);
    if (def.id === 'core_shield') p.shieldUp = true;
    Save.addUnique('implants', def.id);
    Sound.sfx('install');
    this.glitchT = 0.2;
    for (const id of this.stats.synergies) {
      if (!before.includes(id)) {
        Save.addUnique('synergies', id);
        this.toast = { text: T('synergy_on', L(SYNERGY_BY_ID[id].name)), t: 3, color: TAGS[SYNERGY_BY_ID[id].tag].color };
        Sound.sfx('phase');
      }
    }
    if (run.load >= 80 && !this.flags.loadHigh) { this.flags.loadHigh = true; Comms.say('load_high'); }
    this.updateThreat();
  },

  // --- combat helpers used by entities ----------------------------------------
  playerDamage() {
    return this.stats.dmg * loadDamageBonus(this.run.load, this.stats) * (this.overloadT > 0 ? 2 : 1);
  },

  comboMult() { return 1 + Math.min(this.combo, 40) / 20; },

  addShake(n) { this.shake = Math.max(this.shake, n); },

  flash(color, t) { this.flashColor = color; this.flashT = this.flashMax = t; },

  explode(x, y, colors, n = 12, power = 1) {
    if (this.particles.length > 900) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(20, 110) * power;
      const life = rand(0.25, 0.6) * Math.sqrt(power);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, color: pick(colors), size: rand(1, 3) });
    }
    this.rings.push({ x, y, r0: 2, r1: 10 * power, life: 0.25, max: 0.25, color: colors[0] });
    this.addShake(1.5 * power);
  },

  // pixel "derez": every pixel of the sprite flies apart
  derez(x, y, spr, power = 1) {
    if (!spr || !spr.pixels) return;
    const step = this.particles.length > 700 ? 3 : spr.pixels.length > 150 ? 2 : 1;
    for (let i = 0; i < spr.pixels.length; i += step) {
      const px = spr.pixels[i];
      const a = Math.atan2(px.y, px.x) + rand(-0.4, 0.4);
      const s = rand(15, 60) * power;
      const life = rand(0.45, 0.9);
      this.particles.push({ x: x + px.x, y: y + px.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 10, life, max: life, color: px.c, size: 1, drag: 2.5 });
    }
  },

  impact(x, y) {
    this.addShake(7);
    this.glitchT = Math.max(this.glitchT, 0.2);
    for (let i = 0; i < 3; i++) this.rings.push({ x, y, r0: 4 + i * 6, r1: 50 + i * 20, life: 0.4 + i * 0.1, max: 0.4 + i * 0.1, color: i ? '#9aa6c8' : '#ffffff' });
    for (let i = 0; i < 34; i++) {
      const a = rand(0, TAU), s = rand(40, 140);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5, life: 0.6, max: 0.6, color: pick(['#5a6488', '#2a2f4a', '#9aa6c8']), size: 2 });
    }
    Sound.sfx('impact');
  },

  sparks(x, y, color, n = 3) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(30, 90);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.15, max: 0.15, color, size: 1 });
    }
  },

  addScore(n, x, y) {
    const v = Math.round(n * (x !== undefined ? this.comboMult() : 1));
    this.score += v;
    if (x !== undefined && v >= 150) this.texts.push({ x, y: y - 6, text: String(v), life: 0.6, max: 0.6, color: '#5a6488' });
  },

  fireEnemyBullet(x, y, ang, speed, opts = {}) {
    speed *= this.stage.bulletMul;
    this.eBullets.push(Object.assign({
      x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      r: 1.5, life: 8, kind: 'orb', speed,
    }, opts));
  },

  queueSpawn(type) {
    const p = this.player;
    let x = ARENA.cx, y = ARENA.cy;
    for (let i = 0; i < 25; i++) {
      x = rand(ARENA.x0 + 16, ARENA.x1 - 16);
      y = rand(ARENA.y0 + 16, ARENA.y1 - 16);
      const farFromBoss = !this.boss || this.boss.dead || dist(x, y, this.boss.x, this.boss.y) > 30;
      if (dist(x, y, p.x, p.y) > 75 && farFromBoss) break;
    }
    const elite = this.phase === 'wave' && Math.random() < this.stage.eliteChance;
    this.telegraphs.push({ type, x, y, t: 0.8, max: 0.8, elite });
    Sound.sfx('spawn');
  },

  nearestEnemy(x, y, maxD, exclude) {
    let best = null, bd = maxD * maxD;
    for (const e of this.enemies) {
      if (e.dead || e.phased || (exclude && exclude.has(e))) continue;
      if (e.isBoss && e.invuln) continue;
      const d = dist2(x, y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  },

  enemyAt(x, y) {
    for (const e of this.enemies) {
      if (!e.dead && !e.phased && dist2(x, y, e.x, e.y) < (e.r + 3) * (e.r + 3)) return e;
    }
    return null;
  },

  spawnShards(x, y, total) {
    total = Math.round(total);
    const big = Math.floor(total / 5);
    const small = total - big * 5;
    const push = (v) => {
      const a = rand(0, TAU), s = rand(30, 90);
      this.shardList.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, v, life: 14, t: 0, seed: Math.random() * 10 });
    };
    for (let i = 0; i < big; i++) push(5);
    for (let i = 0; i < small; i++) push(1);
  },

  collectShard(s) { this.run.shards += s.v; Sound.sfx('shard'); },

  spawnHeal(x, y) {
    this.pickups.push({ x: clamp(x, ARENA.x0 + 8, ARENA.x1 - 8), y: clamp(y, ARENA.y0 + 8, ARENA.y1 - 8), life: 10, r: 5 });
  },

  onEnemyKilled(e) {
    const st = this.stats;
    this.combo++;
    this.comboT = 2.5;
    if (this.combo % 10 === 0) { Sound.sfx('chain'); this.texts.push({ x: e.x, y: e.y - 10, text: `CHAIN ${this.combo}`, life: 0.8, max: 0.8, color: '#ff2a8a' }); }
    const n = e.shards * st.shardMult;
    this.spawnShards(e.x, e.y, Math.floor(n) + (Math.random() < n % 1 ? 1 : 0));
    if (Math.random() < (e.elite ? 0.2 : 0.02)) this.spawnHeal(e.x, e.y);
    if (st.chain > 0 && Math.random() < st.chain) this.chainLightning(e.x, e.y, st.chainTargets, 3 * st.elecMult * this.playerDamage(), e);
    if (st.killBlast > 0) this.blast(e.x, e.y, 20, st.killBlast * this.playerDamage(), ['#9a4dff', '#d1a8ff', '#ffffff'], e);
    if (st.dawn) {
      this.kills++;
      if (this.kills % 20 === 0) this.dawnPulse();
    }
  },

  bossMark(boss) {
    this.spawnShards(boss.x, boss.y, 10);
    if (this.player.hp <= 2) this.spawnHeal(rand(ARENA.x0 + 40, ARENA.x1 - 40), rand(ARENA.cy, ARENA.y1 - 20));
  },

  blast(x, y, r, dmg, colors, exclude) {
    for (const e of this.enemies.slice()) {
      if (e.dead || e.phased || e === exclude) continue;
      if (dist2(x, y, e.x, e.y) < (r + e.r) * (r + e.r)) e.hurt(dmg, this);
    }
    this.rings.push({ x, y, r0: 3, r1: r, life: 0.22, max: 0.22, color: colors[0] });
    this.explode(x, y, colors, 6, 0.6);
    Sound.sfx('explode');
  },

  chainLightning(x, y, n, dmg, from) {
    const hit = new Set([from]);
    let px = x, py = y;
    for (let k = 0; k < n; k++) {
      const t = this.nearestEnemy(px, py, 70, hit);
      if (!t) break;
      this.bolts.push(makeBolt(px, py, t.x, t.y));
      hit.add(t);
      t.hurt(dmg, this);
      px = t.x; py = t.y;
    }
    if (hit.size > 1) Sound.sfx('zap');
  },

  logicBomb(e) {
    const st = this.stats;
    this.blast(e.x, e.y, 26, 4 * this.playerDamage(), ['#9a4dff', '#d1a8ff', '#ff2a8a'], null);
    if (st.bombChain) {
      for (const o of this.enemies) {
        if (o !== e && !o.dead && !o.bombT && dist2(o.x, o.y, e.x, e.y) < 40 * 40 && Math.random() < st.bombChain) o.bombT = 1;
      }
    }
  },

  emp(x, y) {
    const st = this.stats;
    for (const b of this.eBullets) if (!b.dead && dist2(b.x, b.y, x, y) < 70 * 70) { b.dead = true; this.sparks(b.x, b.y, '#ffe14d', 1); }
    for (const e of this.enemies.slice()) if (!e.dead && dist2(e.x, e.y, x, y) < 70 * 70) e.hurt(5 * st.elecMult, this);
    this.rings.push({ x, y, r0: 4, r1: 70, life: 0.35, max: 0.35, color: '#ffe14d' });
    this.rings.push({ x, y, r0: 2, r1: 50, life: 0.3, max: 0.3, color: '#ffffff' });
    Sound.sfx('emp');
    this.addShake(3);
  },

  dawnPulse() {
    const p = this.player;
    for (const b of this.eBullets) { b.dead = true; this.sparks(b.x, b.y, '#ffe9a8', 1); }
    for (const e of this.enemies.slice()) if (!e.dead) e.hurt(8 * this.playerDamage(), this);
    for (let i = 0; i < 3; i++) this.rings.push({ x: p.x, y: p.y, r0: 4 + i * 10, r1: 220, life: 0.6 + i * 0.1, max: 0.6 + i * 0.1, color: i % 2 ? '#a8ffd0' : '#ffe9a8' });
    this.flash('#ffe9a8', 0.3);
    this.showBanner(T('dawn_wave'), '', 1.2, true);
    Sound.sfx('purify');
  },

  arcNode(x, y) {
    const st = this.stats, p = this.player;
    this.arcNodes.push({ x, y, life: 0.5, max: 0.5 });
    const dmg = st.arc * st.elecMult * this.playerDamage();
    for (const e of this.enemies.slice()) {
      if (e.dead || e.phased || p.arcHits.has(e)) continue;
      if (dist2(x, y, e.x, e.y) < (9 + e.r) * (9 + e.r)) {
        p.arcHits.add(e);
        this.bolts.push(makeBolt(x, y, e.x, e.y));
        e.hurt(dmg, this);
        Sound.sfx('zap');
      }
    }
  },

  dashSlice(p) {
    const dmg = this.stats.dashHit * this.playerDamage();
    for (const e of this.enemies.slice()) {
      if (e.dead || e.phased || p.cutHits.has(e)) continue;
      if (dist2(p.x, p.y, e.x, e.y) < (p.r + e.r + 3) * (p.r + e.r + 3)) {
        p.cutHits.add(e);
        e.hurt(dmg, this);
        this.sparks(e.x, e.y, '#a8ffd0', 5);
      }
    }
  },

  hurtPlayer() {
    const p = this.player, st = this.stats;
    if (p.dead || p.invuln > 0 || p.dashing || this.overloadT > 0) return;
    if (['purify', 'bossDeath', 'bossIntro'].includes(this.phase)) return;
    if (p.shieldUp) {
      p.shieldUp = false;
      p.shieldT = 12;
      p.invuln = 0.6;
      this.rings.push({ x: p.x, y: p.y, r0: 6, r1: 20, life: 0.3, max: 0.3, color: '#29f0ff' });
      this.flash('#29f0ff', 0.12);
      Sound.sfx('block');
      return;
    }
    p.hp -= 1;
    p.invuln = 1.1;
    this.combo = 0;
    this.addShake(4);
    this.hitstop = 0.07;
    this.flash('#ff3344', 0.2);
    this.glitchT = Math.max(this.glitchT, 0.22);
    Sound.sfx('hurt');
    for (const b of this.eBullets) {
      if (!b.dead && dist2(b.x, b.y, p.x, p.y) < 22 * 22) { b.dead = true; this.sparks(b.x, b.y, '#ff8fc8', 2); }
    }
    if (st.emp) this.emp(p.x, p.y);
    if (p.hp === 1 && !this.flags.lowHp) { this.flags.lowHp = true; Comms.say('low_hp'); }
    if (p.hp <= 0) {
      if (st.secondHeart && !p.rebootUsed) {
        p.rebootUsed = true;
        p.hp = 2;
        p.invuln = 2.5;
        for (const b of this.eBullets) b.dead = true;
        this.flash('#ffffff', 0.5);
        this.texts.push({ x: p.x, y: p.y - 12, text: T('reboot'), life: 1.6, max: 1.6, color: '#ffe14d', ui: true });
        Sound.sfx('reboot');
        return;
      }
      p.dead = true;
      this.derez(p.x, p.y, SPR.player, 2);
      this.explode(p.x, p.y, ['#29f0ff', '#a8fbff', '#ff2a8a', '#ffffff'], 30, 1.8);
      Sound.sfx('bigExplode');
      Sound.music(null);
      this.glitchT = 1.2;
      this.setPhase('dying', 1.8);
    }
  },

  startOverload() {
    this.overloadT = 7;
    this.flash('#ff2a8a', 0.4);
    this.addShake(5);
    this.showBanner(T('overload'), '', 1.6, true);
    Sound.sfx('overload');
    Comms.say('overload');
  },

  crash() {
    const p = this.player;
    if (!this.stats.limiter) p.hp = Math.max(1, p.hp - 1);
    this.run.load = 75;
    this.updateThreat();
    this.glitchT = 0.9;
    p.invuln = 1.5;
    this.flash('#ffffff', 0.3);
    this.showBanner(T('crash'), '', 1.6, true);
    Sound.sfx('glitch');
    Sound.sfx('hurt');
    Comms.say('crash');
  },

  beginBossIntro() {
    this.boss = new BOSS_TYPES[this.stage.boss]();
    this.boss.scaleHp(this.adapt);
    this.enemies.push(this.boss);
    this.introT = 0;
    this.introSting = false;
    this.eBullets = [];
    this.setPhase('bossIntro', INTRO_DUR);
    Sound.music(this.stage.bossMusic);
  },

  endBossIntro() {
    this.boss.beginFight();
    this.setPhase('boss');
    this.cam.z = 1;
    this.showBanner('ENGAGE', '', 1, true);
    Sound.sfx('select');
  },

  bossDefeated(boss) {
    this.addScore(boss.score);
    this.spawnShards(boss.x, boss.y, boss.shards * this.stats.shardMult);
    this.setPhase('bossDeath', 2.8);
    this.bossFxT = 0;
    this.addShake(6);
    this.flash('#ffffff', 0.25);
    Sound.music(null);
    Sound.sfx('bigExplode');
    for (const b of this.eBullets) { b.dead = true; this.sparks(b.x, b.y, '#ffffff', 1); }
    for (const e of this.enemies) {
      if (!e.isBoss && !e.dead) { e.dead = true; this.derez(e.x, e.y, SPR[e.sprite], 1); }
    }
    this.telegraphs = [];
    this.overloadT = 0;
  },

  phaseShift(boss) {
    for (const b of this.eBullets) { b.dead = true; this.sparks(b.x, b.y, '#ffffff', 1); }
    this.flash('#ffffff', 0.15);
    this.addShake(5);
    this.glitchT = 0.3;
    this.rings.push({ x: boss.x, y: boss.y, r0: 6, r1: 70, life: 0.5, max: 0.5, color: '#ff2a8a' });
    this.texts.push({ x: boss.x, y: boss.y - 20, text: `PHASE ${boss.phase}`, life: 1.4, max: 1.4, color: '#ff2a8a' });
    Sound.sfx('phase');
    Comms.say(`${boss.key}_p${boss.phase}`);
  },

  // --- update ------------------------------------------------------------------
  update(dt) {
    this.time += dt;
    this.stateT += dt;

    if (Input.wasPressed('KeyM')) {
      const m = Sound.toggleMute();
      this.toast = { text: T(m ? 'sound_off' : 'sound_on'), t: 1.2, color: '#ffe14d' };
    }
    if (Input.wasPressed('KeyF')) toggleFullscreen();
    if (this.toast && (this.toast.t -= dt) <= 0) this.toast = null;

    if (this.trans) {
      const tr = this.trans;
      tr.t += dt;
      if (!tr.fired && tr.t >= tr.dur / 2) { tr.fired = true; tr.fn(); }
      if (tr.t >= tr.dur) this.trans = null;
    } else {
      switch (this.state) {
        case 'title': TitleMenu.update(this); break;
        case 'archive': Archive.update(this); break;
        case 'narration': Narration.update(dt); break;
        case 'scene': Scene.update(dt); break;
        case 'credits': Credits.update(dt); break;
        case 'endingStats':
          if (this.stateT > 1 && Input.confirm()) this.transitionTo(() => this.toTitle());
          break;
        case 'clinic': Clinic.update(dt, this); break;
        case 'breach': Breach.update(dt, this); break;
        case 'pause':
          if (Input.wasPressed('KeyP', 'Escape')) this.setState('play');
          else if (Input.wasPressed('KeyR')) this.transitionTo(() => this.retryStage());
          else if (Input.wasPressed('KeyQ')) this.transitionTo(() => this.toTitle());
          break;
        case 'gameover':
          this.updateFx(dt);
          if (this.stateT > 0.6 && Input.confirm()) { Sound.sfx('select'); this.transitionTo(() => this.retryStage()); }
          else if (Input.wasPressed('Escape')) this.transitionTo(() => this.toTitle());
          break;
        case 'play':
          if (Input.wasPressed('KeyP', 'Escape') && this.phase !== 'bossIntro') { this.setState('pause'); break; }
          this.updatePlay(dt);
          break;
      }
    }
    this.shake = Math.max(0, this.shake - dt * 20);
    this.glitchT -= dt;
    Input.mouse.moved = false;
  },

  updatePlay(dt) {
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    this.playTime += dt;
    this.phaseT -= dt;
    this.flashT -= dt;
    this.rewriteT -= dt;
    if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;
    const wdt = this.slowT > 0 ? dt * 0.35 : dt;
    this.slowT -= dt;
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;

    const p = this.player, run = this.run;
    const cinematic = this.phase === 'bossIntro';
    if (!cinematic) Comms.update(dt);
    this.amb.update(dt);
    for (const c of this.civilians) c.update(dt);
    this.civilians = this.civilians.filter((c) => !c.dead);
    if (!cinematic) this.updateEcho(dt);
    // Nexus propaganda fills the silence between radio messages
    if (this.phase === 'wave' && PSA[this.stage.id]) {
      this.psaT -= dt;
      if (this.psaT <= 0 && !Comms.cur && !Comms.queue.length) {
        const pool = PSA[this.stage.id];
        Comms.queue.push(pool[this.psaI++ % pool.length]);
        this.psaT = rand(32, 42);
      }
    }

    if (this.overloadT > 0) {
      this.overloadT -= dt;
      if (Math.random() < 0.06) this.glitchT = Math.max(this.glitchT, 0.06);
      if (this.overloadT <= 0) this.crash();
    } else if (run.load >= 100 && !p.dead && ['intro', 'wave', 'boss'].includes(this.phase)) {
      this.startOverload();
    }
    if (run.load > 40 && Math.random() < (run.load - 40) / 1800) {
      this.glitchT = Math.max(this.glitchT, rand(0.04, 0.1));
      if (run.load > 70 && Math.random() < 0.3) Sound.sfx('glitch');
    }

    if (!p.dead && !cinematic) p.update(dt, this);

    for (const t of this.telegraphs) {
      t.t -= wdt;
      if (t.t <= 0) {
        const e = new ENEMY_TYPES[t.type](t.x, t.y);
        e.scaleHp(this.threat);
        if (t.elite) {
          e.makeElite(pick(ELITE_AFFIXES));
          if (!this.flags.elite) { this.flags.elite = true; Comms.say('elite'); }
        }
        this.enemies.push(e);
        this.rings.push({ x: t.x, y: t.y, r0: 10, r1: 2, life: 0.2, max: 0.2, color: t.elite ? '#ffe14d' : '#ff2a8a' });
      }
    }
    this.telegraphs = this.telegraphs.filter((t) => t.t > 0);

    if (this.phase === 'wave') {
      this.spawnT -= dt;
      const alive = this.enemies.length + this.telegraphs.length;
      if (this.spawnList.length && this.spawnT <= 0 && alive < this.stage.maxAlive) {
        this.queueSpawn(this.spawnList.shift());
        this.spawnT = this.stage.spawnInterval;
      }
    }

    for (const e of this.enemies) if (!e.dead) e.update(cinematic ? dt : wdt, this);
    this.separateEnemies();

    updatePlayerBullets(this.pBullets, dt, this);
    updateEnemyBullets(this.eBullets, wdt, this);
    if (!cinematic) this.collide();

    for (const pk of this.pickups) pk.life -= dt;
    updateShards(this.shardList, dt, this);
    for (const a of this.arcNodes) a.life -= dt;
    for (const b of this.bolts) b.life -= dt;
    this.updateFx(dt);

    this.enemies = this.enemies.filter((e) => !e.dead);
    this.pBullets = this.pBullets.filter((b) => !b.dead);
    this.eBullets = this.eBullets.filter((b) => !b.dead);
    this.pickups = this.pickups.filter((pk) => !pk.dead && pk.life > 0);
    this.shardList = this.shardList.filter((s) => !s.dead);
    this.arcNodes = this.arcNodes.filter((a) => a.life > 0);
    this.bolts = this.bolts.filter((b) => b.life > 0);

    this.updatePhase(dt);
  },

  updateFx(dt) {
    updateParticles(this.particles, dt);
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= 14 * dt; }
    this.texts = this.texts.filter((t) => t.life > 0);
  },

  collectAllShards() {
    for (const s of this.shardList) this.run.shards += s.v;
    this.shardList = [];
  },

  updatePhase(dt) {
    const done = this.phaseT <= 0;
    switch (this.phase) {
      case 'intro':
        if (done) this.startWave(0);
        break;
      case 'wave':
        if (!this.spawnList.length && !this.enemies.length && !this.telegraphs.length) {
          this.setPhase('waveBreak', 1.6);
          this.vacuum = true;
          this.showBanner(T('wave_clear'), T('wave_clear_sub'), 1.6);
          Comms.say(`s${this.stage.id}_break${this.wave}`);
        }
        break;
      case 'waveBreak':
        if (done && !this.trans) {
          this.vacuum = false;
          this.collectAllShards();
          this.banner = null;
          const next = this.wave < WAVES_PER_STAGE - 1 ? 'wave' : 'boss';
          this.transitionTo(() => this.openClinic('implant', next));
        }
        break;
      case 'bossWarn':
        if (done) this.beginBossIntro();
        break;
      case 'bossIntro': {
        this.introT += dt;
        const b = this.boss;
        // camera: zoom in on the boss, hold, zoom back out
        const zIn = Math.round(S * 1.5) / S;
        const kIn = easeInOut(this.introT / 0.8);
        const kOut = easeInOut((INTRO_DUR - this.introT) / 0.6);
        const k = Math.min(kIn, kOut);
        this.cam.z = lerp(1, zIn, k);
        const fx = clamp(b.x, ARENA.x0 + ARENA.w / (2 * zIn), ARENA.x1 - ARENA.w / (2 * zIn));
        const fy = clamp(b.y, ARENA.y0 + ARENA.h / (2 * zIn), ARENA.y1 - ARENA.h / (2 * zIn));
        this.cam.x = lerp(ARENA.cx, fx, k);
        this.cam.y = lerp(ARENA.cy, fy, k);
        if (this.introT > 1.2 && !this.introSting) { this.introSting = true; Sound.sfx('sting'); }
        const skip = this.introT > 0.6 && (Input.clicked() || Input.wasPressed('Enter', 'Space'));
        if (this.introT >= INTRO_DUR || skip) this.endBossIntro();
        break;
      }
      case 'bossDeath': {
        const b = this.boss;
        this.bossFxT -= dt;
        if (b && this.bossFxT <= 0 && this.phaseT > 0.6) {
          this.bossFxT = 0.12;
          this.explode(b.x + rand(-14, 14), b.y + rand(-12, 12), b.colors, 10, 1.2);
          Sound.sfx('explode');
        }
        if (b && this.phaseT <= 0.6 && !b.finalBlast) {
          b.finalBlast = true;
          this.derez(b.x, b.y, SPR[b.sprite], 3);
          this.explode(b.x, b.y, b.colors.concat(['#ffffff']), 50, 2.6);
          this.flash('#ffffff', 0.4);
          this.addShake(9);
          this.glitchT = 0.4;
          Sound.sfx('bigExplode');
        }
        if (done) {
          const bonus = this.player.hp * 500;
          this.addScore(bonus);
          this.boss = null;
          this.vacuum = true;
          this.purifyX = ARENA.x0;
          this.setPhase('purify', 4.4);
          // DAWN wakes everyone still entranced in the sector
          for (const c of this.civilians) if (c.state === 'trance') c.free();
          this.showBanner(T('purified'), T('hp_bonus', bonus), 3.8);
          Sound.sfx('purify');
          Comms.say(`s${this.stage.id}_clear`);
        }
        break;
      }
      case 'purify':
        this.purifyX += (ARENA.w / 1.8) * dt;
        if (this.purifyX >= ARENA.x1 && !this.pure) {
          this.pure = true;
          this.amb = new Ambience(this.stage, true);
        }
        if (done && !this.trans) {
          this.vacuum = false;
          this.collectAllShards();
          this.unlockLogs(`s${this.stage.id}`);
          if (this.stageIndex < STAGES.length - 1) {
            this.transitionTo(() => { this.setState('breach'); Breach.open(); Sound.music('breach'); });
          } else {
            this.transitionTo(() => this.openScene('final', () => this.transitionTo(() => this.startEnding())));
          }
        }
        break;
      case 'dying':
        if (done) {
          this.saveBest();
          this.setState('gameover');
          Sound.sfx('gameover');
        }
        break;
    }
  },

  separateEnemies() {
    const es = this.enemies;
    for (let i = 0; i < es.length; i++) {
      const a = es[i];
      if (a.dead || a.isBoss || a.phased) continue;
      for (let j = i + 1; j < es.length; j++) {
        const b = es[j];
        if (b.dead || b.isBoss || b.phased) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 1e-4) continue;
        const d = Math.sqrt(d2);
        const push = min - d;
        const nx = dx / d, ny = dy / d;
        if (a.heavy && b.heavy) continue;
        const wa = a.heavy ? 0 : b.heavy ? 1 : 0.5;
        const wb = 1 - wa;
        a.x -= nx * push * wa; a.y -= ny * push * wa;
        b.x += nx * push * wb; b.y += ny * push * wb;
      }
    }
  },

  collide() {
    const p = this.player, st = this.stats;

    for (const b of this.pBullets) {
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (e.dead || b.hits.has(e)) continue;
        if (!circleHit(b, e)) continue;
        const res = e.takeHit(b, this);
        if (res === 'pass') continue;
        if (res === 'blocked') { b.dead = true; break; }
        const sp = Math.hypot(b.vx, b.vy) || 1;
        e.knock(b.vx / sp, b.vy / sp, b.kind === 'zero' ? 120 : 22);
        this.sparks(b.x, b.y, b.crit ? '#ffe14d' : '#ffffff', b.crit ? 4 : 2);
        if (b.crit) {
          this.texts.push({ x: e.x, y: e.y - e.r - 4, text: `${Math.ceil(b.dmg)}!`, life: 0.5, max: 0.5, color: '#ffe14d' });
          Sound.sfx('crit');
          if (st.critBlast) this.blast(b.x, b.y, 14, st.critBlast * this.playerDamage(), ['#ffe14d', '#ff8a1f'], e);
        }
        if (b.bomb && !e.dead && !e.bombT && Math.random() < b.bomb) e.bombT = 1.2;
        b.hits.add(e);
        if (b.pierce > 0) b.pierce--;
        else { b.dead = true; break; }
      }
      if (b.dead) continue;
      for (const eb of this.eBullets) {
        if (eb.dead || !eb.shootable) continue;
        if (dist2(b.x, b.y, eb.x, eb.y) < 25) {
          eb.dead = true;
          this.explode(eb.x, eb.y, ['#ff8a1f', '#ffe14d'], 6, 0.6);
          this.addScore(20);
          Sound.sfx('explode');
          if (b.pierce > 0) b.pierce--;
          else { b.dead = true; break; }
        }
      }
    }

    if (p.dead) return;

    if (p.dashing) {
      for (const c of this.civilians) {
        if (c.state === 'trance' && dist2(c.x, c.y, p.x, p.y) < (c.r + p.r + 4) ** 2) this.freeCivilian(c);
      }
    }

    if (st.mirror && p.dashing) {
      for (const eb of this.eBullets) {
        if (eb.dead || dist2(eb.x, eb.y, p.x, p.y) > (eb.r + p.r + 5) ** 2) continue;
        eb.dead = true;
        const t = this.nearestEnemy(eb.x, eb.y, 200);
        const a = t ? angleTo(eb.x, eb.y, t.x, t.y) : Math.atan2(-eb.vy, -eb.vx);
        this.pBullets.push({ x: eb.x, y: eb.y, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, r: 2, dmg: 1.5 * this.playerDamage(), crit: false, life: 1.5, pierce: 0, bounce: 0, homing: 0, hits: new Set(), bomb: 0, kind: 'mirror' });
      }
    }

    for (const eb of this.eBullets) {
      if (!eb.dead && circleHit(eb, p)) {
        const was = p.hp, shield = p.shieldUp;
        this.hurtPlayer();
        if (p.hp < was || shield !== p.shieldUp) eb.dead = true;
      }
    }

    for (const e of this.enemies) {
      if (e.dead || !e.contact || e.phased) continue;
      const min = e.r + p.r;
      const d2 = dist2(e.x, e.y, p.x, p.y);
      if (d2 < min * min) {
        this.hurtPlayer();
        if (e.isBoss) {
          const d = Math.sqrt(d2) || 1;
          p.x = clamp(e.x + ((p.x - e.x) / d) * (min + 1), ARENA.x0 + 5, ARENA.x1 - 5);
          p.y = clamp(e.y + ((p.y - e.y) / d) * (min + 1), ARENA.y0 + 5, ARENA.y1 - 5);
        }
      }
    }

    for (const pk of this.pickups) {
      if (pk.dead || dist2(pk.x, pk.y, p.x, p.y) > 9 * 9) continue;
      if (p.hp >= st.maxHp) continue;
      pk.dead = true;
      p.hp++;
      Sound.sfx('heal');
      this.texts.push({ x: p.x, y: p.y - 10, text: '+1 HP', life: 1, max: 1, color: '#ff3344' });
      this.rings.push({ x: pk.x, y: pk.y, r0: 3, r1: 14, life: 0.3, max: 0.3, color: '#ff3344' });
    }
  },

  // --- render --------------------------------------------------------------------
  render() {
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const t = this.time;
    switch (this.state) {
      case 'title': TitleMenu.draw(this, t); break;
      case 'archive': Archive.draw(t); break;
      case 'narration': Narration.draw(t); break;
      case 'scene': Scene.draw(t); break;
      case 'credits': Credits.draw(t); break;
      case 'endingStats': this.drawEndingStats(t); break;
      case 'clinic': Clinic.draw(this, t); break;
      case 'breach': Breach.draw(this, t); break;
      default:
        this.drawWorld();
        HUD.draw(this, t);
        this.drawCinematic(t);
        if (this.banner && this.phase !== 'bossIntro') this.drawBanner(this.banner);
        if (this.phase === 'bossWarn' && this.state === 'play') this.drawWarning();
        if (this.phase !== 'bossIntro') Comms.draw(t);
        if (this.state === 'play' && this.phase !== 'bossIntro') drawCrosshair(this, t);
        if (this.state === 'pause') drawPauseBuild(this, t);
        if (this.state === 'gameover') this.drawGameOver();
    }
    if (this.toast) {
      const w = uiWidth(this.toast.text, 6, true) + 14;
      ctx.globalAlpha = 0.85;
      pxRect(ctx, W / 2 - w / 2, ARENA.y0 + 4, w, 11, '#05030c');
      ctx.globalAlpha = 1;
      uiText(this.toast.text, W / 2, ARENA.y0 + 6, this.toast.color || '#ffe14d', { size: 6, bold: true, align: 'center' });
    }
    if (this.rewriteT > 0 && Math.random() < 0.06) {
      ctx.globalCompositeOperation = 'difference';
      pxRect(ctx, ARENA.x0, ARENA.y0, ARENA.w, ARENA.h, '#ffffff');
      ctx.globalCompositeOperation = 'source-over';
    }
    if (this.glitchT > 0) drawGlitch(clamp(0.3 + this.run.load / 150, 0.3, 1));
    if (this.trans) this.drawTransition();
  },

  drawWorld() {
    const t = this.playTime;
    const s = this.shake;
    const sx = s > 0.3 ? Math.round(rand(-s, s)) : 0;
    const sy = s > 0.3 ? Math.round(rand(-s, s)) : 0;
    pxRect(ctx, 0, 0, W, H, '#000');
    ctx.save();
    ctx.translate(sx, sy);
    ctx.beginPath();
    ctx.rect(ARENA.x0 - 1, ARENA.y0 - 1, ARENA.w + 2, ARENA.h + 2);
    ctx.clip();
    if (this.cam.z !== 1) {
      ctx.translate(ARENA.cx, ARENA.cy);
      ctx.scale(this.cam.z, this.cam.z);
      ctx.translate(-this.cam.x, -this.cam.y);
    }
    ctx.drawImage(this.pure ? this.bgPure : this.bg, 0, 0);
    if (this.phase === 'purify' && !this.pure) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, Math.round(this.purifyX), H);
      ctx.clip();
      ctx.drawImage(this.bgPure, 0, 0);
      ctx.restore();
    }

    this.amb.drawUnder(ctx, t);
    for (const tg of this.telegraphs) drawTelegraph(tg, t);
    for (const pk of this.pickups) drawHealPickup(ctx, pk, t);
    for (const sh of this.shardList) drawShard(ctx, sh, t);
    for (const c of this.civilians) c.draw(ctx, t);
    this.drawEcho(t);
    this.drawArcs();
    if (this.boss && !this.boss.dead) { this.boss.draw(ctx, t, this); this.boss.drawStatus(ctx, t); }
    for (const e of this.enemies) if (!e.isBoss) { e.draw(ctx, t, this); e.drawStatus(ctx, t); }
    if (!this.player.dead) this.player.draw(ctx, t, this);
    for (const b of this.pBullets) drawPlayerBullet(ctx, b, t);
    for (const b of this.eBullets) drawEnemyBullet(ctx, b, t);
    for (const pt of this.particles) drawParticle(ctx, pt);
    for (const r of this.rings) drawRing(ctx, r);
    for (const b of this.bolts) drawBolt(ctx, b);

    // neon bloom pass
    beginGlow(ctx);
    if (!this.player.dead) glow(ctx, this.player.x, this.player.y, this.overloadT > 0 ? '#ff2a8a' : '#29f0ff', 16, 0.18);
    for (const b of this.pBullets) glowPlayerBullet(ctx, b);
    for (const b of this.eBullets) glowEnemyBullet(ctx, b);
    for (const r of this.rings) glow(ctx, r.x, r.y, r.color, Math.max(8, Math.round(r.r1 * 1.2)), 0.3 * (r.life / r.max));
    for (const e of this.enemies) if (e.elite && !e.phased) glow(ctx, e.x, e.y, AFFIX_COLOR[e.affix] || '#ff2a8a', 14, 0.25);
    for (const b of this.bolts) glow(ctx, b.pts[b.pts.length - 1].x, b.pts[b.pts.length - 1].y, '#ffe14d', 10, 0.5);
    if (this.boss && !this.boss.dead) this.boss.glowBeams(ctx);
    endGlow(ctx);

    for (const tx of this.texts) {
      if (tx.life < 0.2 && Math.floor(tx.life * 30) % 2) continue;
      if (tx.ui) uiText(tx.text, tx.x, tx.y, tx.color, { size: 6, bold: true, align: 'center', shadow: '#000' });
      else drawTextShadow(ctx, tx.text, tx.x, tx.y, tx.color, 1, 'center');
    }
    this.amb.drawOver(ctx, t);

    if (this.phase === 'purify' && !this.pure) {
      const x = Math.round(this.purifyX);
      beginGlow(ctx);
      for (let y = ARENA.y0; y < ARENA.y1; y += 16) glow(ctx, x, y, '#ffe9a8', 16, 0.35);
      endGlow(ctx);
      pxRect(ctx, x - 2, ARENA.y0, 2, ARENA.h, '#ffffff');
      for (let i = 0; i < 3; i++) {
        this.particles.push({ x, y: rand(ARENA.y0, ARENA.y1), vx: rand(10, 50), vy: rand(-30, 10), life: 0.6, max: 0.6, color: Math.random() < 0.5 ? '#ffe9a8' : '#a8ffd0', size: 2 });
      }
    }
    ctx.restore();

    // critical-integrity vignette
    if (this.player && this.player.hp === 1 && !this.player.dead && this.state === 'play') {
      const a = 0.25 + Math.sin(this.time * 6) * 0.15;
      ctx.globalAlpha = a;
      for (let i = 0; i < 4; i++) frameRect(ARENA.x0 + i, ARENA.y0 + i, ARENA.w - i * 2, ARENA.h - i * 2, '#ff3344');
      ctx.globalAlpha = 1;
    }
    if (this.overloadT > 0) {
      ctx.globalAlpha = 0.1 + (Math.floor(this.time * 8) % 2) * 0.05;
      pxRect(ctx, ARENA.x0, ARENA.y0, ARENA.w, ARENA.h, '#ff2a8a');
      ctx.globalAlpha = 1;
    }
    if (this.flashT > 0) {
      ctx.globalAlpha = (this.flashT / this.flashMax) * 0.45;
      pxRect(ctx, ARENA.x0, ARENA.y0, ARENA.w, ARENA.h, this.flashColor);
      ctx.globalAlpha = 1;
    }
  },

  drawArcs() {
    const nodes = this.arcNodes;
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i], b = nodes[i + 1];
      if (dist2(a.x, a.y, b.x, b.y) > 14 * 14) continue;
      const col = a.life > 0.3 ? '#ffffff' : Math.random() < 0.5 ? '#ffe14d' : '#29f0ff';
      pxLine(ctx, a.x + rand(-2, 2), a.y + rand(-2, 2), b.x + rand(-2, 2), b.y + rand(-2, 2), col);
    }
  },

  // boss entrance: letterbox bars, name card, quote
  drawCinematic(time) {
    if (this.phase !== 'bossIntro') return;
    const t = this.introT;
    const k = Math.min(easeOut(t / 0.5), easeOut((INTRO_DUR - t) / 0.4));
    const bar = Math.round(22 * k);
    pxRect(ctx, ARENA.x0, ARENA.y0, ARENA.w, bar, '#000');
    pxRect(ctx, ARENA.x0, ARENA.y1 - bar, ARENA.w, bar, '#000');
    if (bar > 2) {
      pxRect(ctx, ARENA.x0, ARENA.y0 + bar, ARENA.w, 1, '#ff3344');
      pxRect(ctx, ARENA.x0, ARENA.y1 - bar - 1, ARENA.w, 1, '#ff3344');
    }
    const info = BOSS_INTRO[this.boss.key];
    if (t > 1.1) {
      const ck = easeOut((t - 1.1) / 0.45) * k;
      const x = lerp(ARENA.x0 - 220, ARENA.x0 + 10, ck);
      const y = ARENA.y1 - 22 - 46;
      cyberPanel(x, y, 214, 40, '#ff3344', '#05030c');
      pxRect(ctx, x + 4, y + 4, 2, 32, '#ff3344');
      drawText(ctx, this.boss.name, x + 12, y + 6, '#ffffff', 3);
      if (Math.random() < 0.15) drawText(ctx, this.boss.name, x + 12 + randInt(-2, 2), y + 6, '#ff2a8a', 3);
      uiText(L(info.sub), x + 12, y + 26, '#ff8fc8', { size: 6, bold: true });
    }
    if (t > 1.6) {
      const q = L(info.quote);
      const shown = q.slice(0, Math.floor((t - 1.6) * 40));
      uiText(`"${shown}"`, ARENA.cx, ARENA.y1 - 15, '#e8e6ff', { size: 6, align: 'center' });
    }
    if (bar > 10) {
      drawText(ctx, 'HOSTILE ENGAGEMENT', ARENA.x0 + 6, ARENA.y0 + 8, '#ff3344');
      uiText(T('skip_hint'), ARENA.x1 - 6, ARENA.y0 + 6, '#5a6488', { size: 6, align: 'right' });
    }
  },

  drawBanner(bn) {
    const elapsed = bn.max - bn.t;
    const reveal = Math.min(1, elapsed / 0.35);
    const title = bn.title.slice(0, Math.ceil(bn.title.length * reveal));
    if (bn.t < 0.3 && Math.floor(bn.t * 20) % 2) return;
    if (bn.small) {
      uiText(title, ARENA.cx, ARENA.y0 + 14, '#ffe14d', { size: 12, bold: true, align: 'center', shadow: '#3a1030' });
      return;
    }
    const y = ARENA.cy - 18;
    ctx.globalAlpha = 0.82;
    pxRect(ctx, ARENA.x0, y, ARENA.w, 36, '#05030c');
    ctx.globalAlpha = 1;
    pxRect(ctx, ARENA.x0, y, ARENA.w, 1, '#ff2a8a');
    pxRect(ctx, ARENA.x0, y + 35, ARENA.w, 1, '#29f0ff');
    uiText(title, ARENA.cx, y + 5, '#ffffff', { size: 12, bold: true, align: 'center', shadow: '#ff2a8a' });
    if (bn.sub && reveal >= 1) uiText(bn.sub, ARENA.cx, y + 23, '#29f0ff', { size: 6, align: 'center' });
  },

  drawWarning() {
    const t = this.time;
    const y0 = ARENA.cy - 24;
    ctx.globalAlpha = 0.85;
    pxRect(ctx, ARENA.x0, y0, ARENA.w, 48, '#1a0208');
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.beginPath(); ctx.rect(ARENA.x0, y0, ARENA.w, 48); ctx.clip();
    const off = Math.floor(t * 40) % 12;
    for (let x = ARENA.x0 - 12 + off; x < ARENA.x1; x += 12) {
      for (let i = 0; i < 5; i++) {
        pxRect(ctx, x + i, y0 + i, 6, 1, '#ff3344');
        pxRect(ctx, x + 4 - i, y0 + 43 + i, 6, 1, '#ff3344');
      }
    }
    ctx.restore();
    if (Math.floor(t * 4) % 2) drawTextShadow(ctx, 'WARNING', ARENA.cx, y0 + 10, '#ff3344', 3, 'center', '#000');
    uiText(T('hostile', BOSS_INTRO[this.stage.boss].name), ARENA.cx, y0 + 30, '#ffe14d', { size: 6, align: 'center' });
  },

  drawGameOver() {
    ctx.globalAlpha = 0.78;
    pxRect(ctx, ARENA.x0, ARENA.y0, ARENA.w, ARENA.h, '#0a0206');
    ctx.globalAlpha = 1;
    const cx = ARENA.cx;
    drawTextShadow(ctx, 'SYSTEM FAILURE', cx, 60, '#ff3344', 2, 'center', '#000');
    uiText(T('gameover_sub'), cx, 80, '#d8d4f0', { size: 6, align: 'center' });
    uiText(`SECTOR 0${this.stage.id} · ${stageName(this.stage)}`, cx, 96, '#9aa6c8', { size: 6, align: 'center' });
    drawText(ctx, `SCORE ${this.score}`, cx, 110, '#ffffff', 1, 'center');
    if (Math.floor(this.time * 2.5) % 2 === 0) uiText(T('go_retry'), cx, 134, '#29f0ff', { size: 6, align: 'center' });
    uiText(T('go_title'), cx, 148, '#5a6488', { size: 6, align: 'center' });
    drawPointer();
  },

  drawEndingStats(time) {
    drawDawnScene(time);
    dim(0.45, '#1a1030');
    const human = this.endingType === 'human';
    uiText(T(`ending_${this.endingType}`), W / 2, 30, human ? '#ffe9a8' : '#a8fbff', { size: 12, bold: true, align: 'center', shadow: '#1a1030' });
    uiText(T('final_score'), W / 2, 56, '#d8d4f0', { size: 6, align: 'center' });
    drawTextShadow(ctx, String(this.score), W / 2, 66, '#ffe14d', 2, 'center', '#3a1030');
    if (this.newBest) uiText(T('new_best'), W / 2, 80, '#ff2a8a', { size: 6, bold: true, align: 'center' });
    const m = Math.floor(this.playTime / 60), s = Math.floor(this.playTime % 60);
    const rows = [
      [T('final_load'), `${Math.round(this.run.load)}%`, human ? '#39ff88' : '#ff2a8a'],
      [T('stat_freed'), String(this.run.freed || 0), '#ffe9a8'],
      [T('stat_mem'), `${(this.run.memories || []).length} / ${ECHOES.length}`, '#ffe9a8'],
      [T('stat_time'), `${m}:${String(s).padStart(2, '0')}`, '#9aa6c8'],
    ];
    rows.forEach(([label, value, color], i) => {
      const y = 94 + i * 11;
      uiText(label, W / 2 - 4, y, '#d8d4f0', { size: 6, align: 'right' });
      uiText(value, W / 2 + 4, y, color, { size: 6, bold: true });
    });
    drawText(ctx, 'THE END', W / 2, 146, '#ffffff', 3, 'center');
    uiText(T('made_by'), W / 2, 166, '#ffe14d', { size: 6, bold: true, align: 'center', shadow: '#1a1030' });
    if (this.stateT > 1 && Math.floor(time * 2) % 2 === 0) uiText(T('to_title'), W / 2, 190, '#ffffff', { size: 6, align: 'center', shadow: '#1a1030' });
    drawPointer();
  },

  drawTransition() {
    const tr = this.trans;
    const k = 1 - Math.abs((tr.t / tr.dur) * 2 - 1);
    const bands = 18, bh = Math.ceil(H / bands);
    for (let i = 0; i < bands; i++) {
      const kk = clamp(k * 1.5 - (i % 3) * 0.18, 0, 1);
      const w = Math.round(W * kk);
      const x = i % 2 ? W - w : 0;
      pxRect(ctx, x, i * bh, w, bh, '#05030c');
      if (w > 0 && w < W) pxRect(ctx, i % 2 ? x : x + w - 2, i * bh, 2, bh, i % 3 ? '#ff2a8a' : '#29f0ff');
    }
  },
};

// --- spawn warning marker ------------------------------------------------------
function drawTelegraph(tg, time) {
  if (Math.floor(time * 16) % 2) return;
  const k = tg.t / tg.max;
  const s = Math.round(4 + k * 8);
  const col = tg.elite ? '#ffe14d' : '#ff2a8a';
  const x = Math.round(tg.x), y = Math.round(tg.y);
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = x + dx * s, cy = y + dy * s;
    pxRect(ctx, Math.min(cx, cx - dx * 3), cy, 3, 1, col);
    pxRect(ctx, cx, Math.min(cy, cy - dy * 3), 1, 3, col);
  }
  pxRect(ctx, x, y, 1, 1, '#ffffff');
}

// --- glitch post-effect (horizontal tears + chromatic ghost) --------------------
function drawGlitch(amount) {
  const cw = canvas.width, ch = canvas.height;
  if (glitchBuf.width !== cw || glitchBuf.height !== ch) { glitchBuf.width = cw; glitchBuf.height = ch; }
  gctx.clearRect(0, 0, cw, ch);
  gctx.drawImage(canvas, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const n = 2 + Math.floor(amount * 5);
  for (let i = 0; i < n; i++) {
    const y = Math.floor(rand(0, H)) * S;
    const h = Math.floor(rand(1, 9)) * S;
    const off = Math.round(rand(-8, 8) * amount) * S;
    ctx.drawImage(glitchBuf, 0, y, cw, h, off, y, cw, h);
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.16 * amount;
  ctx.drawImage(glitchBuf, 2 * S, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.35 * amount;
  ctx.fillStyle = Math.random() < 0.5 ? '#ff2a8a' : '#29f0ff';
  ctx.fillRect(0, Math.floor(rand(0, H)) * S, cw, S * randInt(1, 2));
  ctx.restore();
}

// --- language, fullscreen & boot ---------------------------------------------------
function setLanguage(lang) {
  LANG = lang;
  Save.data.lang = lang;
  Save.write();
  document.documentElement.lang = lang;
}

function toggleFullscreen() {
  const d = document;
  try {
    if (d.fullscreenElement) { if (d.exitFullscreen) d.exitFullscreen(); }
    else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen();
  } catch (e) { /* not allowed */ }
}

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const availW = window.innerWidth * dpr;
  const availH = window.innerHeight * dpr;
  S = Math.max(1, Math.floor(Math.min(availW / W, availH / H)));
  canvas.width = W * S;
  canvas.height = H * S;
  canvas.style.width = `${(W * S) / dpr}px`;
  canvas.style.height = `${(H * S) / dpr}px`;
  ctx.imageSmoothingEnabled = false;
}

addEventListener('resize', resize);
addEventListener('blur', () => { if (Game.state === 'play' && Game.phase !== 'bossIntro') Game.setState('pause'); });

{
  const nav = typeof navigator !== 'undefined' ? navigator.language || '' : '';
  setLanguage(Save.data.lang || (nav.toLowerCase().startsWith('ko') ? 'ko' : 'en'));
}
initSprites();
resize();
Sound.music('title');
if (document.fonts && document.fonts.load) {
  document.fonts.load("12px 'Galmuri11'").catch(() => {});
  document.fonts.load("12px 'Galmuri11 Bold'").catch(() => {});
}

let lastTime = performance.now();
let acc = 0;
function frame(now) {
  acc += Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  while (acc >= STEP) {
    Game.update(STEP);
    Input.endTick();
    acc -= STEP;
  }
  Game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
