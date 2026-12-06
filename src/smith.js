// Ada demircileri: güçlendirme (+9), efsun, ruh taşı yuvaları, alım-satım ve parçalama.
import { NPCS, GEAR, SHOP, SLOT_NAMES, UPGRADE, ITEMS, gearTier } from './config.js';
import { isGear, itemDef, rarity, RARITY, gearStats, INV_SLOTS } from './inventory.js';
import { spawnNpcModel, updateNpc } from './quests.js';
import { makeLabel } from './base.js';
import { icon } from './ui.js';
import { BONUS, MAX_BONUS, GEMS, socketCount, setOf, SETS, dismantleYield } from './items.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TIER_NAMES = ['', 'Büyülü görünüm', 'Nadir görünüm', 'Efsanevi görünüm'];
const nextMilestone = (plus) => [4, 7, 9].find((m) => m > plus);

/** Eşya efsun satırları (kart ve listelerde) */
export function bonusLines(it) {
  return (it.bon || []).map(([k, v]) => `<span class="bon">✦ ${BONUS[k].name} ${BONUS[k].fmt(v)}</span>`).join('');
}
export function gemLines(it) {
  const n = socketCount(it);
  if (!n) return '';
  const out = [];
  for (let i = 0; i < n; i++) {
    const gm = it.gems?.[i];
    out.push(gm ? `<span class="gem">◆ ${ITEMS[gm].name}: ${GEMS[gm].text}</span>` : '<span class="gem empty">◇ Boş taş yuvası</span>');
  }
  return out.join('');
}
export function setLines(it, equip) {
  const s = setOf(it.id);
  if (!s) return '';
  const [, set] = s, ids = Object.values(equip).filter(Boolean).map((e) => e.id);
  const n = set.items.filter((id) => ids.includes(id)).length;
  return `<span class="set">${set.name} seti (${n}/3)</span><span class="set ${n >= 2 ? 'on' : ''}">2 parça: ${set.t2}</span><span class="set ${n >= 3 ? 'on' : ''}">3 parça: ${set.t3}</span>`;
}

export class Smith {
  constructor(game) {
    this.game = game;
    this.npc = null;
    this.open = false;
    this.tab = 'up';
    this.sel = null; // {where:'eq', slot}|{where:'inv', i}
    this.bless = true;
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
    const res = (id) => `<span title="${ITEMS[id].name}"><img src="${g.icons[id]}"><b>${inv.count(id)}</b></span>`;
    const show = this.tab === 'up' ? ['coin', 'bone', 'ore', 'stone', 'essence', 'bless'] : this.tab === 'ench' ? ['enchant'] : this.tab === 'gem' ? ['gem_ruby', 'gem_emerald', 'gem_sapphire', 'gem_onyx'] : ['coin'];
    $('smithRes').innerHTML = show.map(res).join('');
    if (this.tab === 'up') this.#renderUpgrade();
    else if (this.tab === 'ench') this.#renderEnchant();
    else if (this.tab === 'gem') this.#renderGem();
    else if (this.tab === 'buy') this.#renderBuy();
    else this.#renderSell();
  }

