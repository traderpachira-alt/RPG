// Ada demircileri: eşya güçlendirme (+9'a kadar), oyuncunun seviyesine göre eşya alım-satımı.
import { NPCS, GEAR, SHOP, SLOT_NAMES, UPGRADE, gearTier } from './config.js';
import { isGear, itemDef, rarity, RARITY, gearStats, INV_SLOTS } from './inventory.js';
import { spawnNpcModel, updateNpc } from './quests.js';
import { makeLabel } from './base.js';
import { icon } from './ui.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TIER_NAMES = ['', 'Büyülü görünüm', 'Nadir görünüm', 'Efsanevi görünüm'];
const nextMilestone = (plus) => [4, 7, 9].find((m) => m > plus);

export class Smith {
  constructor(game) {
    this.game = game;
    this.npc = null;
    this.open = false;
    this.tab = 'up';
    this.sel = null; // güçlendir: {where:'eq', slot}|{where:'inv', i} · sat: {where:'inv', i} · al: id
    $('smithClose').addEventListener('click', () => this.close());
    for (const b of document.querySelectorAll('#smithTabs button')) b.addEventListener('click', () => { this.tab = b.dataset.t; this.sel = null; this.render(); });
  }

  spawn(world, mapId) {
    const def = NPCS[mapId].smith;
    this.mapId = mapId;
    this.npc = spawnNpcModel(world, def);
    const label = makeLabel(`⚒ ${def.name}`, '#ffd9a0', 0.8);
    label.position.y = 2.25;
    this.npc.root.add(label);
    const [ax, az, ar] = def.anvil;
    world.prop('anvil', ax, az, ar);
    world.fire(ax + Math.cos(ar) * 1.2, 0.35, az - Math.sin(ar) * 1.2, { size: 0.55, light: true, color: 0xff7a2a });
  }

  update(dt, player) { if (this.npc) updateNpc(this.npc, dt, player); }
  near(pos) { return this.npc && Math.hypot(pos.x - this.npc.root.position.x, pos.z - this.npc.root.position.z) < 3.2; }
  get def() { return NPCS[this.mapId].smith; }

  show() {
    this.open = true; this.sel = null;
    $('smithPanel').classList.remove('hidden');
    $('smithName').textContent = this.def.name;
    this.render();
  }
  close() { this.open = false; $('smithPanel').classList.add('hidden'); }

  /** Satılan eşyalar: adanın stoku, oyuncunun seviyesinin en fazla 1 üstü */
  stock() {
    const lvl = this.game.player.level;
    return SHOP[this.mapId].filter((id) => GEAR[id].lvl <= lvl + 1);
  }
  buyPrice(id) { return GEAR[id].price * SHOP.buyMul; }

  render() {
    if (!this.open) return;
    const g = this.game;
    for (const b of document.querySelectorAll('#smithTabs button')) b.classList.toggle('on', b.dataset.t === this.tab);
    const inv = g.inventory;
    $('smithRes').innerHTML = `<span><img src="${g.icons.coin}"><b>${inv.gold}</b></span><span><img src="${g.icons.bone}"><b>${inv.count('bone')}</b></span><span><img src="${g.icons.ore}"><b>${inv.count('ore')}</b></span>`;
    if (this.tab === 'up') this.#renderUpgrade();
    else if (this.tab === 'buy') this.#renderBuy();
    else this.#renderSell();
  }

