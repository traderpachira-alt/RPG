import { ITEMS, GEAR } from './config.js';

export const INV_SLOTS = 24;

/** Eşya tanımı: yığınlanabilir eşya ya da ekipman */
export function itemDef(id) { return ITEMS[id] || GEAR[id]; }
export const isGear = (id) => !!GEAR[id];

/** Slot tabanlı envanter. Yığınlanabilir eşyalar birikir, ekipman tek tek durur ({id, qty:1, plus}). Altın ayrı tutulur. */
export class Inventory {
  constructor() {
    this.slots = new Array(INV_SLOTS).fill(null);
    this.gold = 0;
    this.onChange = () => {};
  }

  /** @returns eklenemeyen miktar */
  add(id, qty = 1, plus = 0, extra = null) {
    const def = itemDef(id);
    if (def.currency) { this.gold += qty; this.onChange(); return 0; }
    if (isGear(id)) {
      const i = this.slots.indexOf(null);
      if (i < 0) return qty;
      this.slots[i] = { id, qty: 1, plus, ...(extra || {}) };
      this.onChange();
      return 0;
    }
    for (const s of this.slots) {
      if (qty <= 0) break;
      if (s && s.id === id && s.qty < def.stack) {
        const n = Math.min(qty, def.stack - s.qty); s.qty += n; qty -= n;
      }
    }
    for (let i = 0; i < this.slots.length && qty > 0; i++) {
      if (!this.slots[i]) {
        const n = Math.min(qty, def.stack); this.slots[i] = { id, qty: n }; qty -= n;
      }
    }
    this.onChange();
    return qty;
  }

  hasSpace() { return this.slots.includes(null); }

  count(id) {
    if (ITEMS[id]?.currency) return this.gold;
    return this.slots.reduce((a, s) => a + (s && s.id === id ? s.qty : 0), 0);
  }

  remove(id, qty = 1) {
    if (ITEMS[id]?.currency) {
      if (this.gold < qty) return false;
      this.gold -= qty; this.onChange(); return true;
    }
    if (this.count(id) < qty) return false;
    for (let i = this.slots.length - 1; i >= 0 && qty > 0; i--) {
      const s = this.slots[i];
      if (s && s.id === id) {
        const n = Math.min(qty, s.qty); s.qty -= n; qty -= n;
        if (s.qty <= 0) this.slots[i] = null;
      }
    }
    this.onChange();
    return true;
  }

  /** Sürükle-bırak: iki slotu yer değiştirir; aynı yığınlanabilir eşyayı birleştirir */
  moveSlot(a, b) {
    if (a === b) return;
    const A = this.slots[a], B = this.slots[b];
    if (!A) return;
    const def = itemDef(A.id);
    if (B && B.id === A.id && !isGear(A.id) && B.qty < def.stack) {
      const n = Math.min(A.qty, def.stack - B.qty); B.qty += n; A.qty -= n;
      if (A.qty <= 0) this.slots[a] = null;
    } else { this.slots[a] = B; this.slots[b] = A; }
    this.onChange();
  }

  takeSlot(i) { const s = this.slots[i]; this.slots[i] = null; this.onChange(); return s; }
}

/* ---- Nadirlik (güçlendirme seviyesine göre) ---- */
export const RARITY = [
  { name: 'Sıradan', color: 0xddd4c2 },
  { name: 'Büyülü', color: 0x7aa6ff },
  { name: 'Nadir', color: 0xf4d04a },
  { name: 'Efsanevi', color: 0xff8f33 },
];
/** 0: +0 · 1: +1..3 · 2: +4..6 · 3: +7..9 */
// nadirlik = görünüm kademesi: +0-3 Sıradan, +4-6 Büyülü, +7-8 Nadir, +9 Efsanevi
export function rarity(plus = 0) { return plus >= 9 ? 3 : plus >= 7 ? 2 : plus >= 4 ? 1 : 0; }

/** Ekipmanın toplam statları (karşılaştırma için) */
export function gearStats(it, UPGRADE) {
  if (!it) return { atk: 0, hp: 0, def: 0, crit: 0, cdr: 0, summon: 0 };
  const g = GEAR[it.id], p = it.plus || 0;
  return {
    atk: g.slot === 'weapon' ? (g.atk || 0) + p * UPGRADE.atk : 0,
    hp: (g.hp || 0) + (g.slot !== 'weapon' ? p * UPGRADE.hp : 0),
    def: (g.def || 0) + (g.slot === 'armor' ? p * UPGRADE.def : 0),
    crit: g.crit || 0, cdr: g.cdr || 0, summon: g.summon || 0,
  };
}
export const gearScore = (s) => s.atk * 3 + s.hp * 0.5 + s.def * 6 + s.crit * 200 + s.cdr * 150 + s.summon * 25;
