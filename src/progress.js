// Karakter gelişimi: stat puanları, yetenek ustalığı (Sv.1-10 → Usta 1-4 → Büyük Usta), biyolog araştırmaları.
import { SKILLS, ITEMS, MONSTERS } from './config.js';
import { icon, SKILL_ICON } from './ui.js';

const $ = (id) => document.getElementById(id);

export const STATS = {
  int: { name: 'Zekâ',         short: 'ZEK', desc: 'Her puan büyü hasarını %2,5 artırır.' },
  spr: { name: 'Ruh',          short: 'RUH', desc: 'Her puan iskeletlerinin canını ve hasarını %3 artırır.' },
  vit: { name: 'Dayanıklılık', short: 'DAY', desc: 'Her puan en yüksek canı 7 artırır.' },
  agi: { name: 'Çeviklik',     short: 'ÇEV', desc: 'Her puan kritik şansını %0,4, bekleme azaltmayı %0,3 artırır.' },
};
export const STAT_PER_LEVEL = 3;

/** Yetenek seviyesi: 1-10 puanla, 11-14 Usta (kitapla), 15 Büyük Usta */
export const SKILL_MAX = 15, SKILL_NORMAL = 10;
export function rankName(lv) {
  if (lv <= SKILL_NORMAL) return `Sv.${lv}`;
  if (lv < SKILL_MAX) return `Usta ${lv - SKILL_NORMAL}`;
  return 'Büyük Usta';
}
export const skillMulOf = (lv) => 1 + 0.06 * (lv - 1) + 0.04 * Math.max(0, lv - SKILL_NORMAL);
export const BOOK_CHANCE = 0.65;

/** Biyolog araştırmaları: sırayla; parçalar yalnızca o araştırma açıkken düşer. Teslimde her parça %70 başarılı. */
export const BIO = [
  { lvl: 3,  item: 'bio_bee',   from: ['bee', 'queen'],                 n: 8,  bonus: { hp: 40 },        text: '+40 en yüksek can' },
  { lvl: 5,  item: 'bio_bone',  from: ['skeleton', 'zombie', 'bonelord'], n: 10, bonus: { spell: 0.05 },  text: '+%5 büyü hasarı' },
  { lvl: 7,  item: 'bio_ghost', from: ['ghost'],                        n: 10, bonus: { cdr: 0.05 },     text: '+%5 bekleme azaltma' },
  { lvl: 9,  item: 'bio_orc',   from: ['orc'],                          n: 12, bonus: { minion: 0.1 },   text: '+%10 iskelet gücü' },
  { lvl: 11, item: 'bio_tiger', from: ['tiger'],                        n: 12, bonus: { crit: 0.04 },    text: '+%4 kritik şansı' },
  { lvl: 13, item: 'bio_blood', from: ['vampire', 'bloodlord', 'lich'], n: 15, bonus: { hpPct: 0.08 },   text: '+%8 en yüksek can' },
];
export const BIO_DROP = 0.3, BIO_SUCCESS = 0.7;

export class Progress {
  constructor(game) {
    this.game = game;
    this.stats = { int: 0, spr: 0, vit: 0, agi: 0 };
    this.skills = { summon: 1, shield: 1, nova: 1, drain: 1, giant: 1 };
    this.bio = 0;        // tamamlanan araştırma sayısı
    this.open = false;
    this.tab = 'stat';
    $('charClose').addEventListener('click', () => this.close());
    for (const b of document.querySelectorAll('#charTabs button')) b.addEventListener('click', () => { this.tab = b.dataset.t; this.render(); });
  }

  /* ---------- puanlar ---------- */
  get statTotal() { return (this.game.player.level - 1) * STAT_PER_LEVEL; }
  get statFree() { return this.statTotal - Object.values(this.stats).reduce((a, b) => a + b, 0); }
  get skillTotal() { return Math.max(0, this.game.player.level - 1); }
  get skillSpent() { return Object.values(this.skills).reduce((a, lv) => a + Math.min(SKILL_NORMAL, lv) - 1, 0); }
  get skillFree() { return this.skillTotal - this.skillSpent; }
  get unspent() { return this.statFree > 0 || this.skillFree > 0 || this.bioReady; }

  skillMul(id) { return skillMulOf(this.skills[id] || 1); }

  /** Oyuncu statlarına eklenen toplam bonus */
  bonus() {
    const s = this.stats, b = { spell: s.int * 0.025, minion: s.spr * 0.03, hp: s.vit * 7, crit: s.agi * 0.004, cdr: s.agi * 0.003, hpPct: 0 };
    for (let i = 0; i < this.bio; i++) for (const [k, v] of Object.entries(BIO[i].bonus)) b[k] = (b[k] || 0) + v;
    return b;
  }