  #slot(it, extra = '') {
    const ui = this.game.ui;
    if (!it) return `<div class="slot ${extra}"></div>`;
    return `<div class="slot gear r${rarity(it.plus)} ${extra}"><img src="${ui.iconOf(it)}">${it.plus ? `<span class="plus">+${it.plus}</span>` : ''}</div>`;
  }

  /** Eşya listesi (kuşanılanlar + çantadakiler) */
  #gearList(withEquip) {
    const g = this.game, p = g.player, out = [];
    if (withEquip) for (const slot of Object.keys(SLOT_NAMES)) if (p.equip[slot]) out.push({ ref: { where: 'eq', slot }, it: p.equip[slot], eq: true });
    g.inventory.slots.forEach((it, i) => { if (it && isGear(it.id)) out.push({ ref: { where: 'inv', i }, it }); });
    return out;
  }

  #pickList(list, emptyMsg) {
    const same = (a, b) => a && b && a.where === b.where && a.slot === b.slot && a.i === b.i;
    if (!list.length) return `<div class="smEmpty">${emptyMsg}</div>`;
    return `<div class="smGrid">${list.map((e, k) => `<div class="smPick" data-k="${k}">${this.#slot(e.it, same(e.ref, this.sel) ? 'sel' : '')}${e.eq ? '<i class="eqTag">Kuşanılı</i>' : ''}</div>`).join('')}</div>`;
  }

  #bindPicks(list) {
    $('smithBody').querySelectorAll('.smPick').forEach((el) => el.addEventListener('click', () => { this.sel = list[+el.dataset.k].ref; this.render(); }));
  }

  #statLines(it) {
    const s = gearStats(it, UPGRADE), d = GEAR[it.id], L = [];
    if (d.slot === 'weapon') L.push(['Hasar', `+${s.atk}`]);
    if (s.hp) L.push(['Can', `+${s.hp}`]);
    if (s.def) L.push(['Savunma', `+${Math.floor(s.def)}`]);
    if (s.crit) L.push(['Kritik', `+%${Math.round(s.crit * 100)}`]);
    if (s.cdr) L.push(['Bekleme', `-%${Math.round(s.cdr * 100)}`]);
    if (s.summon) L.push(['İskelet sınırı', `+${s.summon}`]);
    return L;
  }

  #renderUpgrade() {
    const g = this.game, list = this.#gearList(true);
    if (!this.sel && list.length) this.sel = list[0].ref;
    const it = this.sel ? g.gearRef(this.sel) : null;
    let card = '<div class="smCard smHint">Güçlendirmek istediğin eşyayı seç.</div>';
    if (it) {
      const plus = it.plus || 0, rr = rarity(plus), up = g.upgradeInfo(it), inv = g.inventory;
      const cur = this.#statLines(it), nxt = up ? this.#statLines({ ...it, plus: plus + 1 }) : null;
      const rows = cur.map(([k, v], i) => `<span>${k}</span><b>${v}</b>${nxt ? `<em>→ ${nxt[i][1]}</em>` : '<em></em>'}`).join('');
      const ms = nextMilestone(plus);
      let foot;
      if (up) {
        const c = up.cost, ok = (have, need) => (have >= need ? '' : 'no');
        const can = inv.gold >= c.coin && inv.count('bone') >= c.bone && inv.count('ore') >= c.ore;
        foot = `<div class="smCost"><span class="${ok(inv.gold, c.coin)}"><img src="${g.icons.coin}">${c.coin}</span><span class="${ok(inv.count('bone'), c.bone)}"><img src="${g.icons.bone}">${c.bone}</span><span class="${ok(inv.count('ore'), c.ore)}"><img src="${g.icons.ore}">${c.ore}</span><span class="ch">Şans %${Math.round(up.chance * 100)}</span></div>
          ${ms ? `<div class="smMile">+${ms}: <b class="r${gearTier(ms)}">${TIER_NAMES[gearTier(ms)]}</b></div>` : ''}
          <button class="btn" id="smUp" ${can ? '' : 'disabled'}>${icon('i-hammer')} Güçlendir +${plus + 1}</button>
          <div class="smNote">Başarısız olursa malzemeler gider, eşya korunur.</div>`;
      } else foot = '<div class="smMile">En üst seviye: <b class="r3">+9 Efsanevi</b></div>';
      card = `<div class="smCard" id="smCard"><div class="smHead">${this.#slot(it)}<div><h4 class="r${rr}">${esc(g.gearName(it))}</h4><div class="type">${RARITY[rr].name} ${SLOT_NAMES[GEAR[it.id].slot]}</div></div></div>
        <div class="smStats">${rows}</div>${foot}</div>`;
    }
    $('smithBody').innerHTML = `<div class="smCol">${this.#pickList(list, 'Güçlendirilecek eşyan yok.')}</div>${card}`;
    this.#bindPicks(list);
    $('smUp')?.addEventListener('click', () => {
      const before = it.plus || 0;
      g.upgrade(this.sel);
      const ok = (it.plus || 0) > before;
      this.render();
      const c = $('smCard');
      if (c) { c.classList.remove('ok', 'fail'); void c.offsetWidth; c.classList.add(ok ? 'ok' : 'fail'); }
    });
  }

  #renderBuy() {
    const g = this.game, lvl = g.player.level, inv = g.inventory;
    const rows = this.stock().map((id) => {
      const d = GEAR[id], price = this.buyPrice(id), lock = d.lvl > lvl;
      const st = this.#statLines({ id, plus: 0 }).map(([k, v]) => `${k} ${v}`).join(' · ');
      const dis = lock || inv.gold < price || !inv.hasSpace();
      return `<div class="smRow ${lock ? 'locked' : ''}">${this.#slot({ id, plus: 0 })}<div class="smInfo"><b>${esc(d.name)}</b><span>${SLOT_NAMES[d.slot]} · Sv.${d.lvl} · ${st}</span></div>
        <button class="btn buy" data-id="${id}" ${dis ? 'disabled' : ''}>${lock ? `Sv.${d.lvl}` : `<img src="${g.icons.coin}">${price}`}</button></div>`;
    });
    rows.push(`<div class="smRow"><div class="slot"><img src="${g.icons.potion}"></div><div class="smInfo"><b>Can İksiri</b><span>Anında ${40} can · Elinde ${inv.count('potion')}</span></div>
      <button class="btn buy" data-id="potion" ${inv.gold < SHOP.potion ? 'disabled' : ''}><img src="${g.icons.coin}">${SHOP.potion}</button></div>`);
    $('smithBody').innerHTML = `<div class="smList">${rows.join('')}</div>`;
    $('smithBody').querySelectorAll('button.buy').forEach((b) => b.addEventListener('click', () => this.buy(b.dataset.id)));
  }

  buy(id) {
    const g = this.game, inv = g.inventory;
    const price = id === 'potion' ? SHOP.potion : this.buyPrice(id);
    if (inv.gold < price) { g.ui.log('Altının yetmiyor.', 'bad'); return; }
    if (id !== 'potion' && GEAR[id].lvl > g.player.level) return;
    if (!inv.hasSpace() && !(id === 'potion' && inv.count('potion'))) { g.ui.log('Envanter dolu!', 'bad'); return; }
    inv.remove('coin', price);
    inv.add(id, 1, 0);
    g.ui.log(`${itemDef(id).name} satın alındı`, 'loot');
    g.save();
    this.render();
  }

  #renderSell() {
    const g = this.game, list = this.#gearList(false);
    const it = this.sel ? g.gearRef(this.sel) : null;
    let card = '<div class="smCard smHint">Satmak istediğin eşyayı seç. Kuşanılı eşyalar satılmaz.</div>';
    if (it) {
      const rr = rarity(it.plus);
      card = `<div class="smCard"><div class="smHead">${this.#slot(it)}<div><h4 class="r${rr}">${esc(g.gearName(it))}</h4><div class="type">${RARITY[rr].name} ${SLOT_NAMES[GEAR[it.id].slot]} · Sv.${GEAR[it.id].lvl}</div></div></div>
        <div class="smStats">${this.#statLines(it).map(([k, v]) => `<span>${k}</span><b>${v}</b><em></em>`).join('')}</div>
        <button class="btn" id="smSell"><img src="${g.icons.coin}"> ${g.sellPrice(it)} Altına sat</button></div>`;
    }
    $('smithBody').innerHTML = `<div class="smCol">${this.#pickList(list, 'Satılacak eşyan yok.')}</div>${card}`;
    this.#bindPicks(list);
    $('smSell')?.addEventListener('click', () => { g.sell(this.sel.i); this.sel = null; this.render(); });
  }
}

export { INV_SLOTS };
