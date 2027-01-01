'use strict';
// ---------------------------------------------------------------------------
// Cyberware: implants, legendary prototypes, synergies and stat computation.
// Implants stack; every install raises SYSTEM LOAD (the risk meter).
// ---------------------------------------------------------------------------

const TAGS = {
  optic:     { color: '#29f0ff', name: { en: 'OPTIC', ko: '광학' } },
  ballistic: { color: '#ff8a1f', name: { en: 'BALLISTIC', ko: '탄도' } },
  mobility:  { color: '#39ff88', name: { en: 'MOBILITY', ko: '기동' } },
  electric:  { color: '#ffe14d', name: { en: 'ELECTRIC', ko: '전기' } },
  net:       { color: '#d1a8ff', name: { en: 'NET', ko: '네트' } },
};

const SLOTS = {
  optic:  { icon: 'icoOptic',  name: { en: 'OPTICS', ko: '광학 계열' } },
  arm:    { icon: 'icoArm',    name: { en: 'ARMS', ko: '팔' } },
  leg:    { icon: 'icoLeg',    name: { en: 'LEGS', ko: '다리' } },
  nerve:  { icon: 'icoNerve',  name: { en: 'NERVOUS SYS', ko: '신경계' } },
  core:   { icon: 'icoCore',   name: { en: 'CORE', ko: '심장/피부' } },
  deck:   { icon: 'icoDeck',   name: { en: 'CYBERDECK', ko: '사이버덱' } },
  legend: { icon: 'icoLegend', name: { en: 'PROTOTYPE', ko: '시제품' } },
};

const RARITY = {
  common: { color: '#29f0ff', weight: 3 },
  rare:   { color: '#9a4dff', weight: 1.6 },
  legend: { color: '#ffe14d', weight: 1 },
};