  #slot(it, extra = '') {
    const ui = this.game.ui;
    if (!it) return `<div class="slot ${extra}"></div>`;
    return `<div class="slot gear r${rarity(it.plus)} ${extra}"><img src="${ui.iconOf(it)}">${it.plus ? `<span class="plus">+${it.plus}</span>` : ''}${it.bon?.length ? `<span class="bonDot">${'✦'.repeat(it.bon.length)}</span>` : ''}</div>`;
  }

  #gearList(withEquip, filter = () => true) {
    const g = this.game, p = g.player, out = [];
    if (withEquip) for (const slot of Object.keys(SLOT_NAMES)) if (p.equip[slot] && filter(p.equip[slot])) out.push({ ref: { where: 'eq', slot }, it: p.equip[slot], eq: true });
    g.inventory.slots.forEach((it, i) => { if (it && isGear(it.id) && filter(it)) out.push({ ref: { where: 'inv', i }, it }); });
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

  #head(it) {
    const g = this.game, rr = rarity(it.plus);
    return `<div class="smHead">${this.#slot(it)}<div><h4 class="r${rr}">${esc(g.gearName(it))}</h4><div class="type">${RARITY[rr].name} ${SLOT_NAMES[GEAR[it.id].slot]} · Sv.${GEAR[it.id].lvl}</div></div></div>`;
  }

  #selected(list) {
    if (!this.sel && list.length) this.sel = list[0].ref;
    return this.sel ? this.game.gearRef(this.sel) : null;
  }

  #flash(ok) {
    const c = $('smCard');
    if (c) { c.classList.remove('ok', 'fail'); void c.offsetWidth; c.classList.add(ok ? 'ok' : 'fail'); }
  }

  /* ---------- Güçlendir ---------- */
  #renderUpgrade() {
    const g = this.game, list = this.#gearList(true);
    const it = this.#selected(list);
    let card = '<div class="smCard smHint">Güçlendirmek istediğin eşyayı seç.</div>';
    if (it) {
      const plus = it.plus || 0, up = g.upgradeInfo(it), inv = g.inventory;
      const cur = this.#statLines(it), nxt = up ? this.#statLines({ ...it, plus: plus + 1 }) : null;
      const rows = cur.map(([k, v], i) => `<span>${k}</span><b>${v}</b>${nxt ? `<em>→ ${nxt[i][1]}</em>` : '<em></em>'}`).join('');
      const ms = nextMilestone(plus);
      let foot;
      if (up) {
        const c = up.cost;
        const cost = Object.entries(c).map(([id, n]) => `<span class="${inv.count(id) >= n ? '' : 'no'}" title="${ITEMS[id].name}"><img src="${g.icons[id]}">${n}</span>`).join('');
        const can = g.canPay(c), bl = inv.count('bless');
        const risk = up.risky
          ? `<label class="smRisk"><input type="checkbox" id="smBless" ${this.bless && bl ? 'checked' : ''} ${bl ? '' : 'disabled'}> <img src="${g.icons.bless}"> Kutsama kullan (${bl}) — ${this.bless && bl ? 'başarısızlıkta seviye korunur' : '<b class="no">başarısızlıkta seviye 1 düşer!</b>'}</label>`
          : '<div class="smNote">Başarısız olursa malzemeler gider, eşya korunur.</div>';
        foot = `<div class="smCost">${cost}<span class="ch">Şans %${Math.round(up.chance * 100)}</span></div>
          ${ms ? `<div class="smMile">+${ms}: <b class="r${gearTier(ms)}">${TIER_NAMES[gearTier(ms)]}</b></div>` : ''}
          <button class="btn" id="smUp" ${can ? '' : 'disabled'}>${icon('i-hammer')} Güçlendir +${plus + 1}</button>${risk}`;
      } else foot = '<div class="smMile">En üst seviye: <b class="r3">+9 Efsanevi</b></div>';
      card = `<div class="smCard" id="smCard">${this.#head(it)}<div class="smStats">${rows}</div>${foot}</div>`;
    }
    $('smithBody').innerHTML = `<div class="smCol">${this.#pickList(list, 'Güçlendirilecek eşyan yok.')}</div>${card}`;
    this.#bindPicks(list);
    $('smBless')?.addEventListener('change', (e) => { this.bless = e.target.checked; this.render(); });
    $('smUp')?.addEventListener('click', () => {
      const ok = g.upgrade(this.sel, this.bless);
      this.render(); this.#flash(ok);
    });
  }

  /* ---------- Efsun ---------- */
  #renderEnchant() {
    const g = this.game, list = this.#gearList(true);
    const it = this.#selected(list);
    let card = '<div class="smCard smHint">Efsunlanacak eşyayı seç.</div>';
    if (it) {
      const n = (it.bon || []).length, sc = g.inventory.count('enchant');
      card = `<div class="smCard" id="smCard">${this.#head(it)}
        <div class="smBon">${n ? bonusLines(it) : '<span class="bon none">Efsun yok</span>'}</div>
        <div class="smNote">Her işlem 1 <b>Efsun Parşömeni</b> harcar (elinde ${sc}). Efsunlar eşyanın seviyesine göre güçlenir; en fazla ${MAX_BONUS} efsun.</div>
        <div class="smBtns"><button class="btn" id="smAdd" ${sc && n < MAX_BONUS ? '' : 'disabled'}>✦ Efsun ekle</button>
        <button class="btn sec" id="smReroll" ${sc && n ? '' : 'disabled'}>↻ Efsunları değiştir</button></div></div>`;
    }
    $('smithBody').innerHTML = `<div class="smCol">${this.#pickList(list, 'Eşyan yok.')}</div>${card}`;
    this.#bindPicks(list);
    $('smAdd')?.addEventListener('click', () => { const ok = g.enchant(this.sel, 'add'); this.render(); this.#flash(ok); });
    $('smReroll')?.addEventListener('click', () => { const ok = g.enchant(this.sel, 'reroll'); this.render(); this.#flash(ok); });
  }

  /* ---------- Ruh taşı yuvaları ---------- */
  #renderGem() {
    const g = this.game, list = this.#gearList(true, (it) => socketCount(it) > 0);
    const it = this.#selected(list);
    let card = '<div class="smCard smHint">Silah ya da cübbe seç. +7 olan eşyada ikinci yuva açılır.</div>';
    if (it) {
      const n = socketCount(it), inv = g.inventory;
      const slots = [];
      for (let k = 0; k < n; k++) {
        const cur = it.gems?.[k];
        const gems = Object.keys(GEMS).map((gm) => `<button class="gemBtn" data-k="${k}" data-g="${gm}" ${inv.count(gm) ? '' : 'disabled'} title="${ITEMS[gm].name}: ${GEMS[gm].text}"><img src="${g.icons[gm]}"><b>${inv.count(gm)}</b></button>`).join('');
        slots.push(`<div class="gemSlot"><span>${cur ? `◆ ${ITEMS[cur].name} · ${GEMS[cur].text}` : `◇ ${k + 1}. yuva boş`}</span><div class="gemRow">${gems}</div></div>`);
      }
      card = `<div class="smCard" id="smCard">${this.#head(it)}${slots.join('')}<div class="smNote">Dolu yuvaya taş takarsan eski taş kırılır.</div></div>`;
    }
    $('smithBody').innerHTML = `<div class="smCol">${this.#pickList(list, 'Yuvalı eşyan yok.')}</div>${card}`;
    this.#bindPicks(list);
    $('smithBody').querySelectorAll('.gemBtn').forEach((b) => b.addEventListener('click', () => {
      const ok = g.socket(this.sel, +b.dataset.k, b.dataset.g);
      if (ok) g.ui.log(`${ITEMS[b.dataset.g].name} yuvaya takıldı`, 'good');
      this.render(); this.#flash(ok);
    }));
  }

  /* ---------- Satın al ---------- */
  #renderBuy() {
    const g = this.game, lvl = g.player.level, inv = g.inventory;
    const rows = this.stock().map((id) => {
      const d = GEAR[id], price = this.buyPrice(id), lock = d.lvl > lvl;
      const st = this.#statLines({ id, plus: 0 }).map(([k, v]) => `${k} ${v}`).join(' · ');
      const dis = lock || inv.gold < price || !inv.hasSpace();
      const set = setOf(id);
      return `<div class="smRow ${lock ? 'locked' : ''}">${this.#slot({ id, plus: 0 })}<div class="smInfo"><b>${esc(d.name)}</b><span>${SLOT_NAMES[d.slot]} · Sv.${d.lvl} · ${st}${set ? ` · <i class="setTag">${set[1].name} seti</i>` : ''}</span></div>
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

  /* ---------- Sat / Parçala ---------- */
  #renderSell() {
    const g = this.game, list = this.#gearList(false);
    const it = this.sel ? g.gearRef(this.sel) : null;
    let card = '<div class="smCard smHint">Satmak ya da parçalamak istediğin eşyayı seç. Kuşanılı eşyalar satılmaz.<br><br><b>Parçala:</b> fazla ya da işine yaramayan eşyaları kemik, maden, Ruh Taşı, Lanetli Öz ve Efsun Parşömenine çevirir.</div>';
    if (it) {
      const y = dismantleYield(it);
      const yl = Object.entries(y).map(([id, n]) => `<span><img src="${g.icons[id]}">${n}</span>`).join('');
      card = `<div class="smCard">${this.#head(it)}
        <div class="smStats">${this.#statLines(it).map(([k, v]) => `<span>${k}</span><b>${v}</b><em></em>`).join('')}</div><div class="smBon">${bonusLines(it)}</div>
        <div class="smBtns"><button class="btn" id="smSell"><img src="${g.icons.coin}"> ${g.sellPrice(it)} Altına sat</button>
        <button class="btn sec" id="smDis">⚒ Parçala</button></div><div class="smCost yield">${yl}</div></div>`;
    }
    $('smithBody').innerHTML = `<div class="smCol">${this.#pickList(list, 'Satılacak eşyan yok.')}</div>${card}`;
    this.#bindPicks(list);
    $('smSell')?.addEventListener('click', () => { g.sell(this.sel.i); this.sel = null; this.render(); });
    $('smDis')?.addEventListener('click', () => { g.dismantle(this.sel.i); this.sel = null; this.render(); });
  }
}

export { INV_SLOTS, SETS };
