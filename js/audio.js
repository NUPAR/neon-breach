'use strict';
// ---------------------------------------------------------------------------
// Procedural retro audio (Web Audio API): sound effects + step-sequenced BGM.
// The AudioContext is created on the first key press (browser autoplay rule).
// ---------------------------------------------------------------------------

const Sound = (() => {
  let ac = null, master, sfxBus, musicBus, noiseBuf;
  let muted = false;
  let current = null, pending = null;
  let step = 0, nextTime = 0, timer = null;
  const lastPlayed = {};

  const midiHz = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ac.destination);
    sfxBus = ac.createGain();
    sfxBus.gain.value = 0.7;
    sfxBus.connect(master);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    lp.connect(master);
    musicBus = ac.createGain();
    musicBus.gain.value = 0.32;
    musicBus.connect(lp);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    if (pending) { const p = pending; pending = null; music(p); }
  }

  function voice(type, f0, t, dur, vol, dest, f1) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(t, dur, vol, dest, filterType, f0, f1) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  // --- sound effects --------------------------------------------------------
  const SFX = {
    shoot: [0.03, (t) => voice('square', 900, t, 0.06, 0.05, sfxBus, 420)],
    laser: [0.03, (t) => voice('sawtooth', 1500, t, 0.1, 0.05, sfxBus, 260)],
    hit: [0.035, (t) => voice('square', 320, t, 0.04, 0.06, sfxBus, 160)],
    block: [0.05, (t) => voice('triangle', 2000, t, 0.05, 0.12, sfxBus, 1300)],
    enemyShot: [0.05, (t) => voice('triangle', 620, t, 0.08, 0.07, sfxBus, 300)],
    explode: [0.04, (t) => {
      noise(t, 0.32, 0.32, sfxBus, 'lowpass', 2200, 120);
      voice('square', 170, t, 0.25, 0.1, sfxBus, 40);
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
      bpm: 92,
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
      bpm: 72,
      prog: [[45, 'm'], [41, 'M'], [48, 'M'], [43, 'M']],
      bass: 'x...............',
      arp: '0...2...4...2...',
      drum: '................',
    },
    clinic: {
      bpm: 80,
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
      bpm: 84,
      prog: [[48, 'M'], [45, 'm'], [41, 'M'], [43, 'M']],
      bass: 'x.......o.......',
      arp: '0...2...4...2...',
      drum: '................',
      key: 72,
      mel: ['5...5.3.2.......', '1...2.3.4...3...', '5...8...7.6.5...', '2...1.2.1.......'],
    },
    // Lumen humming the half-remembered tune in the hideout
    hum: {
      bpm: 72,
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
    archive: {
      bpm: 108,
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
    const bar = Math.floor(s / 16) % song.prog.length;
    const i = s % 16;
    const [root, q] = song.prog[bar];
    const tones = q === 'm' ? [0, 3, 7] : [0, 4, 7];

    const b = song.bass[i];
    if (b === 'x') voice('triangle', midiHz(root), t, stepDur * 1.8, 0.5, musicBus);
    else if (b === 'o') voice('triangle', midiHz(root + 12), t, stepDur * 1.5, 0.4, musicBus);

    const a = song.arp[i];
    if (a !== '.') {
      const n = a.charCodeAt(0) - 48;
      const semi = tones[n % 3] + 12 * Math.floor(n / 3);
      voice('square', midiHz(root + 24 + semi), t, stepDur * 1.6, 0.12, musicBus);
    }

    if (song.mel) {
      const ch = song.mel[bar % song.mel.length][i];
      if (ch >= '1' && ch <= '9') {
        const f = midiHz(song.key + SCALE[ch.charCodeAt(0) - 48]);
        if (song.hum) voice('sine', f / 2, t, stepDur * 3.5, 0.22, musicBus);
        else voice('triangle', f, t, stepDur * 3.2, 0.2, musicBus);
      }
    }

    const d = song.drum[i];
    if (d === 'k') voice('sine', 160, t, 0.14, 0.7, musicBus, 40);
    else if (d === 's') noise(t, 0.12, 0.35, musicBus, 'highpass', 1500);
    else if (d === 'h') noise(t, 0.03, 0.18, musicBus, 'highpass', 7000);
  }

  function schedule() {
    if (!ac || !current) return;
    const stepDur = 60 / SONGS[current].bpm / 4;
    while (nextTime < ac.currentTime + 0.12) {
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
    if (!timer) timer = setInterval(schedule, 25);
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.setValueAtTime(muted ? 0 : 0.55, ac.currentTime);
    return muted;
  }

  return { init, sfx, music, toggleMute, isMuted: () => muted };
})();