const IMPLANTS = [
  // --- optics ---
  { id: 'optic_crit', slot: 'optic', tags: ['optic'], rarity: 'common', load: 7, max: 3,
    name: { en: 'Hawk-Eye Lens', ko: '호크아이 렌즈' },
    desc: { en: '+10% critical hit chance.', ko: '치명타 확률 +10%' },
    apply: (s, n) => { s.crit += 0.1 * n; } },
  { id: 'optic_weak', slot: 'optic', tags: ['optic'], rarity: 'common', load: 7, max: 3,
    name: { en: 'Weakpoint Scanner', ko: '약점 스캐너' },
    desc: { en: '+60% critical damage.', ko: '치명타 피해 +60%' },
    apply: (s, n) => { s.critMult += 0.6 * n; } },
  { id: 'optic_seek', slot: 'optic', tags: ['optic'], rarity: 'rare', load: 12, max: 2,
    name: { en: 'Smart-Link Optics', ko: '스마트링크 광학' },
    desc: { en: 'Bullets curve toward nearby enemies.', ko: '탄환이 가까운 적을 향해 휘어집니다.' },
    apply: (s, n) => { s.homing += 2.2 * n; } },
  // --- arms ---
  { id: 'arm_dmg', slot: 'arm', tags: [], rarity: 'common', load: 10, max: 5,
    name: { en: 'Titan Servos', ko: '타이탄 서보' },
    desc: { en: '+20% damage.', ko: '공격력 +20%' },
    apply: (s, n) => { s.dmg *= 1 + 0.2 * n; } },
  { id: 'arm_rate', slot: 'arm', tags: [], rarity: 'common', load: 10, max: 4,
    name: { en: 'Overclocked Trigger', ko: '오버클럭 방아쇠' },
    desc: { en: '+18% fire rate.', ko: '연사 속도 +18%' },
    apply: (s, n) => { s.fireInterval /= 1 + 0.18 * n; } },
  { id: 'arm_multi', slot: 'arm', tags: ['ballistic'], rarity: 'rare', load: 14, max: 3,
    name: { en: 'Split Barrel', ko: '분열 총열' },
    desc: { en: '+1 projectile per shot. Damage is split between them.', ko: '발사 탄환 +1. 피해는 탄환끼리 나눠 갖습니다.' },
    apply: (s, n) => { s.shots += n; } },
  { id: 'arm_pierce', slot: 'arm', tags: ['ballistic'], rarity: 'common', load: 11, max: 3,
    name: { en: 'Rail Coil', ko: '레일 코일' },
    desc: { en: 'Bullets pierce +1 enemy and fly faster.', ko: '탄환이 적을 1명 더 관통하고 더 빨라집니다.' },
    apply: (s, n) => { s.pierce += n; s.bulletSpeed *= 1 + 0.15 * n; } },
  { id: 'arm_bounce', slot: 'arm', tags: ['ballistic'], rarity: 'rare', load: 10, max: 2,
    name: { en: 'Ricochet Chip', ko: '도탄 칩' },
    desc: { en: 'Bullets bounce off walls and cover once more.', ko: '탄환이 벽과 엄폐물에서 한 번 더 튕깁니다.' },
    apply: (s, n) => { s.bounce += n; } },
  // --- legs ---
  { id: 'leg_speed', slot: 'leg', tags: ['mobility'], rarity: 'common', load: 5, max: 3,
    name: { en: 'Sprint Actuators', ko: '질주 액추에이터' },
    desc: { en: '+15% move speed.', ko: '이동 속도 +15%' },
    apply: (s, n) => { s.speed *= 1 + 0.15 * n; } },
  { id: 'leg_charge', slot: 'leg', tags: ['mobility'], rarity: 'rare', load: 12, max: 2,
    name: { en: 'Twin Boosters', ko: '트윈 부스터' },
    desc: { en: '+1 dash charge.', ko: '대시 충전 +1' },
    apply: (s, n) => { s.dashCharges += n; } },
  { id: 'leg_arc', slot: 'leg', tags: ['electric'], rarity: 'rare', load: 12, max: 2,
    name: { en: 'Arc Treads', ko: '아크 트레드' },
    desc: { en: 'Dashing leaves lightning that shocks enemies.', ko: '대시 경로에 적을 감전시키는 번개를 남깁니다.' },
    apply: (s, n) => { s.arc += 3 * n; } },
  { id: 'arm_heavy', slot: 'arm', tags: ['ballistic'], rarity: 'common', load: 9, max: 3,
    name: { en: 'Heavy Mounts', ko: '중화기 거치대' },
    desc: { en: '+25% damage with scatter, rail and smart weapons.', ko: '산탄, 레일, 스마트 무기의 피해 +25%' },
    apply: (s, n) => { s.heavy *= 1 + 0.25 * n; } },
  // --- nervous system ---
  { id: 'ner_reflex', slot: 'nerve', tags: ['mobility'], rarity: 'common', load: 8, max: 2,
    name: { en: 'Synaptic Accelerator', ko: '시냅스 가속기' },
    desc: { en: '−25% dash recharge time.', ko: '대시 재충전 시간 −25%' },
    apply: (s, n) => { s.dashCd *= Math.pow(0.75, n); } },
  { id: 'ner_slow', slot: 'nerve', tags: ['mobility'], rarity: 'rare', load: 14, max: 1,
    name: { en: 'Chrono Reflex', ko: '크로노 반사신경' },
    desc: { en: 'Dashing slows time around you for a moment.', ko: '대시하면 잠시 주변의 시간이 느려집니다.' },
    apply: (s) => { s.slowDash = 0.9; } },
  { id: 'ner_chain', slot: 'nerve', tags: ['electric'], rarity: 'rare', load: 12, max: 2,
    name: { en: 'Neural Arc', ko: '뉴럴 아크' },
    desc: { en: 'Kills have a 30% chance to chain lightning to nearby foes.', ko: '적 처치 시 30% 확률로 주변 적에게 번개가 연쇄됩니다.' },
    apply: (s, n) => { s.chain += 0.3 * n; } },
  // --- core ---
  { id: 'core_hp', slot: 'core', tags: [], rarity: 'common', load: 9, max: 3,
    name: { en: 'Subdermal Plating', ko: '피하 장갑판' },
    desc: { en: '+1 max HP and repair 1 HP.', ko: '최대 체력 +1, 체력 1 회복' },
    apply: (s, n) => { s.maxHp += n; } },
  { id: 'core_emp', slot: 'core', tags: ['electric'], rarity: 'rare', load: 10, max: 1,
    name: { en: 'Retaliation EMP', ko: '보복 EMP' },
    desc: { en: 'When hit, release an EMP that erases bullets and shocks enemies.', ko: '피격 시 EMP를 방출해 주변 탄환을 지우고 적을 감전시킵니다.' },
    apply: (s) => { s.emp = 1; } },
  { id: 'core_shield', slot: 'core', tags: [], rarity: 'rare', load: 14, max: 1,
    name: { en: 'Kinetic Barrier', ko: '키네틱 방벽' },
    desc: { en: 'A barrier blocks one hit. Recharges every 12s.', ko: '방벽이 공격을 1회 막습니다. 12초마다 재충전됩니다.' },
    apply: (s) => { s.shield = 1; } },
  { id: 'core_cell', slot: 'core', tags: ['electric'], rarity: 'common', load: 7, max: 2,
    name: { en: 'Fusion Cell', ko: '융합 전지' },
    desc: { en: '+35 max energy, energy recharges 35% faster.', ko: '최대 에너지 +35, 에너지 충전 속도 +35%' },
    apply: (s, n) => { s.maxEn += 35 * n; s.enRegen *= 1 + 0.35 * n; } },
  // --- cyberdeck ---
  { id: 'deck_ram', slot: 'deck', tags: ['net'], rarity: 'common', load: 6, max: 3,
    name: { en: 'RAM Expansion', ko: '램 확장' },
    desc: { en: '+2 max RAM, RAM recharges 25% faster.', ko: '최대 램 +2, 램 충전 속도 +25%' },
    apply: (s, n) => { s.maxRam += 2 * n; s.ramRegen *= 1 + 0.25 * n; } },
  { id: 'deck_spread', slot: 'deck', tags: ['net'], rarity: 'rare', load: 11, max: 2,
    name: { en: 'Contagion Protocol', ko: '전염 프로토콜' },
    desc: { en: 'Quickhacks jump to 1 more enemy near the target.', ko: '해킹이 대상 근처의 적 1명에게 더 옮겨 갑니다.' },
    apply: (s, n) => { s.hackSpread += n; } },
  { id: 'ner_hack', slot: 'nerve', tags: ['net'], rarity: 'common', load: 8, max: 2,
    name: { en: 'Exploit Library', ko: '취약점 라이브러리' },
    desc: { en: 'Hacked enemies take +25% damage. Hacks last 25% longer.', ko: '해킹된 적이 피해를 25% 더 받고, 해킹이 25% 더 오래갑니다.' },
    apply: (s, n) => { s.hackVuln += 0.25 * n; s.hackTime *= 1 + 0.25 * n; } },
  { id: 'deck_drone', slot: 'deck', tags: ['net'], rarity: 'rare', load: 14, max: 2,
    name: { en: 'Combat Drone', ko: '전투 드론' },
    desc: { en: 'A drone orbits you and fires at enemies.', ko: '드론이 주위를 돌며 적을 자동으로 공격합니다.' },
    apply: (s, n) => { s.drones += n; } },
  { id: 'deck_bomb', slot: 'deck', tags: ['net'], rarity: 'rare', load: 12, max: 2,
    name: { en: 'Logic Bomb', ko: '로직 밤' },
    desc: { en: 'Hits may plant a virus that detonates after 1.2s.', ko: '적중 시 확률적으로 바이러스를 심어 1.2초 후 폭발시킵니다.' },
    apply: (s, n) => { s.bomb += 0.08 * n; } },
  { id: 'deck_daemon', slot: 'deck', tags: ['net'], rarity: 'rare', load: 12, max: 2,
    name: { en: 'Overload Daemon', ko: '오버로드 데몬' },
    desc: { en: 'Enemies explode when killed.', ko: '처치한 적이 폭발합니다.' },
    apply: (s, n) => { s.killBlast += 2 * n; } },
  { id: 'deck_siphon', slot: 'deck', tags: [], rarity: 'common', load: 3, max: 2,
    name: { en: 'Data Siphon', ko: '데이터 사이펀' },
    desc: { en: 'Bigger shard magnet. +30% shards.', ko: '샤드 자석 범위 증가, 샤드 획득 +30%' },
    apply: (s, n) => { s.magnet *= 1 + 0.7 * n; s.shardMult += 0.3 * n; } },

  // --- legendary prototypes (ICE Breach rewards only) ---
  { id: 'lg_zero', slot: 'legend', tags: [], rarity: 'legend', load: 18, max: 1, legendary: true,
    name: { en: 'Zero-Day Exploit', ko: '제로데이 익스플로잇' },
    desc: { en: 'Every 7th shot is a piercing mega-bolt dealing 6× damage.', ko: '7발마다 6배 피해의 관통 메가볼트를 발사합니다.' },
    apply: (s) => { s.zeroDay = true; } },
  { id: 'lg_heart', slot: 'legend', tags: [], rarity: 'legend', load: 18, max: 1, legendary: true,
    name: { en: 'Second Heart', ko: '두 번째 심장' },
    desc: { en: 'Once per sector, survive a fatal hit and reboot with 2 HP.', ko: '구역마다 한 번, 치명상을 버티고 체력 2로 재부팅합니다.' },
    apply: (s) => { s.secondHeart = true; } },
  { id: 'lg_mirror', slot: 'legend', tags: [], rarity: 'legend', load: 18, max: 1, legendary: true,
    name: { en: 'Mirror Firewall', ko: '미러 방화벽' },
    desc: { en: 'Dashing through enemy bullets reflects them back.', ko: '대시로 적 탄환을 통과하면 반사합니다.' },
    apply: (s) => { s.mirror = true; } },
  { id: 'lg_swarm', slot: 'legend', tags: ['net'], rarity: 'legend', load: 18, max: 1, legendary: true,
    name: { en: 'Swarm Protocol', ko: '스웜 프로토콜' },
    desc: { en: '+2 combat drones.', ko: '전투 드론 +2' },
    apply: (s) => { s.drones += 2; } },
  { id: 'lg_dawn', slot: 'legend', tags: [], rarity: 'legend', load: 18, max: 1, legendary: true,
    name: { en: 'Dawn Core', ko: '새벽 코어' },
    desc: { en: 'Every 20 kills, a purifying pulse clears bullets and damages all enemies.', ko: '20명 처치마다 정화 파동으로 탄환을 지우고 모든 적에게 피해를 줍니다.' },
    apply: (s) => { s.dawn = true; } },
  { id: 'lg_limiter', slot: 'legend', tags: [], rarity: 'legend', load: 18, max: 1, legendary: true,
    name: { en: 'Overdrive Limiter', ko: '오버드라이브 리미터' },
    desc: { en: 'System Load damage bonus doubled. Crashes no longer cost HP.', ko: '시스템 부하 공격력 보너스 2배. 시스템 다운 시 체력을 잃지 않습니다.' },
    apply: (s) => { s.limiter = true; } },
];