  /* ---------- biyolog ---------- */
  get bioCur() { return BIO[this.bio] || null; }
  get bioReady() { const r = this.bioCur; return !!r && this.game.player.level >= r.lvl && this.game.inventory.count(r.item) > 0; }
  /** Öldürülen yaratık araştırma parçası düşürür mü? */
  bioDrop(type) {
    const r = this.bioCur;
    if (!r || this.game.player.level < r.lvl || !r.from.includes(type)) return null;
    if (this.have + this.game.inventory.count(r.item) >= r.n) return null;
    return Math.random() < BIO_DROP ? r.item : null;
  }
  get have() { return this.bioProg || 0; }

  #deliver() {
    const g = this.game, r = this.bioCur;
    if (!r) return;
    const n = g.inventory.count(r.item);
    if (!n) return;
    g.inventory.remove(r.item, n);
    let ok = 0;
    for (let i = 0; i < n; i++) if (Math.random() < BIO_SUCCESS) ok++;
    this.bioProg = Math.min(r.n, this.have + ok);
    g.ui.log(`Biyolog: ${n} parçadan ${ok} tanesi işe yaradı (${this.bioProg}/${r.n}).`, ok ? 'good' : 'bad');
    if (this.bioProg >= r.n) {
      this.bio++; this.bioProg = 0;
      g.ui.banner('Araştırma Tamamlandı', `Kalıcı bonus: ${r.text}`, 'soul', 'bio');
      g.applyProgress();
    }
    g.save(); this.render();
  }

  /* ---------- panel ---------- */
  show(tab) { if (tab) this.tab = tab; this.open = true; $('charPanel').classList.remove('hidden'); this.render(); }
  close() { this.open = false; $('charPanel').classList.add('hidden'); }
  toggle() { if (this.open) this.close(); else this.show(); }

  render() {
    if (!this.open) return;
    for (const b of document.querySelectorAll('#charTabs button')) {
      b.classList.toggle('on', b.dataset.t === this.tab);
      const dot = b.dataset.t === 'stat' ? this.statFree > 0 : b.dataset.t === 'skill' ? this.skillFree > 0 : this.bioReady;
      b.classList.toggle('dot', dot);
    }
    if (this.tab === 'stat') this.#renderStats();
    else if (this.tab === 'skill') this.#renderSkills();
    else this.#renderBio();
  }

  #renderStats() {
    const g = this.game, p = g.player, free = this.statFree;
    const rows = Object.entries(STATS).map(([k, d]) => `<div class="chRow"><b class="chAbbr">${d.short}</b><div class="chInfo"><b>${d.name} <em>${this.stats[k]}</em></b><span>${d.desc}</span></div>
      <button class="btn chPlus" data-k="${k}" ${free > 0 ? '' : 'disabled'}>+</button><button class="btn sec chPlus5" data-k="${k}" ${free >= 5 ? '' : 'disabled'}>+5</button></div>`).join('');
    const [d0, d1] = p.dmgRange;
    const resetCost = 50 * p.level;
    $('charBody').innerHTML = `<div class="chTop"><span>Dağıtılacak puan: <b class="${free ? 'ok' : ''}">${free}</b></span><span class="chSum">Hasar ${d0}-${d1} · Can ${p.maxHp} · Kritik %${Math.round(p.crit * 100)} · Bekleme -%${Math.round((p.cdr || 0) * 100)} · İskelet ×${g.minionMul().toFixed(2)}</span></div>
      <div class="chList">${rows}</div><div class="chFoot"><span>Her seviyede ${STAT_PER_LEVEL} puan.</span><button class="btn sec" id="chReset">Sıfırla · ${resetCost} Altın</button></div>`;
    const add = (k, n) => { n = Math.min(n, this.statFree); if (n <= 0) return; this.stats[k] += n; g.applyProgress(); g.save(); this.render(); };
    $('charBody').querySelectorAll('.chPlus').forEach((b) => b.addEventListener('click', () => add(b.dataset.k, 1)));
    $('charBody').querySelectorAll('.chPlus5').forEach((b) => b.addEventListener('click', () => add(b.dataset.k, 5)));
    $('chReset').addEventListener('click', () => {
      if (!g.inventory.remove('coin', resetCost)) { g.ui.log('Altının yetmiyor.', 'bad'); return; }
      for (const k in this.stats) this.stats[k] = 0;
      g.applyProgress(); g.save(); this.render();
    });
  }

  #renderSkills() {
    const g = this.game, p = g.player, free = this.skillFree, books = g.inventory.count('book');
    const rows = Object.entries(SKILLS).map(([id, sk]) => {
      const lv = this.skills[id], lock = p.level < sk.lvl, mul = skillMulOf(lv), next = lv < SKILL_MAX ? skillMulOf(lv + 1) : null;
      let btn;
      if (lock) btn = `<button class="btn" disabled>Sv.${sk.lvl}</button>`;
      else if (lv < SKILL_NORMAL) btn = `<button class="btn chSk" data-id="${id}" ${free > 0 ? '' : 'disabled'}>+1</button>`;
      else if (lv < SKILL_MAX) btn = `<button class="btn chBook" data-id="${id}" ${books ? '' : 'disabled'}>${icon('i-book')} Oku</button>`;
      else btn = '<button class="btn" disabled>En üst</button>';
      const rk = lv > SKILL_NORMAL ? (lv >= SKILL_MAX ? 'gm' : 'm') : '';
      return `<div class="chRow ${lock ? 'locked' : ''}"><div class="chSkIc ${rk}">${icon(SKILL_ICON[id])}</div><div class="chInfo"><b>${sk.name} <em class="${rk}">${rankName(lv)}</em></b>
        <span>Etki ×${mul.toFixed(2)}${next ? ` → ×${next.toFixed(2)}` : ''}</span></div>${btn}</div>`;
    }).join('');
    $('charBody').innerHTML = `<div class="chTop"><span>Yetenek puanı: <b class="${free ? 'ok' : ''}">${free}</b> · Ruh Kitabı: <b>${books}</b></span></div><div class="chList">${rows}</div>
      <div class="chFoot"><span>Sv.10'dan sonra her yetenek <b>Ruh Kitabı</b> ile ustalaşır (%${Math.round(BOOK_CHANCE * 100)} şans). Usta ve Büyük Usta yeteneklerin tuşları altın ve mor parlar. Kitaplar patronlardan, dikilitaşlardan ve kuleden düşer.</span></div>`;
    $('charBody').querySelectorAll('.chSk').forEach((b) => b.addEventListener('click', () => {
      if (this.skillFree <= 0) return;
      this.skills[b.dataset.id]++; g.onSkillRank(); g.save(); this.render();
    }));
    $('charBody').querySelectorAll('.chBook').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.id;
      if (!g.inventory.remove('book', 1)) return;
      if (Math.random() < BOOK_CHANCE) {
        this.skills[id]++;
        g.ui.banner(SKILLS[id].name, `Yeni ustalık: ${rankName(this.skills[id])}`, 'soul', 'skill');
      } else g.ui.log('Kitabın sırrı çözülemedi, kitap kül oldu.', 'bad');
      g.onSkillRank(); g.save(); this.render();
    }));
  }

  #renderBio() {
    const g = this.game, p = g.player, r = this.bioCur;
    const done = BIO.slice(0, this.bio).map((b) => `<div class="chRow done"><div class="chInfo"><b>${ITEMS[b.item].name}</b><span>✓ ${b.text}</span></div></div>`).join('');
    let cur = '';
    if (r) {
      const lock = p.level < r.lvl, inv = g.inventory.count(r.item);
      const from = [...new Set(r.from.map((t) => MONSTERS[t].name))].join(', ');
      cur = `<div class="chRow bioCur ${lock ? 'locked' : ''}"><div class="chInfo"><b>${ITEMS[r.item].name} <em>${this.have}/${r.n}</em></b>
        <div class="cpBar"><i style="width:${(this.have / r.n) * 100}%"></i><em>${this.have}/${r.n}</em></div>
        <span>${lock ? `Sv.${r.lvl}'de açılır · ` : ''}Kaynak: ${from} · Ödül: <b>${r.text}</b> · Çantada ${inv}</span></div>
        <button class="btn" id="bioGive" ${!lock && inv ? '' : 'disabled'}>Teslim et</button></div>`;
    } else cur = '<div class="chRow done"><div class="chInfo"><b>Bütün araştırmalar tamam!</b></div></div>';
    $('charBody').innerHTML = `<p class="cpNote">Biyolog yaratıklardan topladığın parçaları inceler. Her parçanın işe yarama şansı %${Math.round(BIO_SUCCESS * 100)}. Araştırma bitince kalıcı bonus kazanırsın; parçalar yalnızca sıradaki araştırma için düşer.</p>
      <div class="chList">${cur}${done}</div>`;
    $('bioGive')?.addEventListener('click', () => this.#deliver());
  }

  serialize() { return { stats: this.stats, skills: this.skills, bio: this.bio, bioProg: this.bioProg || 0 }; }
  load(d) {
    if (!d) return;
    Object.assign(this.stats, d.stats || {});
    Object.assign(this.skills, d.skills || {});
    this.bio = d.bio | 0; this.bioProg = d.bioProg | 0;
    // eski kayıtta fazladan dağıtılmış puan olmasın
    if (this.statFree < 0) for (const k in this.stats) this.stats[k] = 0;
  }
}
