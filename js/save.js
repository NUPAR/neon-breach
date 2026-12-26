'use strict';
// ---------------------------------------------------------------------------
// Persistent records, settings and the current run (localStorage). Every access
// is guarded: private windows or blocked storage fall back to memory.
// ---------------------------------------------------------------------------

const Save = (() => {
  const KEY = 'neon-breach.v5', OLD = 'neon-breach.v3';
  const data = {
    lang: null, best: 0, furthest: 0, endings: [], synergies: [], implants: [], logs: [], memories: [], freed: 0, quests: [],
    run: null,
    set: { master: 8, music: 7, sfx: 8, shake: 2, flash: 2, diff: 1 },
  };
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const saved = read(KEY) || read(OLD);          // records from the previous version carry over
  if (saved && typeof saved === 'object') {
    const set = Object.assign({}, data.set, saved.set);
    Object.assign(data, saved, { set });
    for (const k of ['endings', 'synergies', 'implants', 'logs', 'memories', 'quests']) if (!Array.isArray(data[k])) data[k] = [];
  }

  function write() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ } }

  function addUnique(listName, id) {
    if (!data[listName].includes(id)) { data[listName].push(id); write(); return true; }
    return false;
  }

  // unlock every data log tagged with `tag`; returns the newly decrypted logs
  function unlockLogs(tag) {
    const fresh = LOGS.filter((l) => l.unlock === tag && !data.logs.includes(l.id));
    fresh.forEach((l) => data.logs.push(l.id));
    if (fresh.length) write();
    return fresh;
  }

  unlockLogs('start');
  return { data, write, addUnique, unlockLogs };
})();

// difficulty: enemy health, bullet speed, extra max HP, grace time after a hit
const DIFFS = [
  { key: 'diff_story', hp: 0.75, bullet: 0.86, extraHp: 2, grace: 1.6 },
  { key: 'diff_normal', hp: 1, bullet: 1, extraHp: 0, grace: 1.3 },
  { key: 'diff_nightmare', hp: 1.2, bullet: 1.1, extraHp: -1, grace: 0.9 },
];
const diff = () => DIFFS[Save.data.set.diff] || DIFFS[1];