const IMPLANT_BY_ID = Object.fromEntries(IMPLANTS.map((i) => [i.id, i]));

const SYNERGIES = [
  { id: 'overcharge', tag: 'electric', name: { en: 'OVERCHARGE PROTOCOL', ko: '과충전 프로토콜' },
    desc: { en: 'Electric damage ×2, lightning chains +2.', ko: '전기 피해 2배, 번개 연쇄 +2' },
    apply: (s) => { s.elecMult *= 2; s.chainTargets += 2; } },
  { id: 'storm', tag: 'ballistic', name: { en: 'BULLET STORM', ko: '탄막 폭풍' },
    desc: { en: '+1 projectile, +1 ricochet.', ko: '탄환 +1, 도탄 +1' },
    apply: (s) => { s.shots += 1; s.bounce += 1; } },
  { id: 'deadeye', tag: 'optic', name: { en: 'DEADEYE', ko: '데드아이' },
    desc: { en: '+15% crit chance. Crits detonate.', ko: '치명타 확률 +15%, 치명타가 폭발합니다.' },
    apply: (s) => { s.crit += 0.15; s.critBlast = 2; } },
  { id: 'phantom', tag: 'mobility', name: { en: 'PHANTOM STEP', ko: '팬텀 스텝' },
    desc: { en: 'Dashing through enemies slices them. −20% dash recharge.', ko: '대시로 적을 통과하면 베어냅니다. 대시 재충전 −20%' },
    apply: (s) => { s.dashHit = 5; s.dashCd *= 0.8; } },
  { id: 'hive', tag: 'net', name: { en: 'HIVE MIND', ko: '하이브 마인드' },
    desc: { en: '+1 drone. Drone shots plant logic bombs; bombs spread.', ko: '드론 +1, 드론 탄환이 로직 밤을 심고 폭발이 전염됩니다.' },
    apply: (s) => { s.drones += 1; s.droneBomb = 0.15; s.bombChain = 0.5; } },
];
const SYNERGY_BY_ID = Object.fromEntries(SYNERGIES.map((s) => [s.id, s]));
const SYNERGY_NEED = 3;

