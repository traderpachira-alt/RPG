// Kamp yapıları: ışınlanma taşı (adalar arası yolculuk) ve günlük görev tahtası.
import { MAPS, NPCS, MONSTERS, ITEMS, mapReq } from './config.js';
import { makeLabel } from './base.js';

const $ = (id) => document.getElementById(id);

/** Tarih anahtarı (yerel gün) ve ondan türetilen tohumlu rastgele sayı */
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
function rng(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

export const DAILY_KINDS = {
  kill: (t) => `${MONSTERS[t.type].name} avla`,
  any: () => 'Herhangi bir yaratık avla',
  summon: () => 'İskelet dirilt',
  bone: () => 'Kemik topla',
  upgrade: () => 'Demircide eşya güçlendir',
  stone: () => 'Lanetli Dikilitaş kır',
};

export class Camp {
  constructor(game) {
    this.game = game;
    this.open = null; // 'travel' | 'daily'
    this.daily = null;
    $('campClose').addEventListener('click', () => this.close());
  }

  spawn(world, mapId) {
    const def = NPCS[mapId];
    this.mapId = mapId;
    this.way = def.way ? world.waystone(def.way.x, def.way.z) : null;
    if (this.way) {
      const l = makeLabel('✦ Işınlanma Taşı', '#d9c3ff', 0.8);
      l.position.set(def.way.x, 4.1, def.way.z);
      world.add(l);
    }
    this.board = null;
    if (def.board) {
      world.prop('sign', def.board.x, def.board.z, def.board.rot);
      const l = makeLabel('☰ Günlük Görevler', '#ffe39a', 0.8);
      l.position.set(def.board.x, 2.7, def.board.z);
      world.add(l);
      this.board = def.board;
    }
  }

  nearWay(p) { return this.way && Math.hypot(p.x - this.way.x, p.z - this.way.z) < 3.4; }
  nearBoard(p) { return this.board && Math.hypot(p.x - this.board.x, p.z - this.board.z) < 3; }

  show(kind) {
    this.open = kind;
    $('campPanel').classList.remove('hidden');
    this.render();
  }
  close() { this.open = null; $('campPanel').classList.add('hidden'); }

  render() {
    if (!this.open) return;
    if (this.open === 'travel') this.#renderTravel();
    else if (this.open === 'mount') this.game.mount.render($('campBody'), $('campTitle'));
    else this.#renderDaily();
  }

  /* ---------- Işınlanma ---------- */
  #renderTravel() {
    const g = this.game, lvl = g.player.level;
    $('campTitle').textContent = 'Işınlanma Taşı';
    const rows = Object.values(MAPS).map((m) => {
      const req = mapReq(m.id), here = m.id === g.mapId, lock = lvl < req;
      const lv = m.zones.filter((z) => !z.boss).map((z) => MONSTERS[z.type].level);
      const sub = m.dungeon ? `Zindan · 5 kat · bugün kalan giriş ${g.kuleRuns}` : m.base ? 'Üs · güvenli bölge' : `Yaratıklar Sv.${Math.min(...lv)}–${Math.max(...lv)}`;
      return `<div class="cpRow ${lock ? 'locked' : ''} ${here ? 'here' : ''}"><i class="cpDot" style="background:#${(Object.values(MAPS).flatMap((o) => o.portals).find((pt) => pt.to === m.id)?.color ?? 0x9d7bff).toString(16).padStart(6, '0')}"></i>
        <div class="cpInfo"><b>${m.name}</b><span>${sub}</span></div>
        <button class="btn" data-to="${m.id}" ${here || lock || (m.dungeon && g.kuleRuns <= 0) ? 'disabled' : ''}>${here ? 'Buradasın' : lock ? `Sv.${req}` : m.dungeon ? 'Gir' : 'Işınlan'}</button></div>`;
    });
    $('campBody').innerHTML = `<p class="cpNote">Bütün kamplardaki taşlar birbirine bağlıdır. Seviyen yettiği her adanın kampına geçebilirsin.</p><div class="cpList">${rows.join('')}</div>`;
    $('campBody').querySelectorAll('button[data-to]').forEach((b) => b.addEventListener('click', () => { this.close(); g.teleport(b.dataset.to); }));
  }

  /* ---------- Günlük görevler ---------- */
  /** Günün görevlerini (gerekirse) üretir */
  ensureDaily() {
    const key = dayKey();
    if (this.daily?.day === key) return this.daily;
    const g = this.game, lvl = g.player.level, R = rng(key + ':' + Math.min(lvl, 20));
    const reach = Object.values(MAPS).filter((m) => mapReq(m.id) <= lvl);
    const types = [...new Set(reach.flatMap((m) => m.zones.map((z) => z.type)))].filter((t) => MONSTERS[t].level <= lvl + 2 && !MONSTERS[t].boss);
    const pool = ['kill', 'kill', 'any', 'summon', 'bone'];
    if (lvl >= 2) pool.push('upgrade');
    if (lvl >= 2) pool.push('stone');
    const tasks = [];
    const used = new Set();
    while (tasks.length < 3) {
      const kind = pool[Math.floor(R() * pool.length)];
      if (kind !== 'kill' && used.has(kind)) continue;
      const t = { kind, prog: 0, done: false };
      if (kind === 'kill') {
        t.type = types[Math.floor(R() * types.length)];
        if (tasks.some((o) => o.type === t.type)) continue;
        t.n = 8 + Math.floor(R() * 3) * 4;
      } else t.n = { any: 30, summon: 10, bone: 15, upgrade: 1, stone: 1 }[kind];
      used.add(kind);
      tasks.push(t);
    }
    const coin = 25 + lvl * 14, xp = Math.round(g.player.xpNext * 0.22);
    this.daily = { day: key, tasks: tasks.map((t) => ({ ...t, reward: { coin, xp } })), bonus: false };
    return this.daily;
  }

  /** İlerleme olayı: kill(type) · summon · bone(qty) · upgrade · stone */
  on(kind, arg) {
    const d = this.ensureDaily();
    for (const t of d.tasks) {
      if (t.done || t.prog >= t.n) continue;
      let add = 0;
      if (kind === 'kill') add = t.kind === 'any' || (t.kind === 'kill' && t.type === arg) ? 1 : 0;
      else if (kind === t.kind) add = kind === 'bone' ? arg || 1 : 1;
      if (!add) continue;
      t.prog = Math.min(t.n, t.prog + add);
      if (t.prog >= t.n) {
        this.game.ui.banner('Günlük Görev Tamam', `${this.taskName(t)} — ödül kamptaki tahtada`, '', 'daily');
        navigator.vibrate?.(30);
      }
    }
    if (this.open === 'daily') this.render();
  }

  taskName(t) { return DAILY_KINDS[t.kind](t); }
  get readyCount() { const d = this.ensureDaily(); return d.tasks.filter((t) => !t.done && t.prog >= t.n).length + (this.bonusReady ? 1 : 0); }
  get bonusReady() { const d = this.daily; return d && !d.bonus && d.tasks.every((t) => t.done); }

  #claim(i) {
    const g = this.game, d = this.ensureDaily(), t = d.tasks[i];
    if (!t || t.done || t.prog < t.n) return;
    t.done = true;
    g.inventory.add('coin', t.reward.coin);
    g.player.gainXp(t.reward.xp, g);
    g.ui.log(`Günlük ödül: ${t.reward.coin} Altın · ${t.reward.xp} TP`, 'loot');
    g.save(); this.render();
  }

  #claimBonus() {
    const g = this.game, d = this.ensureDaily();
    if (!this.bonusReady) return;
    d.bonus = true;
    const rew = this.bonusReward();
    for (const [id, n] of Object.entries(rew)) g.inventory.add(id, n);
    g.ui.banner('Günlük Sandık', Object.entries(rew).map(([id, n]) => `${n} ${ITEMS[id].name}`).join(' · '), 'soul');
    g.save(); this.render();
  }
  bonusReward() {
    const r = { stone: 2, potion: 3, ore: 4 };
    if (ITEMS.bless) r.bless = 1;
    return r;
  }

  #renderDaily() {
    const g = this.game, d = this.ensureDaily();
    $('campTitle').textContent = 'Günlük Görevler';
    const rows = d.tasks.map((t, i) => {
      const ready = !t.done && t.prog >= t.n;
      return `<div class="cpRow ${t.done ? 'done' : ''}"><div class="cpInfo"><b>${this.taskName(t)}</b>
        <div class="cpBar"><i style="width:${(t.prog / t.n) * 100}%"></i><em>${t.prog}/${t.n}</em></div>
        <span>Ödül: ${t.reward.coin} Altın · ${t.reward.xp} TP</span></div>
        <button class="btn" data-i="${i}" ${ready ? '' : 'disabled'}>${t.done ? 'Alındı' : ready ? 'Ödülü al' : 'Devam'}</button></div>`;
    });
    const rew = Object.entries(this.bonusReward()).map(([id, n]) => `${n} ${ITEMS[id].name}`).join(' · ');
    rows.push(`<div class="cpRow bonus ${d.bonus ? 'done' : ''}"><div class="cpInfo"><b>✦ Günlük Sandık</b><span>Üç görevi de bitir: ${rew}</span></div>
      <button class="btn" id="cpBonus" ${this.bonusReady ? '' : 'disabled'}>${d.bonus ? 'Alındı' : 'Aç'}</button></div>`);
    const now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const left = Math.max(0, mid - now), hh = Math.floor(left / 3600000), mm = Math.floor((left % 3600000) / 60000);
    $('campBody').innerHTML = `<p class="cpNote">Görevler her gece yarısı yenilenir · kalan ${hh} sa ${mm} dk. Ödüller her kamptaki tahtadan alınabilir.</p><div class="cpList">${rows.join('')}</div>`;
    $('campBody').querySelectorAll('button[data-i]').forEach((b) => b.addEventListener('click', () => this.#claim(+b.dataset.i)));
    $('cpBonus')?.addEventListener('click', () => this.#claimBonus());
  }

  serialize() { return this.daily; }
  load(d) { if (d && d.day) this.daily = d; }
}
