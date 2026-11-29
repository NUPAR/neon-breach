'use strict';
// ---------------------------------------------------------------------------
// Persistent records (localStorage). Every access is guarded: private windows
// or blocked storage simply fall back to in-memory values.
// ---------------------------------------------------------------------------

const Save = (() => {
  const KEY = 'neon-breach.v3';
  const data = { lang: null, best: 0, furthest: 0, endings: [], synergies: [], implants: [], logs: [], memories: [], freed: 0 };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) Object.assign(data, JSON.parse(raw));
  } catch (e) { /* storage unavailable */ }

  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
  }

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