function baseStats() {
  return {
    dmg: 1, fireInterval: 0.16, bulletSpeed: 240, shots: 1, spread: 0.14,
    pierce: 0, bounce: 0, crit: 0.05, critMult: 2, homing: 0,
    speed: 90, dashCharges: 1, dashCd: 0.75, dashTime: 0.16,
    maxHp: 5, magnet: 44, shardMult: 1,
    arc: 0, chain: 0, chainTargets: 2, elecMult: 1, emp: 0, shield: 0,
    drones: 0, droneBomb: 0, bomb: 0, bombChain: 0, killBlast: 0,
    heavy: 1, maxEn: 100, enRegen: 7, maxRam: 8, ramRegen: 0.3, hackSpread: 0, hackVuln: 0.25, hackTime: 1,
    slowDash: 0, dashHit: 0, critBlast: 0,
    zeroDay: false, secondHeart: false, mirror: false, dawn: false, limiter: false,
    synergies: [],
  };
}

function tagCount(implants, tag) {
  let n = 0;
  for (const [id, stacks] of Object.entries(implants)) {
    if (IMPLANT_BY_ID[id].tags.includes(tag)) n += stacks;
  }
  return n;
}

function computeStats(implants) {
  const s = baseStats();
  for (const [id, n] of Object.entries(implants)) IMPLANT_BY_ID[id].apply(s, n);
  s.synergies = SYNERGIES.filter((sy) => tagCount(implants, sy.tag) >= SYNERGY_NEED).map((sy) => sy.id);
  for (const id of s.synergies) SYNERGY_BY_ID[id].apply(s);
  s.maxHp = Math.max(2, s.maxHp + diff().extraHp);
  s.crit = Math.min(s.crit, 0.9);
  s.fireInterval = Math.max(0.045, s.fireInterval);
  return s;
}

