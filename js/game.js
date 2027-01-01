'use strict';
// ---------------------------------------------------------------------------
// Game: state machine, main loop and the course of a run.
//
// states : title | settings | archive | narration | scene | hub | talk | play |
//          pause | clinic | breach | gameover | credits | endingStats
// phases (inside play):
//   intro > wave > waveBreak > (clinic) > ... > relay > (clinic) > bossWarn >
//   bossIntro > boss > bossDeath > purify          and: dying
// Combat rules live in combat.js, rendering in view.js.
// ---------------------------------------------------------------------------

const STEP = 1 / 60;
const WAVES_PER_STAGE = 3;
const INTRO_DUR = 4.6;
const ADAPT_WEIGHT = 0.5;             // how strongly Nexus adapts to the build
const ADAPT_MAX = 8;
const newRun = () => ({ implants: {}, load: 0, shards: 0, repairs: 0, freed: 0, memories: [], weapons: { pulse: 1 }, weapon: 'pulse', quests: {}, bonus: 0, boost: 0 });
const clone = (o) => JSON.parse(JSON.stringify(o));

const Game = Object.assign({
  state: 'title', stateT: 0, talkBack: 'hub', talkThen: null,
  phase: '', phaseT: 0, stageIndex: 0, stage: STAGES[0], wave: 0,
  score: 0, run: newRun(), stats: computeStats({}), threat: 1, adapt: 1, flags: {}, kills: 0, hitsTaken: 0, hacksUsed: 0, playTime: 0, time: 0,
  breachScore: 0, endingType: 'human', newBest: false,
  toast: null, trans: null, banner: null, hintText: '', hintT: 0,
  shake: 0, hitstop: 0, flashT: 0, flashMax: 1, flashColor: '#fff', glitchT: 0, rewriteT: 0, slowT: 0, overloadT: 0, combo: 0, comboT: 0,
  introT: 0, introSting: false, bossFxT: 0, boss: null, vacuum: false, relayHold: 0, god: false, lastHit: '',
  cam: { x: 0, y: 0, fx: 0, fy: 0, z: 1, zx: 0, zy: 0 }, player: null,
  obj: null, relayGuard: null, delivery: null, echo: null, echoPending: null, weaponDrop: null, psaT: 0, psaI: 0, spawnT: 0, extraT: 0, waveT: 0,

  // everything that lives in a map
  clearField() {
    for (const k of ['enemies', 'telegraphs', 'spawnList', 'pBullets', 'eBullets', 'particles', 'rings', 'pickups', 'civilians', 'shardList', 'texts', 'bolts', 'arcNodes', 'rails', 'links', 'flashes', 'zones', 'waves']) this[k] = [];
    this.obj = this.relayGuard = this.boss = this.delivery = this.echo = this.echoPending = this.weaponDrop = null;
    this.hitstop = this.shake = this.flashT = this.slowT = this.overloadT = this.rewriteT = this.relayHold = 0;
    this.vacuum = false; this.cam.z = 1; Hacking.cur = null;
  },

  // --- states ------------------------------------------------------------------
  setState(s) { this.state = s; this.stateT = 0; },
  // glitch wipe; the callback runs at the midpoint while the screen is covered
  transitionTo(fn) { if (this.trans) return; this.trans = { t: 0, dur: 0.55, fn, fired: false }; Sound.sfx('glitch'); },
  notify(text, color = '#ffe14d', t = 3) { this.toast = { text, t, max: t, color }; },

  menuSelect(id) {
    if (id === 'menu_new') this.transitionTo(() => { this.setState('narration'); Narration.open(PROLOGUE, () => this.transitionTo(() => this.startCampaign()), 'dark'); });
    else if (id === 'menu_continue') this.transitionTo(() => this.resumeRun());
    else if (id === 'menu_settings') Settings.open(this, 'title');
    else if (id === 'menu_archive') { Archive.reading = null; this.setState('archive'); }
  },

  startCampaign() {
    this.run = newRun(); this.score = this.kills = this.playTime = this.hitsTaken = this.hacksUsed = 0; this.flags = {}; this.stageIndex = 0; this.stage = STAGES[0];
    this.clearField(); this.refreshStats();
    this.openScene('briefing', () => this.transitionTo(() => this.openHub()));
  },

  openScene(key, onDone) { this.setState('scene'); Scene.open(key, this, onDone); Sound.muffle(false); Sound.music(SCENES[key].music || 'safehouse'); },

  // a conversation over the current screen; the world stands still meanwhile
  talk(lines, then) { this.talkBack = this.state === 'talk' ? this.talkBack : this.state; this.talkThen = then || null; this.setState('talk'); Talk.open(lines, () => { const f = this.talkThen; this.talkThen = null; this.setState(this.talkBack); if (f) f(); }); },

  toTitle() { this.transitionTo(() => { this.setState('title'); TitleMenu.open(); Comms.clear(); Sound.muffle(false); Sound.music('title'); }); },
  resume() { this.setState('play'); Sound.muffle(false); Input.flush(); },
  pause() { this.setState('pause'); Sound.muffle(true); Input.flush(); },

  // --- saving --------------------------------------------------------------------
  saveRun(at, wave = 0) {
    Save.data.run = clone({ at, wave, stage: this.stageIndex, run: this.run, score: this.score, playTime: this.playTime, kills: this.kills, flags: this.flags, hits: this.hitsTaken });
    Save.write();
  },
  resumeRun() {
    const c = Save.data.run; if (!c) return this.startCampaign();
    this.run = Object.assign(newRun(), clone(c.run)); this.score = c.score; this.playTime = c.playTime; this.kills = c.kills || 0; this.flags = clone(c.flags || {}); this.hitsTaken = c.hits || 0;
    this.stageIndex = c.stage; this.stage = STAGES[c.stage]; this.combo = 0; this.tries = c.at === 'boss' ? c.tries || 0 : 0; Sound.muffle(false);
    if (c.at === 'hub') this.openHub(true); else this.startStage(c.stage, c.at, c.wave);
  },
  retry() { this.transitionTo(() => this.resumeRun()); },
  saveBest() { this.newBest = this.score > Save.data.best; if (this.newBest) { Save.data.best = this.score; Save.write(); } },

  // --- hideout ----------------------------------------------------------------------
  openHub(loaded) {
    this.clearField(); Comms.clear(); this.banner = null;
    this.stage = STAGES[this.stageIndex]; if (!loaded) this.run.boost = 0;
    this.refreshStats(); this.setState('hub'); Hub.open(this); Sound.music('hub');
    this.saveRun('hub');
  },
  depart() { this.transitionTo(() => this.startStage(this.stageIndex)); },
  takeQuest(q) { this.run.quests[q.id] = 'taken'; this.notify(T('dlv_taken', L(q.name)), '#a8ffd0'); Sound.sfx('legend'); this.saveRun('hub'); },
  activeQuest() { const q = QUESTS[this.stageIndex]; return q && this.run.quests[q.id] === 'taken' ? q : null; },

  // --- sectors ----------------------------------------------------------------------
  refreshStats() {
    this.stats = computeStats(this.run.implants); this.stats.maxHp += this.run.boost || 0;
    if (this.player) this.player.hp = Math.min(this.player.hp, this.stats.maxHp);
    this.updateThreat();
  },
  updateThreat() {
    const lv = Object.values(this.run.weapons).reduce((a, b) => a + b, 0) - 1, power = estimatePower(this.stats, this.run.load) / BASE_POWER;
    this.adapt = Math.min(ADAPT_MAX, 1 + ADAPT_WEIGHT * Math.max(0, power - 1)) * (1 + lv * 0.03);
    this.threat = this.stage.hpMul * this.adapt * diff().hp;
    if (this.adapt >= 1.5 && !this.flags.threat && this.state === 'play') { this.flags.threat = true; Comms.say('threat'); }
  },

  // from: 'start' | 'wave' (checkpoint) | 'boss' (checkpoint)
  startStage(i, from = 'start', wave = 0) {
    this.stageIndex = i; this.stage = STAGES[i];
    this.clearField(); Comms.clear();
    this.setState('play'); this.refreshStats();
    this.combo = this.comboT = 0; this.wave = wave; this.psaT = 26; this.psaI = randInt(0, 3); this.banner = null;
    if (this.stage.id > Save.data.furthest) { Save.data.furthest = this.stage.id; Save.write(); }
    if (from === 'boss') { this.player = null; this.enterBossRoom(); return; }
    World.load(this.stage.theme, 'field', this.stage.id);
    const s = World.spots.P; this.player = new Player(s.x, s.y, this.stats, this.run);
    const q = this.activeQuest(); if (q) this.delivery = { q, x: World.spots.Q.x, y: World.spots.Q.y, hold: 0, met: false };
    this.updateCam(0, true);
    Sound.music(this.stage.music); Sound.setIntensity(0.3);
    this.setPhase('intro', from === 'start' ? 2.8 : 1.2);
    this.showBanner(`SECTOR 0${this.stage.id}`, stageName(this.stage), from === 'start' ? 2.8 : 1.4);
    if (this.stage.theme === 'core') { Sound.sfx('dive'); this.glitchT = 0.6; }
    if (from === 'start') Comms.say(`s${this.stage.id}_intro`);
  },
  setPhase(name, t = 0) { this.phase = name; this.phaseT = t; },
  bossPhase() { return ['bossWarn', 'bossIntro', 'boss', 'bossDeath', 'purify'].includes(this.phase); },
  showBanner(title, sub, t, small = false) { this.banner = { title, sub, t, max: t, small }; },

  startWave(n) {
    const def = this.stage.waves[n], id = this.stage.id;
    this.wave = n; this.waveT = 0; this.extraT = 4; this.spawnT = 0.6;
    this.saveRun('wave', n);
    this.spawnList = buildSpawnList(def.foes); this.relayGuard = null;
    if (def.civ) this.spawnCivilians(def.civ);
    this.obj = new OBJECTIVES[def.obj](def, this);
    this.setPhase('wave');
    this.showBanner(T('wave', n + 1, WAVES_PER_STAGE), this.obj.title(), 2.2, true);
    Sound.sfx('wave');
    Comms.say(`s${id}_w${n}`); Comms.say(`s${id}_o${n}`);
    const echo = ECHOES.find((e) => e.sector === id && e.wave === n);
    if (echo && !this.run.memories.includes(echo.id) && !this.echo) this.echoPending = { def: echo, t: 5 };
  },

  spawnCivilians(n) { for (let i = 0; i < n && this.civilians.length < 12; i++) { const s = World.freeSpot(this.player.x, this.player.y, 70, 420); this.civilians.push(new Civilian(s.x, s.y)); } },

  // the only things that happen by the clock inside a sector: tips and drops
  waveEvents(dt) {
    this.waveT += dt;
    const f = this.flags, id = this.stage.id, once_ = (k, c, say) => { if (!f[k] && c) { f[k] = true; Comms.say(say || k); } };
    if (id === 1) {
      once_('s1_hack', this.wave === 0 && this.waveT > 13);
      once_('s1_road', World.hazards.some((h) => h.warn > 0) && Comms.idle);
      if (this.wave === 1 && this.waveT > 6 && !this.run.weapons.scatter && !this.weaponDrop) { const p = this.player, s = World.freeSpot(p.x, p.y, 60, 170); this.weaponDrop = { id: 'scatter', ...s }; Sound.sfx('spawn'); Comms.say('s1_scatter'); }
    }
    if (id === 5) once_('gust', World.windT > 0);
    if (id === 6) once_('toggle', World.toggleWarn > 0);
    const d = this.delivery; if (d && !d.met) once_('quest_here', Comms.idle && dist2(this.player.x, this.player.y, d.x, d.y) < 230 * 230);
    if (PSA[id] && (this.psaT -= dt) <= 0 && Comms.idle) { Comms.queue.push(PSA[id][this.psaI++ % PSA[id].length]); this.psaT = rand(32, 42); }
    const w = this.weaponDrop;
    if (w && dist2(w.x, w.y, this.player.x, this.player.y) < 22 * 22) {
      this.weaponDrop = null; this.run.weapons[w.id] = 1; this.player.setWeapon(w.id, this); this.updateThreat();
      this.notify(`${T('weapon_got', L(WEAPONS[w.id].name))}   ${T('weapon_key', WEAPON_KEYS.indexOf(w.id) + 1)}`, WEAPONS[w.id].color, 4); Sound.sfx('install');
      this.rings.push({ x: w.x, y: w.y, r0: 6, r1: 60, life: 0.5, max: 0.5, color: WEAPONS[w.id].color });
    }
  },

  // --- memory echoes -------------------------------------------------------------------
  updateEcho(dt) {
    const ep = this.echoPending, p = this.player;
    if (ep && (ep.t -= dt) <= 0) { const s = World.freeSpot(p.x, p.y, 170, 460); this.echo = { def: ep.def, x: s.x, y: s.y, t: 0 }; this.echoPending = null; this.notify(T('echo_seen'), '#ffe9a8', 2.4); Sound.sfx('phase'); }
    const e = this.echo; if (!e) return;
    e.t += dt;
    if (p.dead || dist2(e.x, e.y, p.x, p.y) > 20 * 20) return;
    this.run.memories.push(e.def.id); Save.addUnique('memories', e.def.id);
    Comms.cur = null; Comms.gap = 0; Comms.queue.unshift(e.def);
    this.notify(T('echo_got', this.run.memories.length, ECHOES.length), '#ffe9a8');
    if (Save.data.memories.length >= ECHOES.length) this.unlockLogs('mem');
    for (let i = 0; i < 3; i++) this.rings.push({ x: e.x, y: e.y, r0: 4 + i * 6, r1: 60 + i * 24, life: 0.6 + i * 0.1, max: 0.6 + i * 0.1, color: i % 2 ? '#ffffff' : '#ffe9a8' });
    this.flash('#ffe9a8', 0.25); this.light(e.x, e.y, 200, '#ffe9a8', 0.8); Sound.sfx('purify');
    this.echo = null;
  },

  // --- deliveries --------------------------------------------------------------------------
  updateDelivery(dt) {
    const d = this.delivery, p = this.player; if (!d || d.met || p.dead) return;
    if (dist2(p.x, p.y, d.x, d.y) < 36 * 36) { d.hold += dt / 0.8; if (Math.random() < 0.3) this.particles.push({ x: d.x + rand(-14, 14), y: d.y - 10, vx: 0, vy: rand(-50, -20), life: 0.6, max: 0.6, color: '#ffe14d', size: 2 }); } else d.hold = Math.max(0, d.hold - dt);
    if (d.hold < 1) return;
    d.met = true;
    this.talk(d.q.give, () => this.finishDelivery(d));
  },
  finishDelivery(d) {
    const q = d.q; this.run.quests[q.id] = 'done'; this.run.shards += q.shards; const l = this.relieve(q.load);
    Save.addUnique('quests', q.id); this.addScore(1500);
    this.notify(`${T('dlv_done', L(q.name))}   ◆+${q.shards}${l ? `  ${T('load_down', Math.round(l))}` : ''}`, '#a8ffd0', 4); Sound.sfx('legend');
    this.unlockLogs(q.id, true);
    for (let i = 0; i < 3; i++) this.rings.push({ x: d.x, y: d.y, r0: 6, r1: 50 + i * 20, life: 0.5 + i * 0.1, max: 0.5 + i * 0.1, color: '#ffe9a8' });
    this.player.invuln = 1.2;
    if (this.phase === 'wave') this.saveQuest();
  },
  // a finished delivery is remembered even if the wave is lost afterwards
  saveQuest() { const c = Save.data.run; if (!c) return; for (const k of ['quests', 'memories']) c.run[k] = clone(this.run[k]); c.run.shards += this.delivery.q.shards; Save.write(); },

  unlockLogs(tag, quiet) {
    const fresh = Save.unlockLogs(tag);
    if (fresh.length && !quiet) this.notify(T('log_decrypted', L(fresh[fresh.length - 1].title)), '#29f0ff', 3.5);
  },

  // --- clinic, firewall hack ------------------------------------------------------------------
  openClinic(mode, next) { Clinic.open(this, mode, next); this.setState('clinic'); Sound.music('clinic'); },
  closeClinic() {
    const next = Clinic.next;
    if (next === 'scene') return this.afterBreach();
    this.transitionTo(() => { this.setState('play'); Input.flush(); if (next === 'wave') { Sound.music(this.stage.music); this.startWave(this.wave + 1); } else this.enterBossRoom(); });
  },
  finishBreach(score) {
    this.breachScore = score;
    if (score > 0) return this.openClinic('legend', 'scene');
    this.run.shards += 40; this.relieve(15); this.afterBreach();
  },
  afterBreach() {
    const n = this.stage.id;
    this.transitionTo(() => this.openScene(`interlude${n}`, () => this.transitionTo(() => { this.stageIndex = n; this.openHub(); })));
  },
  installCard(card) {
    const def = card.def, run = this.run, cur = run.implants[def.id] || 0, add = Math.min(card.stacks, def.max - cur), before = this.stats.synergies, p = this.player;
    run.implants[def.id] = cur + add; run.load += card.load;
    this.refreshStats();
    if (def.id === 'core_hp') p.hp = Math.min(this.stats.maxHp, p.hp + add);
    if (def.id === 'core_shield') p.shieldUp = true;
    Save.addUnique('implants', def.id); Sound.sfx('install'); this.glitchT = 0.2;
    for (const id of this.stats.synergies) if (!before.includes(id)) { Save.addUnique('synergies', id); this.notify(T('synergy_on', L(SYNERGY_BY_ID[id].name)), TAGS[SYNERGY_BY_ID[id].tag].color); Sound.sfx('phase'); }
    if (run.load >= 80 && !this.flags.loadHigh) { this.flags.loadHigh = true; Comms.say('load_high'); }
  },

  // --- boss ---------------------------------------------------------------------------------
  enterBossRoom() {
    const hp = this.player && !this.player.dead ? this.player.hp : this.stats.maxHp, q = this.activeQuest();
    if (q) { this.run.quests[q.id] = 'missed'; this.notify(T('dlv_missed'), '#c8a8b8'); }
    this.clearField(); Comms.clear(); this.wave = WAVES_PER_STAGE;
    World.load(this.stage.theme, 'boss', this.stage.id);
    const s = World.spots.P; this.player = new Player(s.x, s.y, this.stats, this.run); this.player.hp = hp;
    this.saveRun('boss'); Save.data.run.tries = this.tries || 0; this.tries = 0;
    this.updateCam(0, true); this.setPhase('bossWarn', 2.8);
    Sound.music(null); Sound.sfx('warning'); Comms.say(`s${this.stage.id}_boss`);
  },
  beginBossIntro() {
    this.banner = null; this.introT = 0; this.introSting = false;
    this.boss = new BOSS_TYPES[this.stage.boss](); this.boss.scaleHp(this.bossThreat() * (1 - this.mercy())); this.enemies.push(this.boss);
    this.setPhase('bossIntro'); Sound.music(this.stage.bossMusic); Sound.setIntensity(1);
  },
  // boss health follows what the build does to ONE target (see estimateBossPower)
  bossThreat() { const power = estimateBossPower(this.stats, this.run.load, this.run.weapons) / BASE_BOSS_POWER; return this.stage.hpMul * Math.min(ADAPT_MAX, 1 + ADAPT_WEIGHT * Math.max(0, power - 1)) * diff().hp; },
  // every lost attempt at the same boss leaves it a little more damaged
  mercy() { const c = Save.data.run; return c && c.at === 'boss' && c.stage === this.stageIndex ? Math.min(0.42, (c.tries || 0) * 0.07) : 0; },
  endBossIntro() { this.boss.beginFight(); this.setPhase('boss'); this.cam.z = 1; this.showBanner('ENGAGE', '', 1, true); Sound.sfx('select'); Input.flush(); },
  bossDefeated(boss) {
    this.addScore(boss.score); this.kills++;
    this.spawnShards(boss.x, boss.y, boss.shards * this.stats.shardMult);
    this.setPhase('bossDeath', 2.8); this.bossFxT = 0; this.addShake(6); this.flash('#ffffff', 0.25);
    Sound.music(null); Sound.sfx('bigExplode');
    this.purgeBullets('#ffffff'); this.zones = []; this.waves = [];
    for (const e of this.enemies) if (!e.isBoss && !e.dead) { e.dead = true; this.derez(e.x, e.y, e.still(), 1); }
    this.telegraphs = []; this.overloadT = 0; this.slowT = 0; this.hitstop = 0.18;
  },
  phaseShift(boss) {
    this.purgeBullets('#ffffff'); this.zones = []; this.waves = [];
    this.flash('#ffffff', 0.15); this.addShake(5); this.glitchT = 0.3; this.hitstop = 0.1;
    this.rings.push({ x: boss.x, y: boss.y, r0: 10, r1: 150, life: 0.5, max: 0.5, color: '#ff2a8a' });
    this.texts.push({ x: boss.x, y: boss.y - 40, text: `PHASE ${boss.phase}`, life: 1.4, max: 1.4, color: '#ff2a8a', big: true });
    Sound.sfx('phase'); Comms.say(`${boss.key}_p${boss.phase}`);
  },

  // --- the ending ---------------------------------------------------------------------------
  startEnding() {
    const type = this.endingType = this.run.load < 60 ? 'human' : 'machine', done = QUESTS.filter((q) => this.run.quests[q.id] === 'done');
    Save.addUnique('endings', type); this.saveBest(); Save.data.run = null; Save.write();
    const lines = ENDINGS[type].slice(), last = lines.pop();
    if (this.run.memories.length >= 6) lines.splice(ENDING_MEM[type].at + 1, 0, ENDING_MEM[type]);
    for (const q of done) { const e = q.epilogue[type] || q.epilogue; lines.push({ panel: 'people', who: q.id === 'q_letter' && type === 'machine' ? 'moth' : q.to, ex: q.id === 'q_letter' && type === 'machine' ? 'soft' : 'smile', en: e.en, ko: e.ko }); }
    if (done.length === QUESTS.length) lines.push(...EPILOGUE_ALL);
    lines.push(last);
    this.setState('narration');
    Narration.open(lines, () => this.transitionTo(() => { this.setState('credits'); Credits.open(this, () => this.transitionTo(() => this.setState('endingStats'))); }), 'dark');
    Sound.music('ending');
  },

  // --- what the radio strip, arrows and minimap should show -------------------------------------
  objectiveInfo() {
    const o = this.obj;
    switch (this.phase) {
      case 'wave': if (!o) return null; if (o.done && o.type !== 'clear') return { title: T('obj_clear'), status: T('obj_left', this.foesLeft()), progress: null, color: '#39ff88' }; return { title: o.title(), status: o.status(this), progress: o.type === 'clear' ? null : o.progress, color: '#29f0ff', warn: o.type === 'defend' && o.relay.hp < 35 };
      case 'relay': return { title: T('obj_relay'), status: T('obj_relay_n'), progress: this.relayHold, color: '#ffe9a8' };
      case 'boss': return { title: T('obj_boss', this.boss.name), status: '', progress: null, color: '#ff3344' };
      case 'purify': return { title: T('purified'), status: '', progress: World.purifyK, color: '#ffe9a8' };
      case 'intro': case 'waveBreak': return { title: T('obj_break'), status: '', progress: null, color: '#5a6488' };
      default: return null;
    }
  },
  markers() {
    const out = [];
    if (this.phase === 'wave' && this.obj) {
      for (const m of this.obj.markers()) out.push({ x: m.x, y: m.y, c: m.c });
      if (!this.spawnList.length) { const left = this.enemies.filter((e) => !e.dead && !e.ally && !e.vip && !e.phased); if (left.length <= 5) for (const e of left) out.push({ x: e.x, y: e.y, c: '#ff5a6a', small: true }); }
    }
    if (this.phase === 'relay') out.push({ x: World.spots.R.x, y: World.spots.R.y, c: '#ffe9a8', label: T('map_relay') });
    if (this.delivery && !this.delivery.met) out.push({ x: this.delivery.x, y: this.delivery.y - 10, c: '#ffe14d', label: T('dlv') });
    if (this.echo) out.push({ x: this.echo.x, y: this.echo.y, c: '#fff4c8' });
    if (this.weaponDrop) out.push({ x: this.weaponDrop.x, y: this.weaponDrop.y, c: '#ff8a1f' });
    return out;
  },

  // --- update -------------------------------------------------------------------------------------
  update(dt) {
    this.time += dt; this.stateT += dt;
    if (Input.wasPressed('KeyM')) this.notify(T(Sound.toggleMute() ? 'sound_off' : 'sound_on'), '#ffe14d', 1.2);
    if (Input.wasPressed('KeyF')) toggleFullscreen();
    if (this.toast && (this.toast.t -= dt) <= 0) this.toast = null;
    if (this.trans) {
      const tr = this.trans; tr.t += dt;
      if (!tr.fired && tr.t >= tr.dur / 2) { tr.fired = true; tr.fn(); }
      if (tr.t >= tr.dur) this.trans = null;
    } else switch (this.state) {
      case 'title': TitleMenu.update(dt, this); break;
      case 'settings': Settings.update(dt, this); break;
      case 'archive': Archive.update(this); break;
      case 'narration': Narration.update(dt); break;
      case 'scene': Scene.update(dt); break;
      case 'talk': Talk.update(dt); break;
      case 'hub': Hub.update(dt, this); break;
      case 'credits': Credits.update(dt); break;
      case 'endingStats': if (this.stateT > 1 && Input.confirm()) this.toTitle(); break;
      case 'clinic': Clinic.update(dt, this); break;
      case 'breach': Breach.update(dt, this); break;
      case 'pause': Pause.update(this); break;
      case 'gameover': this.updateFx(dt); GameOver.update(this); break;
      case 'play': if (Input.wasPressed('KeyP', 'Escape') && this.phase !== 'bossIntro' && this.phase !== 'dying') this.pause(); else this.updatePlay(dt); break;
    }
    this.shake = Math.max(0, this.shake - dt * 20);
    this.glitchT -= dt;
    Input.mouse.moved = false;
  },

  updatePlay(dt) {
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    const p = this.player, run = this.run, cinematic = this.phase === 'bossIntro';
    this.playTime += dt; this.phaseT -= dt; this.flashT -= dt; this.rewriteT -= dt; this.hintT -= dt;
    if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;
    const wdt = this.phase === 'dying' ? dt * 0.25 : this.slowT > 0 ? dt * 0.35 : dt;
    this.slowT -= dt;
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    if (!cinematic) Comms.update(dt);
    this.updateCam(dt);
    World.update(wdt, this);
    for (const c of this.civilians) c.update(wdt, this);

    if (this.overloadT > 0) { this.overloadT -= dt; if (Math.random() < 0.06) this.glitchT = Math.max(this.glitchT, 0.06); if (this.overloadT <= 0) this.crash(); } else if (run.load >= 100 && !p.dead && ['wave', 'boss'].includes(this.phase)) this.startOverload();
    if (run.load > 40 && Math.random() < (run.load - 40) / 2600) { this.glitchT = Math.max(this.glitchT, rand(0.04, 0.09)); if (run.load > 70 && Math.random() < 0.3) Sound.sfx('glitch'); }

    if (!p.dead && !cinematic) p.update(dt, this);
    if (this.phase === 'wave') { this.waveEvents(dt); this.updateEcho(dt); if (this.obj && !p.dead) this.obj.update(wdt, this); this.spawnFoes(dt); }
    if (this.phase === 'relay') { this.updateEcho(dt); this.waveEvents(dt); }
    if (['wave', 'relay'].includes(this.phase)) this.updateDelivery(dt);
    if (this.state !== 'play') return;

    for (const t of this.telegraphs) { t.t -= wdt; if (t.t <= 0) { const e = this.materialise(t); if (t.extra) e.shards = 0; } }
    this.telegraphs = this.telegraphs.filter((t) => t.t > 0);
    for (const e of this.enemies.slice()) if (!e.dead) e.update(cinematic ? dt : wdt, this);
    this.separateEnemies();
    updatePlayerBullets(this.pBullets, dt, this);
    updateEnemyBullets(this.eBullets, wdt, this);
    if (!cinematic) { this.updateZones(wdt); this.collide(); }
    updateShards(this.shardList, dt, this);
    for (const pk of this.pickups) pk.life -= dt;
    for (const k of ['arcNodes', 'bolts', 'rails', 'links', 'flashes']) { for (const o of this[k]) o.life -= dt; this[k] = this[k].filter((o) => o.life > 0); }
    this.updateFx(dt);
    for (const k of ['enemies', 'pBullets', 'eBullets', 'shardList', 'civilians']) this[k] = this[k].filter((o) => !o.dead);
    this.pickups = this.pickups.filter((pk) => !pk.dead && pk.life > 0);
    this.updatePhase(dt);
  },

  spawnFoes(dt) {
    this.spawnT -= dt;
    let alive = this.telegraphs.length; for (const e of this.enemies) if (!e.ally && !e.vip) alive++;
    Sound.setIntensity(clamp(0.35 + alive * 0.09, 0.35, 1));
    if (this.spawnList.length) { if (this.spawnT <= 0 && alive < this.stage.maxAlive) { this.queueSpawn(this.spawnList.shift()); this.spawnT = this.stage.spawnInterval; } return; }
    // while an objective is still open, a trickle of reinforcements keeps coming
    if (this.obj.done || alive > 2 || (this.extraT -= dt) > 0) return;
    const pool = Object.keys(this.stage.waves[this.wave].foes).filter((k) => !['turret', 'mender', 'mortar'].includes(k));
    this.queueSpawn(pick(pool)); this.telegraphs[this.telegraphs.length - 1].extra = true; this.telegraphs[this.telegraphs.length - 1].elite = false; this.extraT = 2.6;
  },

  updateFx(dt) {
    updateParticles(this.particles, dt); this.particles = this.particles.filter((q) => q.life > 0);
    for (const r of this.rings) r.life -= dt; this.rings = this.rings.filter((r) => r.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= (t.ui ? 11 : 22) * dt; } this.texts = this.texts.filter((t) => t.life > 0);
  },

  updatePhase(dt) {
    const done = this.phaseT <= 0, p = this.player;
    switch (this.phase) {
      case 'intro': if (done) this.startWave(this.wave); break;
      case 'wave':
        if (!this.obj.done || p.dead || this.foesLeft() > 0) break;
        this.setPhase('waveBreak', 1.7); this.vacuum = true;
        for (const e of this.enemies) { e.dead = true; this.derez(e.x, e.y, e.still(), 1); }
        this.purgeBullets('#ffffff');
        this.showBanner(T('wave_clear'), this.wave < WAVES_PER_STAGE - 1 ? T('wave_clear_sub') : '', 1.7);
        Sound.setIntensity(0.3); Comms.say(`s${this.stage.id}_break${this.wave}`);
        break;
      case 'waveBreak':
        if (!done || this.trans) break;
        this.vacuum = false; this.collectAllShards(); this.banner = null;
        if (this.wave < WAVES_PER_STAGE - 1) this.transitionTo(() => this.openClinic('implant', 'wave'));
        else { this.wave = WAVES_PER_STAGE; this.obj = this.relayGuard = null; this.setPhase('relay'); this.relayHold = 0; this.showBanner(T('relay_banner'), T('relay_banner_sub'), 3); Comms.say('relay_open'); Sound.sfx('phase'); }
        break;
      case 'relay': {
        const r = World.spots.R, on = !p.dead && dist2(p.x, (p.y - r.y - 2) * 1.4 + r.y, r.x, r.y) < 54 * 54;
        this.relayHold = clamp(this.relayHold + (on ? dt / 1.1 : -dt * 2), 0, 1);
        if (this.relayHold >= 1 && !this.trans) this.transitionTo(() => this.openClinic('implant', 'boss'));
        break;
      }
      case 'bossWarn': if (done) this.beginBossIntro(); break;
      case 'bossIntro': {
        this.introT += dt;
        const b = this.boss, k = Math.min(easeInOut(this.introT / 0.8), easeInOut((INTRO_DUR - this.introT) / 0.6));
        this.cam.z = lerp(1, 1.5, k); this.cam.zx = lerp(VIEW.w / 2, b.x, k); this.cam.zy = lerp(VIEW.h / 2, b.y + 20, k);
        if (this.introT > 1.2 && !this.introSting) { this.introSting = true; Sound.sfx('sting'); }
        if (this.introT >= INTRO_DUR || (this.introT > 0.6 && (Input.clicked() || Input.wasPressed('Enter', 'Space')))) this.endBossIntro();
        break;
      }
      case 'bossDeath': {
        const b = this.boss; this.bossFxT -= dt;
        if (b && this.bossFxT <= 0 && this.phaseT > 0.6) { this.bossFxT = 0.12; this.explode(b.x + rand(-b.r, b.r), b.y + rand(-b.r, b.r), b.colors, 12, 1.2); Sound.sfx('explode'); }
        if (b && this.phaseT <= 0.6 && !b.finalBlast) {
          b.finalBlast = true; this.derez(b.x, b.y, b.still(), 3); this.explode(b.x, b.y, b.colors.concat(['#ffffff']), 70, 2.8);
          this.flash('#ffffff', 0.4); this.addShake(10); this.glitchT = 0.4; this.light(b.x, b.y, 300, '#ffffff', 0.6); World.scorch(b.x, b.y, 60); Sound.sfx('bigExplode');
        }
        if (!done) break;
        const bonus = p.hp * 500; this.addScore(bonus); this.boss = null; this.vacuum = true; World.purifyK = 0;
        this.setPhase('purify', 5); this.showBanner(T('purified'), T('hp_bonus', bonus), 3.8); Sound.sfx('purify'); Comms.say(`s${this.stage.id}_clear`);
        // the people of the sector come in to look
        for (let i = 0; i < 5; i++) { const c = new Civilian(70 + i * 87 + rand(-14, 14), World.h + 26 + rand(0, 40)); c.state = 'watch'; this.civilians.push(c); }
        break;
      }
      case 'purify':
        World.purifyK = Math.min(1, World.purifyK + dt / 1.8);
        if (World.purifyK >= 1 && !World.pure) World.setPure();
        this.civilians.forEach((c, i) => { if (c.state !== 'watch') return; const go = c.y > World.h - 58 - (i % 3) * 14; c.walk(c.x, c.y - 40, go ? 46 : 0, dt); if (!go) c.face = -Math.PI / 2; if (!go && !c.spoke && Math.random() < 0.012) { c.spoke = true; this.emitText(c.x, c.y - 36, L(pick(FREED_LINES)), '#fff4c8', 2); } });
        if (!done || this.trans) break;
        this.vacuum = false; this.collectAllShards(); this.unlockLogs(`s${this.stage.id}`);
        if (this.stageIndex < STAGES.length - 1) this.transitionTo(() => { this.setState('breach'); Breach.open(); Sound.music('breach'); });
        else this.transitionTo(() => this.openScene('final', () => this.transitionTo(() => this.startEnding())));
        break;
      case 'dying': if (done) { const c = Save.data.run; if (c && c.at === 'boss') c.tries = (c.tries || 0) + 1; this.saveBest(); Save.write(); this.setState('gameover'); Sound.sfx('gameover'); Input.flush(); } break;
    }
  },
}, Combat, View);

