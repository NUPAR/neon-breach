'use strict';
// ---------------------------------------------------------------------------
// Procedural audio (Web Audio API). A small synth: detuned saw bass, plucks,
// pads, drums with sidechain-style ducking, tempo delay and a generated reverb.
// The arrangement opens up with `intensity` (0 calm .. 1 full fight).
// The AudioContext is created on the first key press (browser autoplay rule).
// ---------------------------------------------------------------------------

const Sound = (() => {
  let ac = null, master, sfxBus, musicBus, duck, verb, delay, delayGain, noiseBuf, musicLp;
  let muted = false;
  let current = null, pending = null;
  let step = 0, nextTime = 0, timer = null;
  let intensity = 1, wantIntensity = 1;
  const lastPlayed = {};

  const midiHz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const vol = (k) => Math.pow((Save.data.set[k] ?? 8) / 10, 1.6);

  function impulse(sec, decay) {
    const n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, n, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
    comp.connect(ac.destination);
    master = ac.createGain(); master.connect(comp);
    sfxBus = ac.createGain(); sfxBus.connect(master);
    musicBus = ac.createGain();
    duck = ac.createGain(); duck.connect(musicBus);
    musicLp = ac.createBiquadFilter(); musicLp.type = 'lowpass'; musicLp.frequency.value = 9000;
    musicBus.connect(musicLp); musicLp.connect(master);
    verb = ac.createConvolver(); verb.buffer = impulse(2.2, 2.6);
    const vg = ac.createGain(); vg.gain.value = 0.32; verb.connect(vg); vg.connect(musicBus);
    const sfxVerb = ac.createGain(); sfxVerb.gain.value = 0.06; sfxBus.connect(sfxVerb); sfxVerb.connect(verb);
    delay = ac.createDelay(1.5); delay.delayTime.value = 0.3;
    delayGain = ac.createGain(); delayGain.gain.value = 0.34;
    const dlp = ac.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2600;
    delay.connect(dlp); dlp.connect(delayGain); delayGain.connect(delay); dlp.connect(musicBus);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    applyVolume();
    if (pending) { const p = pending; pending = null; music(p); }
  }

  function applyVolume() {
    if (!ac) return;
    const t = ac.currentTime;
    master.gain.setTargetAtTime(muted ? 0 : 0.85 * vol('master'), t, 0.02);
    sfxBus.gain.setTargetAtTime(0.75 * vol('sfx'), t, 0.02);
    musicBus.gain.setTargetAtTime(0.5 * vol('music'), t, 0.02);
  }

  function voice(type, f0, t, dur, v, dest, f1) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(t, dur, v, dest, filterType, f0, f1) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    if (dur > 0.45) src.loop = true;
    const f = ac.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  // subtractive synth note: 1-3 detuned oscillators through a filter envelope
  function synth(o) {
    const { type = 'sawtooth', f, t, dur, v, cut = 1200, cutTo = 300, q = 4, det = 0, attack = 0.005, send = 0, echo = 0 } = o;
    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass'; flt.Q.value = q;
    flt.frequency.setValueAtTime(cut, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(60, cutTo), t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const d of det ? [-det, det] : [0]) {
      const osc = ac.createOscillator();
      osc.type = type; osc.frequency.value = f; osc.detune.value = d;
      osc.connect(flt); osc.start(t); osc.stop(t + dur + 0.03);
    }
    flt.connect(g); g.connect(o.dest || duck);
    if (send) { const s = ac.createGain(); s.gain.value = send; g.connect(s); s.connect(verb); }
    if (echo) { const s = ac.createGain(); s.gain.value = echo; g.connect(s); s.connect(delay); }
  }

  // --- sound effects --------------------------------------------------------
  const SFX = {
    shoot: [0.03, (t) => { voice('square', 980 + Math.random() * 60, t, 0.05, 0.05, sfxBus, 260); noise(t, 0.045, 0.1, sfxBus, 'bandpass', 2600, 900); voice('sine', 190, t, 0.05, 0.12, sfxBus, 70); }],
    scatter: [0.05, (t) => { noise(t, 0.22, 0.5, sfxBus, 'lowpass', 3800, 240); voice('sawtooth', 210, t, 0.16, 0.2, sfxBus, 45); voice('square', 1200, t, 0.04, 0.05, sfxBus, 300); }],
    rail: [0.05, (t) => { voice('sawtooth', 2400, t, 0.3, 0.12, sfxBus, 90); voice('sine', 130, t, 0.35, 0.4, sfxBus, 32); noise(t, 0.32, 0.22, sfxBus, 'highpass', 5200, 1200); }],
    smart: [0.05, (t) => { for (let i = 0; i < 3; i++) noise(t + i * 0.06, 0.2, 0.18, sfxBus, 'bandpass', 700, 2600); voice('triangle', 520, t, 0.18, 0.1, sfxBus, 1200); }],
    empty: [0.12, (t) => { voice('square', 260, t, 0.04, 0.06, sfxBus, 180); }],
    swap: [0.05, (t) => { voice('square', 520, t, 0.03, 0.05, sfxBus, 780); noise(t + 0.04, 0.04, 0.12, sfxBus, 'highpass', 3000); }],
    hack: [0.08, (t) => { [0, 0.045, 0.09, 0.135].forEach((d, i) => voice('square', [880, 1320, 990, 1760][i], t + d, 0.05, 0.06, sfxBus)); noise(t, 0.2, 0.06, sfxBus, 'highpass', 6000); }],
    freeze: [0.08, (t) => { voice('sine', 2600, t, 0.35, 0.09, sfxBus, 700); noise(t, 0.3, 0.12, sfxBus, 'highpass', 6500, 2500); }],
    crate: [0.05, (t) => { noise(t, 0.16, 0.34, sfxBus, 'lowpass', 1500, 200); voice('square', 140, t, 0.08, 0.1, sfxBus, 60); }],
    ding: [0.05, (t) => { voice('triangle', 1700 + Math.random() * 500, t, 0.05, 0.05, sfxBus, 900); }],
    car: [0.5, (t) => { voice('sawtooth', 70, t, 1.1, 0.24, sfxBus, 160); noise(t, 1.1, 0.3, sfxBus, 'bandpass', 380, 1500); }],
    horn: [0.5, (t) => { for (const d of [0, 0.26]) { voice('square', 392, t + d, 0.18, 0.08, sfxBus); voice('square', 494, t + d, 0.18, 0.08, sfxBus); } }],
    gust: [0.5, (t) => { noise(t, 3, 0.26, sfxBus, 'bandpass', 260, 900); }],
    step: [0.12, (t) => { noise(t, 0.035, 0.035, sfxBus, 'lowpass', 900, 300); }],
    door: [0.3, (t) => { noise(t, 0.4, 0.16, sfxBus, 'bandpass', 500, 1600); voice('sine', 120, t + 0.32, 0.2, 0.25, sfxBus, 60); }],
    deliver: [0.3, (t) => { [523, 659, 784, 1047, 1319].forEach((f, i) => voice('triangle', f, t + i * 0.09, 0.5, 0.12, sfxBus)); }],
    alarm: [0.8, (t) => { for (let i = 0; i < 2; i++) voice('square', 620, t + i * 0.22, 0.14, 0.07, sfxBus, 540); }],
    laser: [0.03, (t) => voice('sawtooth', 1500, t, 0.1, 0.05, sfxBus, 260)],
    hit: [0.035, (t) => voice('square', 320, t, 0.04, 0.06, sfxBus, 160)],
    block: [0.05, (t) => voice('triangle', 2000, t, 0.05, 0.12, sfxBus, 1300)],
    enemyShot: [0.05, (t) => voice('triangle', 620, t, 0.08, 0.07, sfxBus, 300)],
    explode: [0.04, (t) => {
      noise(t, 0.36, 0.34, sfxBus, 'lowpass', 2600, 90);
      voice('sine', 150, t, 0.3, 0.32, sfxBus, 34);
      noise(t, 0.05, 0.16, sfxBus, 'highpass', 4200);
    }],
    bigExplode: [0.2, (t) => {
      noise(t, 1.3, 0.5, sfxBus, 'lowpass', 2600, 50);
      voice('sawtooth', 130, t, 1.1, 0.2, sfxBus, 28);
    }],
    hurt: [0.1, (t) => {
      voice('sawtooth', 420, t, 0.28, 0.22, sfxBus, 70);
      noise(t, 0.18, 0.2, sfxBus, 'highpass', 3000, 600);
    }],
    dash: [0.05, (t) => noise(t, 0.16, 0.16, sfxBus, 'bandpass', 500, 4500)],
    pickup: [0.05, (t) => [523, 659, 784, 1047].forEach((f, i) => voice('square', f, t + i * 0.05, 0.08, 0.08, sfxBus))],
    heal: [0.05, (t) => [392, 523, 659, 784, 1047].forEach((f, i) => voice('triangle', f, t + i * 0.04, 0.12, 0.15, sfxBus))],
    spawn: [0.08, (t) => voice('sine', 220, t, 0.22, 0.05, sfxBus, 880)],
    charge: [0.1, (t) => voice('sawtooth', 90, t, 0.6, 0.07, sfxBus, 900)],
    beam: [0.15, (t) => { voice('sawtooth', 70, t, 0.5, 0.12, sfxBus, 55); noise(t, 0.5, 0.1, sfxBus, 'bandpass', 1200, 800); }],
    warning: [0.5, (t) => {
      for (let i = 0; i < 3; i++) {
        voice('square', 440, t + i * 0.6, 0.28, 0.12, sfxBus);
        voice('square', 330, t + i * 0.6 + 0.3, 0.28, 0.12, sfxBus);
      }
    }],
    select: [0.05, (t) => { voice('square', 660, t, 0.06, 0.08, sfxBus); voice('square', 990, t + 0.06, 0.08, 0.08, sfxBus); }],
    wave: [0.2, (t) => [440, 554, 659].forEach((f, i) => voice('square', f, t + i * 0.08, 0.12, 0.07, sfxBus))],
    clear: [0.5, (t) => [523, 659, 784, 659, 784, 1047].forEach((f, i) => voice('square', f, t + i * 0.11, 0.2, 0.09, sfxBus))],
    gameover: [0.5, (t) => [392, 330, 262, 196].forEach((f, i) => voice('triangle', f, t + i * 0.22, 0.4, 0.2, sfxBus))],
    phase: [0.3, (t) => { voice('sawtooth', 200, t, 0.5, 0.12, sfxBus, 800); noise(t, 0.4, 0.15, sfxBus, 'highpass', 1000, 6000); }],
    shard: [0.025, (t) => voice('square', 1800 + Math.random() * 400, t, 0.04, 0.03, sfxBus, 2600)],
    crit: [0.04, (t) => { voice('square', 1300, t, 0.05, 0.06, sfxBus, 500); noise(t, 0.05, 0.08, sfxBus, 'highpass', 5000); }],
    zap: [0.05, (t) => { noise(t, 0.12, 0.16, sfxBus, 'bandpass', 3200, 700); voice('sawtooth', 1000, t, 0.1, 0.04, sfxBus, 180); }],
    emp: [0.2, (t) => { voice('sine', 70, t, 0.5, 0.3, sfxBus, 30); noise(t, 0.4, 0.22, sfxBus, 'lowpass', 4000, 200); }],
    glitch: [0.12, (t) => { for (let i = 0; i < 5; i++) voice('square', 200 + Math.random() * 2400, t + i * 0.022, 0.02, 0.05, sfxBus); }],
    overload: [0.5, (t) => { voice('sawtooth', 70, t, 1.4, 0.2, sfxBus, 700); noise(t, 1.2, 0.16, sfxBus, 'bandpass', 300, 3600); }],
    install: [0.1, (t) => {
      voice('sawtooth', 180, t, 0.25, 0.07, sfxBus, 900);
      noise(t, 0.18, 0.1, sfxBus, 'highpass', 2500);
      [659, 880, 1175].forEach((f, i) => voice('square', f, t + 0.2 + i * 0.06, 0.1, 0.07, sfxBus));
    }],
    hover: [0.03, (t) => voice('square', 2400, t, 0.015, 0.02, sfxBus)],
    deny: [0.15, (t) => { voice('square', 160, t, 0.16, 0.1, sfxBus); voice('square', 120, t + 0.08, 0.16, 0.1, sfxBus); }],
    type: [0.035, (t) => voice('square', 700 + Math.random() * 500, t, 0.015, 0.018, sfxBus)],
    lock: [0.05, (t) => voice('square', 1500, t, 0.05, 0.08, sfxBus, 1500)],
    breachOk: [0.1, (t) => [784, 1047, 1568].forEach((f, i) => voice('square', f, t + i * 0.05, 0.1, 0.08, sfxBus))],
    breachFail: [0.1, (t) => { voice('sawtooth', 220, t, 0.3, 0.12, sfxBus, 60); noise(t, 0.25, 0.12, sfxBus, 'bandpass', 800, 200); }],
    legend: [0.3, (t) => { [523, 659, 784, 1047, 1319].forEach((f, i) => voice('square', f, t + i * 0.07, 0.22, 0.06, sfxBus)); voice('triangle', 262, t, 0.7, 0.12, sfxBus); }],
    purify: [0.8, (t) => {
      [523, 659, 784, 988, 1175, 1568].forEach((f, i) => voice('triangle', f, t + i * 0.09, 1.4, 0.07, sfxBus));
      noise(t, 1.6, 0.08, sfxBus, 'highpass', 2000, 9000);
    }],
    impact: [0.2, (t) => {
      voice('sine', 90, t, 0.6, 0.6, sfxBus, 25);
      noise(t, 0.7, 0.45, sfxBus, 'lowpass', 1800, 60);
    }],
    sting: [0.5, (t) => {
      [0, 0.12].forEach((d, i) => voice('sawtooth', i ? 233 : 220, t + d, 0.9, 0.12, sfxBus, i ? 116 : 110));
      noise(t, 0.5, 0.12, sfxBus, 'highpass', 4000, 800);
    }],
    dive: [0.5, (t) => { voice('sine', 1600, t, 1.2, 0.15, sfxBus, 60); noise(t, 1.2, 0.2, sfxBus, 'bandpass', 6000, 200); }],
    chain: [0.04, (t) => voice('triangle', 1400 + Math.random() * 600, t, 0.05, 0.05, sfxBus)],
    reboot: [0.5, (t) => { voice('sine', 1200, t, 0.6, 0.12, sfxBus, 200); [262, 392, 523].forEach((f, i) => voice('square', f, t + 0.5 + i * 0.1, 0.15, 0.08, sfxBus)); }],
  };

  function sfx(name) {
    if (!ac || muted) return;
    const def = SFX[name];
    if (!def) return;
    const now = ac.currentTime;
    if (lastPlayed[name] && now - lastPlayed[name] < def[0]) return;
    lastPlayed[name] = now;
    def[1](now + 0.005);
  }

  // --- music ---------------------------------------------------------------
  // prog: [rootMidi, 'm'|'M'] per bar.  bass: x=root o=octave.
  // arp: digit = chord tone index (3+ = next octave).  drum: k/s/h.
  const SONGS = {
    title: {
      bpm: 92, soft: true,
      prog: [[45, 'm'], [41, 'M'], [48, 'M'], [43, 'M']],
      bass: 'x.......x...o...',
      arp: '0.2.4.2.1.3.5.3.',
      drum: '................',
    },
    s1: {
      bpm: 118,
      prog: [[45, 'm'], [41, 'M'], [48, 'M'], [43, 'M']],
      bass: 'x.x.xox.x.x.xoxo',
      arp: '0.2.4...3.2.1...',
      drum: 'k.h.s.h.k.k.s.hh',
    },
    s2: {
      bpm: 126,
      prog: [[40, 'm'], [36, 'M'], [38, 'M'], [35, 'm']],
      bass: 'xxo.xxo.xxo.xoxo',
      arp: '024.024.135.531.',
      drum: 'k.hhs.hhk.hhs.hh',
    },
    s3: {
      bpm: 132,
      prog: [[38, 'm'], [34, 'M'], [41, 'M'], [36, 'M']],
      bass: 'x.xox.xox.xox.xo',
      arp: '0..2..4..3..5.4.',
      drum: 'k.h.s.hkk.h.s.hs',
    },
    boss: {
      bpm: 150,
      prog: [[48, 'm'], [48, 'm'], [44, 'M'], [46, 'M']],
      bass: 'xoxoxoxoxoxoxoxo',
      arp: '0.3.1.4.2.5.4.3.',
      drum: 'k.hsk.hsk.hsksss',
    },
    s4: {
      bpm: 138,
      prog: [[47, 'm'], [43, 'M'], [45, 'M'], [42, 'm']],
      bass: 'x.xxo.x.xxo.x.oo',
      arp: '0241024135312420',
      drum: 'k.hhk.hsk.hhk.hs',
    },
    final: {
      bpm: 160,
      prog: [[47, 'm'], [47, 'm'], [43, 'M'], [42, 'm']],
      bass: 'xoxoxoxoxoxoxoxo',
      arp: '0350350354210421',
      drum: 'kkhskkhskkhskshs',
    },
    safehouse: {
      bpm: 72, soft: true,
      prog: [[45, 'm'], [41, 'M'], [48, 'M'], [43, 'M']],
      bass: 'x...............',
      arp: '0...2...4...2...',
      drum: '................',
    },
    clinic: {
      bpm: 80, soft: true,
      prog: [[45, 'm'], [48, 'M'], [43, 'M'], [40, 'm']],
      bass: 'x.......x..o....',
      arp: '0...2...1...4...',
      drum: 'k.......k.....h.',
    },
    breach: {
      bpm: 144,
      prog: [[50, 'm'], [50, 'm'], [46, 'M'], [48, 'M']],
      bass: 'xxoxxxoxxxoxxoxo',
      arp: '0123454321012345',
      drum: 'k.h.k.h.k.h.k.hh',
    },
    // Dr. Yoon's lullaby: "The rain is a letter from the sky..."
    ending: {
      bpm: 84, soft: true,
      prog: [[48, 'M'], [45, 'm'], [41, 'M'], [43, 'M']],
      bass: 'x.......o.......',
      arp: '0...2...4...2...',
      drum: '................',
      key: 72,
      mel: ['5...5.3.2.......', '1...2.3.4...3...', '5...8...7.6.5...', '2...1.2.1.......'],
    },
    // Lumen humming the half-remembered tune in the hideout
    hum: {
      bpm: 72, soft: true,
      prog: [[48, 'M'], [45, 'm'], [41, 'M'], [43, 'M']],
      bass: 'x...............',
      arp: '0.......2.......',
      drum: '................',
      key: 72,
      hum: true,
      mel: ['5...5.3.2.......', '1...2.3.4...3...', '................', '................'],
    },
    heights: {
      bpm: 100,
      prog: [[41, 'M'], [45, 'm'], [43, 'M'], [48, 'M']],
      bass: 'x...o...x...o...',
      arp: '0.2.4.2.0.2.4.2.',
      drum: 'k...h...s...h...',
    },
    idol: {
      bpm: 152,
      prog: [[48, 'M'], [43, 'M'], [45, 'm'], [41, 'M']],
      bass: 'xoxoxoxoxoxoxoxo',
      arp: '0.2.4.5.4.2.0.2.',
      drum: 'k.hsk.hsk.hsk.ss',
      key: 72,
      mel: ['5.5.6.5.3...1...', '2.2.3.2.1.......', '3.3.4.3.2...5...', '4.3.2.1.2.......'],
    },
    // walking around the hideout
    hub: {
      bpm: 84, soft: true,
      prog: [[41, 'M'], [48, 'M'], [45, 'm'], [43, 'M']],
      bass: 'x.....x...o.....',
      arp: '0..2..4..2..1...',
      drum: 'k.....h.s.....h.',
    },
    archive: {
      bpm: 108, soft: true,
      prog: [[45, 'm'], [41, 'M'], [43, 'M'], [40, 'm']],
      bass: 'x...x.o.x...x.o.',
      arp: '0...2...4...3...',
      drum: 'k...h.h.s...h...',
    },
  };
  const SCALE = [0, 0, 2, 4, 5, 7, 9, 11, 12, 14];

  function playStep(s, t) {
    const song = SONGS[current];
    const stepDur = 60 / song.bpm / 4;
    const barN = Math.floor(s / 16);
    const bar = barN % song.prog.length;
    const i = s % 16;
    const [root, q] = song.prog[bar];
    const tones = q === 'm' ? [0, 3, 7] : [0, 4, 7];
    const soft = song.soft, full = soft ? 1 : intensity;
    const section = Math.floor(barN / 8) % 4;             // every 8 bars the arrangement changes a little

    // pad: one long chord per bar
    if (i === 0) for (const tn of [...tones, 12]) synth({ type: soft ? 'triangle' : 'sawtooth', f: midiHz(root + 12 + tn), t, dur: stepDur * 17, v: soft ? 0.055 : 0.026, cut: soft ? 1600 : 900, cutTo: 500, q: 1, det: 7, attack: stepDur * 3, send: 0.6 });

    const b = song.bass[i];
    if (b === 'x' || b === 'o') {
      const f = midiHz(root + (b === 'o' ? 12 : 0));
      if (soft) synth({ type: 'triangle', f, t, dur: stepDur * 3, v: 0.36, cut: 900, cutTo: 300, q: 1 });
      else { synth({ f, t, dur: stepDur * 1.7, v: 0.26, cut: 500 + 1100 * full, cutTo: 140, q: 7, det: 6 }); voice('sine', f, t, stepDur * 1.6, 0.26, duck); }
    }

    const a = song.arp[i];
    if (a !== '.' && (full > 0.3 || i % 4 === 0)) {
      const n = a.charCodeAt(0) - 48;
      const semi = tones[n % 3] + 12 * Math.floor(n / 3);
      const oct = section === 2 && !soft ? 36 : 24;
      synth({ type: soft ? 'triangle' : 'square', f: midiHz(root + oct + semi), t, dur: stepDur * (soft ? 4 : 1.8), v: soft ? 0.1 : 0.05 + 0.02 * full, cut: soft ? 3000 : 2400, cutTo: 500, q: 3, send: 0.3, echo: 0.35 });
    }

    // lead: answers the arp in fights
    if (!soft && !song.mel && full > 0.75 && section % 2 === 1 && (i === 0 || i === 6 || i === 10)) {
      const tn = tones[(bar + (i > 5 ? 1 : 0) + (i > 9 ? 1 : 0)) % 3];
      synth({ f: midiHz(root + 24 + tn), t, dur: stepDur * (i === 10 ? 6 : 4), v: 0.06, cut: 2600, cutTo: 900, q: 2, det: 9, attack: 0.02, send: 0.5, echo: 0.4 });
    }

    if (song.mel) {
      const ch = song.mel[bar % song.mel.length][i];
      if (ch >= '1' && ch <= '9') {
        const f = midiHz(song.key + SCALE[ch.charCodeAt(0) - 48]);
        if (song.hum) synth({ type: 'sine', f: f / 2, t, dur: stepDur * 4, v: 0.2, cut: 1800, cutTo: 900, q: 0.5, attack: 0.05, send: 0.7 });
        else synth({ type: 'triangle', f, t, dur: stepDur * 3.6, v: 0.17, cut: 4200, cutTo: 1200, q: 1, attack: 0.01, send: 0.5, echo: 0.25 });
      }
    }

    const d = song.drum[i];
    if (d === 'k') {
      voice('sine', 165, t, 0.18, soft ? 0.4 : 0.75, musicBus, 38); noise(t, 0.015, 0.2, musicBus, 'highpass', 3000);
      if (!soft) { duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(0.45, t); duck.gain.linearRampToValueAtTime(1, t + stepDur * 2.2); }
    } else if (d === 's' && full > 0.3) { noise(t, 0.16, soft ? 0.14 : 0.34, musicBus, 'highpass', 1400); voice('triangle', 210, t, 0.09, soft ? 0.08 : 0.22, musicBus, 120); } else if (d === 'h' && full > 0.15) noise(t, 0.035, soft ? 0.05 : 0.13, musicBus, 'highpass', 7500);
    if (!soft && full > 0.6 && i % 2 === 1 && d === '.') noise(t, 0.02, 0.05, musicBus, 'highpass', 9000);
    if (!soft && i === 0 && barN % 8 === 0 && barN) noise(t, 1.4, 0.16, musicBus, 'highpass', 5000, 9000);
    // drum fill at the end of a section
    if (!soft && full > 0.6 && barN % 8 === 7 && i >= 12) { noise(t, 0.09, 0.22, musicBus, 'highpass', 1200 + i * 120); voice('triangle', 260 - i * 8, t, 0.08, 0.16, musicBus, 90); }
  }

  function schedule() {
    if (!ac || !current) return;
    intensity += (wantIntensity - intensity) * 0.02;
    const stepDur = 60 / SONGS[current].bpm / 4;
    if (nextTime < ac.currentTime - 0.5) nextTime = ac.currentTime + 0.05;      // tab was asleep
    while (nextTime < ac.currentTime + 0.14) {
      playStep(step, nextTime);
      nextTime += stepDur;
      step++;
    }
  }

  function music(name) {
    if (!ac) { pending = name; return; }
    if (current === name) return;
    current = name && SONGS[name] ? name : null;
    step = 0;
    nextTime = ac.currentTime + 0.06;
    if (current) delay.delayTime.setValueAtTime(Math.min(1.4, 60 / SONGS[current].bpm * 0.75), ac.currentTime);
    duck.gain.cancelScheduledValues(ac.currentTime); duck.gain.setValueAtTime(1, ac.currentTime);
    if (!timer) timer = setInterval(schedule, 25);
  }

  // muffle the music (pause menu, overload)
  function muffle(on) { if (ac) musicLp.frequency.setTargetAtTime(on ? 700 : 9000, ac.currentTime, 0.12); }

  function toggleMute() {
    muted = !muted;
    applyVolume();
    return muted;
  }

  return { init, sfx, music, muffle, applyVolume, toggleMute, isMuted: () => muted, setIntensity: (v) => { wantIntensity = v; } };
})();
