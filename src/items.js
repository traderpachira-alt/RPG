// Eşya kuralları: efsun (rastgele bonuslar), ruh taşı yuvaları, set bonusları, parçalama, güçlendirme malzemeleri.
import { GEAR, ITEMS } from './config.js';

/** Efsun türleri: değer aralığı eşyanın seviyesine (L) göre büyür */
export const BONUS = {
  atk:    { name: 'Büyü gücü',     fmt: (v) => `+${Math.round(v)}`,           roll: (L) => 1 + L * 0.6 },
  hp:     { name: 'Can',           fmt: (v) => `+${Math.round(v)}`,           roll: (L) => 10 + L * 5 },
  spell:  { name: 'Büyü hasarı',   fmt: (v) => `+%${Math.round(v * 100)}`,    roll: (L) => 0.02 + L * 0.003 },
  minion: { name: 'İskelet gücü',  fmt: (v) => `+%${Math.round(v * 100)}`,    roll: (L) => 0.03 + L * 0.004 },
  crit:   { name: 'Kritik',        fmt: (v) => `+%${Math.round(v * 100)}`,    roll: (L) => 0.01 + L * 0.002 },
  cdr:    { name: 'Bekleme',       fmt: (v) => `-%${Math.round(v * 100)}`,    roll: (L) => 0.01 + L * 0.0015 },
  def:    { name: 'Savunma',       fmt: (v) => `+${Math.round(v)}`,           roll: (L) => 1 + L * 0.3 },
};
export const MAX_BONUS = 3;

export function rollBonus(id, avoid = []) {
  const L = GEAR[id].lvl;
  const keys = Object.keys(BONUS).filter((k) => !avoid.includes(k));
  const k = keys[Math.floor(Math.random() * keys.length)];
  let v = BONUS[k].roll(L) * (0.5 + Math.random() * 0.5);
  v = k === 'hp' || k === 'atk' || k === 'def' ? Math.max(1, Math.round(v)) : Math.round(v * 1000) / 1000;
  return [k, v];
}
export function rollBonuses(id, n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(rollBonus(id, out.map((b) => b[0])));
  return out;
}
/** Yerden düşen eşya: kaç efsunlu? (kaynak ne kadar güçlüyse o kadar çok) */
export function dropExtra(id, power = 0) {
  const r = Math.random();
  const n = Math.min(MAX_BONUS, (r < 0.45 ? 0 : r < 0.8 ? 1 : 2) + power);
  return n ? { bon: rollBonuses(id, n) } : {};
}

/** Ruh taşları: silah ve cübbede 1 yuva (+7'de 2. yuva açılır) */
export const GEMS = {
  gem_ruby:     { bonus: { spell: 0.06 },  text: '+%6 büyü hasarı' },
  gem_emerald:  { bonus: { minion: 0.08 }, text: '+%8 iskelet gücü' },
  gem_sapphire: { bonus: { cdr: 0.05 },    text: '-%5 bekleme' },
  gem_onyx:     { bonus: { hp: 60 },       text: '+60 can' },
};
export const socketCount = (it) => (GEAR[it.id].slot === 'accessory' ? 0 : (it.plus || 0) >= 7 ? 2 : 1);

/** Setler: 2 ve 3 parça bonusları */
export const SETS = {
  ruh:    { name: 'Ruh Avcısı', items: ['staff_soul', 'robe_shadow', 'necklace_soul'], b2: { spell: 0.06 }, b3: { cdr: 0.08 }, t2: '+%6 büyü hasarı', t3: '-%8 bekleme' },
  kan:    { name: 'Kan Ayini', items: ['staff_lich', 'robe_blood', 'ring_silver'], b2: { crit: 0.05 }, b3: { spell: 0.12 }, t2: '+%5 kritik', t3: '+%12 büyü hasarı' },
  ucurum: { name: 'Uçurum', items: ['staff_abyss', 'robe_abyss', 'ring_void'], b2: { hp: 90 }, b3: { minion: 0.2 }, t2: '+90 can', t3: '+%20 iskelet gücü' },
  kral:   { name: 'Ölüler Kralı', items: ['staff_king', 'robe_king', 'amulet_king'], b2: { minion: 0.15 }, b3: { spell: 0.15, hpPct: 0.1 }, t2: '+%15 iskelet gücü', t3: '+%15 büyü hasarı, +%10 can' },
};
export const setOf = (id) => Object.entries(SETS).find(([, s]) => s.items.includes(id));

/** Kuşanılan eşyalardan gelen efsun + taş + set bonusları */
export function gearBonus(equip) {
  const b = {};
  const add = (o) => { for (const [k, v] of Object.entries(o)) b[k] = (b[k] || 0) + v; };
  const ids = [];
  for (const it of Object.values(equip)) {
    if (!it) continue;
    ids.push(it.id);
    for (const [k, v] of it.bon || []) add({ [k]: v });
    for (const gm of it.gems || []) if (GEMS[gm]) add(GEMS[gm].bonus);
  }
  for (const s of Object.values(SETS)) {
    const n = s.items.filter((id) => ids.includes(id)).length;
    if (n >= 2) add(s.b2);
    if (n >= 3) add(s.b3);
  }
  return b;
}

/** Güçlendirme malzemeleri: +4'ten sonra Ruh Taşı, +7'den sonra Lanetli Öz. +7 ve üstünde başarısızlık bir seviye düşürür. */
export function upgradeCost(plus) {
  const c = { coin: 15 * (plus + 1) * (plus + 1), bone: plus + 1, ore: Math.ceil((plus + 1) / 2) };
  if (plus >= 3) c.stone = plus >= 6 ? 2 : 1;
  if (plus >= 6) c.essence = plus - 5;
  return c;
}
export const RISKY_FROM = 6; // +6 → +7 denemesinden itibaren başarısızlık seviye düşürür

/** Parçalama: eşyayı malzemeye çevirir (fazla ya da işe yaramayan eşyalar için) */
export function dismantleYield(it) {
  const g = GEAR[it.id], p = it.plus || 0;
  const y = { bone: 2 + Math.floor(g.lvl / 2) + p, ore: 1 + Math.floor(g.lvl / 3) + Math.floor(p / 2) };
  if (p >= 4) y.stone = 1 + Math.floor((p - 4) / 2);
  if (p >= 7) y.essence = p - 6;
  if ((it.bon || []).length >= 2 || g.lvl >= 10) y.enchant = 1;
  return y;
}

export const itemName = (id) => (ITEMS[id] || GEAR[id]).name;