// weighted random pick of n distinct implants that are not maxed out
function rollFrom(pool, n) {
  const out = [];
  const items = pool.slice();
  while (out.length < n && items.length) {
    const total = items.reduce((a, d) => a + RARITY[d.rarity].weight, 0);
    let r = Math.random() * total;
    let idx = 0;
    for (; idx < items.length - 1; idx++) {
      r -= RARITY[items[idx].rarity].weight;
      if (r <= 0) break;
    }
    out.push(items.splice(idx, 1)[0]);
  }
  return out;
}

function rollImplantCards(implants, n = 3) {
  const pool = IMPLANTS.filter((d) => !d.legendary && (implants[d.id] || 0) < d.max);
  return rollFrom(pool, n).map((def) => {
    const room = def.max - (implants[def.id] || 0);
    const unstable = room >= 2 && Math.random() < 0.18;
    return makeCard(def, unstable ? 2 : 1, unstable);
  });
}

function rollLegendCards(implants, n) {
  const pool = IMPLANTS.filter((d) => d.legendary && !implants[d.id]);
  return rollFrom(pool, n).map((def) => makeCard(def, 1, false));
}

function makeCard(def, stacks, unstable) {
  const load = unstable ? Math.round(def.load * 2.2) + 4 : def.load;
  return { def, stacks, unstable, load };
}