// --- language, fullscreen & boot ---------------------------------------------------
function setLanguage(lang) { LANG = lang; Save.data.lang = lang; Save.write(); document.documentElement.lang = lang; clearTextCaches(); }

function toggleFullscreen() {
  const d = document;
  try { if (d.fullscreenElement) { if (d.exitFullscreen) d.exitFullscreen(); } else if (d.documentElement.requestFullscreen) { const r = d.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => {}); } } catch (e) { /* not allowed */ }
}

// render at the next whole multiple and let the browser scale down: text stays
// sharp and the picture always fills the window
function resize() {
  const dpr = window.devicePixelRatio || 1, fit = Math.min((innerWidth * dpr) / W, (innerHeight * dpr) / H);
  S = clamp(Math.ceil(fit - 0.02), 1, 4);
  if (canvas.width !== W * S) { canvas.width = W * S; canvas.height = H * S; }
  canvas.style.width = `${(W * fit) / dpr}px`; canvas.style.height = `${(H * fit) / dpr}px`;
  canvas.style.imageRendering = Math.abs(fit - S) < 0.03 || fit > S ? 'pixelated' : 'auto';
  mctx.imageSmoothingEnabled = false;
}

addEventListener('resize', resize);
addEventListener('blur', () => { if (Game.state === 'play' && Game.phase !== 'bossIntro' && Game.phase !== 'dying' && !Game.trans) Game.pause(); });

{
  const nav = typeof navigator !== 'undefined' ? navigator.language || '' : '';
  setLanguage(Save.data.lang || (nav.toLowerCase().startsWith('ko') ? 'ko' : 'en'));
}
initSprites();
resize();
Game.clearField();
Sound.music('title');
if (document.fonts && document.fonts.load) Promise.all([document.fonts.load("12px 'Galmuri11'", '가A'), document.fonts.load("12px 'Galmuri11 Bold'", '가A')]).then(clearTextCaches).catch(() => {});

let lastTime = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  while (acc >= STEP) {
    Game.update(STEP);
    // presses made during a hit-stop are kept for the first tick after it
    if (!(Game.hitstop > 0 && Game.state === 'play')) Input.endTick();
    acc -= STEP;
  }
  Game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
