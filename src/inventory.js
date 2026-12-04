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
  add(id, qty = 1, plus = 0) {
    const def = itemDef(id);
    if (def.currency) { this.gold += qty; this.onChange(); return 0; }
    if (isGear(id)) {
      const i = this.slots.indexOf(null);
      if (i < 0) return qty;
      this.slots[i] = { id, qty: 1, plus };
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

  takeSlot(i) { const s = this.slots[i]; this.slots[i] = null; this.onChange(); return s; }
}