// damage multiplier from SYSTEM LOAD (the reward side of the risk system)
function loadDamageBonus(load, stats) {
  return 1 + Math.min(load, 120) / (stats.limiter ? 150 : 300);
}

// extra projectiles split the damage (3 shots ≈ 1.8× total if all connect)
function shotDamageFactor(shots) {
  return 1 / (1 + 0.35 * (shots - 1));
}

// rough DPS estimate of a build, used by Nexus "adaptive security"
function estimatePower(st, load) {
  const crit = 1 + st.crit * (st.critMult - 1);
  // single-target estimate: side projectiles of a spread only partly connect
  const spread = (1 + (st.shots - 1) * 0.45) * shotDamageFactor(st.shots);
  const utility = 1 + st.pierce * 0.08 + st.bounce * 0.06 + (st.homing > 0 ? 0.12 : 0);
  let dps = (st.dmg * crit * spread * utility) / st.fireInterval;
  if (st.zeroDay) dps *= 1.7;
  dps += st.drones * st.dmg * 0.4 / 0.5;
  let extra = 0;
  if (st.chain) extra += st.chain * 0.4;
  if (st.killBlast) extra += 0.15;
  if (st.bomb) extra += st.bomb * 1.5;
  if (st.arc || st.dashHit) extra += 0.08;
  if (st.critBlast) extra += 0.1;
  return dps * (1 + extra) * loadDamageBonus(load, st);
}
const BASE_POWER = estimatePower(baseStats(), 0);

// The same question for a boss fight: one target, nothing to chain to. Effects
// that only trigger on a kill do not count; weapon levels, heavy weapons fed by
// the energy bar and hacks do. Boss health follows this, so that a build made
// for crowds does not turn every boss into a sponge.
function estimateBossPower(st, load, weapons) {
  const crit = 1 + st.crit * (st.critMult - 1), lv = weapons.pulse || 1, heavies = ['scatter', 'rail', 'smart'].reduce((n, id) => n + (weapons[id] || 0), 0);
  const spread = (1 + (st.shots - 1) * 0.6) * shotDamageFactor(st.shots), zero = st.zeroDay ? (6 * spread + 6) / 7 : spread;
  let dps = crit * zero * (1 + 0.15 * (lv - 1)) * (st.homing > 0 ? 1.08 : 1) / st.fireInterval;
  if (heavies) dps += st.enRegen * 0.32 * (1 + 0.06 * heavies) * st.heavy * crit;
  dps += st.drones * 0.8;
  if (st.bomb) dps += 4 / (1.2 + st.fireInterval / (st.bomb * st.shots));
  if (st.critBlast) dps += st.critBlast * st.crit / st.fireInterval * 0.5;
  const burn = Math.min(1, st.hackTime * 3.4 * st.ramRegen / 4);
  dps = (dps + 2.5 * burn) * (1 + st.hackVuln * burn);
  return st.dmg * dps * loadDamageBonus(load, st);
}
const BASE_BOSS_POWER = estimateBossPower(baseStats(), 0, { pulse: 1 });
