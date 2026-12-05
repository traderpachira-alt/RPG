import * as THREE from 'three';
import { PLAYER, SLOT_NAMES, UPGRADE, SKILLS, BUILDINGS, GEAR } from './config.js';
import { INV_SLOTS, itemDef, isGear, rarity, RARITY, gearStats, gearScore } from './inventory.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (id) => document.getElementById(id);
const v = new THREE.Vector3();
export const icon = (id, cls = '') => `<svg class="ic ${cls}"><use href="#${id}"/></svg>`;
const SKILL_BTN = { summon: 'btnSummon', shield: 'btnShield', nova: 'btnNova', drain: 'btnDrain', giant: 'btnGiant' };
export const SKILL_ICON = { summon: 'i-skull', shield: 'i-shield', nova: 'i-nova', drain: 'i-drain', giant: 'i-giant' };
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

/** Panel arka planı için ince gren dokusu (CSS değişkeni) */
function makeNoise() {
  const n = 128, cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(n, n);
  for (let i = 0; i < img.data.length; i += 4) {
    const g = 128 + (Math.random() - 0.5) * 90;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = g; img.data[i + 3] = 22;
  }
  ctx.putImageData(img, 0, 0);
  document.documentElement.style.setProperty('--noise', `url(${cv.toDataURL()})`);
}

export class UI {
  constructor(camera, icons, portraits) {
    this.camera = camera;
    this.icons = icons;
    this.portraits = portraits;
    this.overlay = $('overlays');
    this.bars = new Map(); // entity -> element
    this.sel = null; // {where:'inv', i} | {where:'eq', slot}
    this.mm = $('minimap').getContext('2d');
    this.cdPrev = {};
    this.banners = [];
    makeNoise();
    $('invClose').addEventListener('click', () => this.toggleInventory(false));
    $('questBox').addEventListener('pointerdown', (e) => { e.stopPropagation(); $('questBox').classList.toggle('collapsed'); });
  }

  log(text, cls = '') {
    const el = document.createElement('div');
    el.textContent = text; el.className = cls;
    const log = $('log');
    log.prepend(el);
    while (log.children.length > 3) log.lastChild.remove();
    setTimeout(() => el.remove(), 3000);
  }

  /** Sol taraftaki ganimet akışı */
  loot(id, qty, plus = 0) {
    const def = itemDef(id);
    const gear = isGear(id);
    const feed = $('lootFeed'), top = feed.firstElementChild;
    // aynı malzeme art arda gelirse tek satırda topla
    if (!gear && top && top.dataset.id === id) {
      top._qty += qty; top.querySelector('b').textContent = '×' + top._qty;
      clearTimeout(top._t); top._t = setTimeout(() => top.remove(), 3600);
      return;
    }
    const el = document.createElement('div');
    el.className = gear ? 'r' + rarity(plus) : id === 'coin' ? 'gold' : '';
    el.innerHTML = `<img src="${this.icons[id]}" alt="">` + (gear ? esc(def.name) + (plus ? ` +${plus}` : '') : `${esc(def.name)} <b>×${qty}</b>`);
    el.dataset.id = gear ? '' : id; el._qty = qty;
    feed.prepend(el);
    while (feed.children.length > 4) feed.lastChild.remove();
    el._t = setTimeout(() => el.remove(), 3600);
    if (gear && !this.invOpen) $('btnBag').querySelector('.dot').classList.remove('hidden');
  }

  /** Ekranın ortasında büyük başlık (seviye, bölge, görev) — sırayla gösterilir */
  banner(title, sub = '', kind = '', tag = '') {
    // aynı etiketli bekleyen başlık varsa yenisiyle değiştir (art arda seviye atlama)
    if (tag) this.banners = this.banners.filter((b) => b.tag !== tag);
    this.banners.push({ title, sub, kind, tag });
    if (!this.bannerBusy) this.#nextBanner();
  }
  #nextBanner() {
    const b = this.banners.shift();
    if (!b) { this.bannerBusy = false; return; }
    this.bannerBusy = true;
    const el = $('banner');
    el.className = b.kind;
    el.querySelector('.bnTitle').textContent = b.title;
    el.querySelector('.bnSub').textContent = b.sub;
    void el.offsetWidth;
    el.classList.add('show');
    setTimeout(() => this.#nextBanner(), 2300);
  }

  hurt() {
    const vg = $('vignette');
    vg.classList.add('hit');
    clearTimeout(this.hurtT);
    this.hurtT = setTimeout(() => vg.classList.remove('hit'), 140);
  }

  showDeath(sec) {
    document.body.classList.add('dead');
    $('deathScreen').classList.remove('hidden');
    let n = Math.ceil(sec);
    $('deathCount').textContent = n;
    clearInterval(this.deathI);
    this.deathI = setInterval(() => { n--; $('deathCount').textContent = Math.max(0, n); if (n <= 0) clearInterval(this.deathI); }, 1000);
    navigator.vibrate?.([60, 40, 120]);
  }
  hideDeath() { document.body.classList.remove('dead'); $('deathScreen').classList.add('hidden'); clearInterval(this.deathI); }

  floatText(pos, text, cls, height = 2) {
    v.set(pos.x, pos.y + height, pos.z).project(this.camera);
    if (v.z > 1) return;
    const el = document.createElement('div');
    el.className = 'dmg ' + cls;
    el.textContent = text;
    el.style.left = ((v.x * 0.5 + 0.5) * innerWidth + (Math.random() - 0.5) * 30) + 'px';
    el.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
    this.overlay.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  /** Yaratıkların üstündeki can barları */
  updateBars(monsters, player) {
    const seen = new Set();
    for (const m of monsters) {
      if (m.dead) continue;
      const d = m.pos.distanceTo(player.pos);
      const show = d < 22 && (m.team === 'ally' || m.state !== 'idle' || m.hp < m.maxHp || m === player.target || d < 9);
      if (!show) continue;
      v.set(m.pos.x, m.pos.y + m.def.size * 0.9 + (m.def.fly || 0) + 0.4, m.pos.z).project(this.camera);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) continue;
      let el = this.bars.get(m);
      if (!el) {
        el = document.createElement('div');
        el.className = 'mbar';
        el.innerHTML = '<div class="lbl"></div><div class="bar"><div></div></div>';
        this.overlay.appendChild(el);
        this.bars.set(m, el);
        el._fill = el.querySelector('.bar > div');
        el._lbl = el.querySelector('.lbl');
      }
      seen.add(m);
      el.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px';
      el.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
      el._fill.style.width = (m.hpRatio * 100) + '%';
      const ally = m.team === 'ally';
      if (el._ally !== ally) { el._ally = ally; el.classList.toggle('ally', ally); }
      const name = m.displayName;
      if (el._name !== name) { el._name = name; el._lbl.textContent = name; }
    }
    for (const [m, el] of this.bars) if (!seen.has(m)) { el.remove(); this.bars.delete(m); }
  }

  setMap(map) { $('mapName').textContent = map.name; }

  setPortraits({ face, body, npc }) {
    if (face) $('portraitImg').src = face;
    if (body) $('dollImg').src = body;
    if (npc) $('npcImg').src = npc;
  }

  /** Kilitli / açık yetenek tuşları */
  refreshSkills(initial = false, fresh = null) {
    const lvl = this.game.player.level;
    for (const [id, s] of Object.entries(SKILLS)) {
      const el = $(SKILL_BTN[id]);
      if (!el) continue;
      el.classList.toggle('locked', lvl < s.lvl);
      if (fresh === id) { el.classList.remove('fresh'); void el.offsetWidth; el.classList.add('fresh'); }
    }
  }

  updateHud(game) {
    const p = game.player, inv = game.inventory;
    const hpR = Math.max(0, p.hp / p.maxHp);
    $('hpFill').style.height = (hpR * 100) + '%';
    $('plHpTxt').textContent = Math.ceil(Math.max(0, p.hp));
    $('vignette').classList.toggle('low', hpR < 0.3 && !p.dead);
    $('plXp').style.width = (p.xp / p.xpNext * 100) + '%';
    $('xpTxt').textContent = `${p.xp} / ${p.xpNext}`;
    const badge = $('lvlBadge');
    if (badge.dataset.l !== String(p.level)) { badge.dataset.l = p.level; badge.innerHTML = `<span>${p.level}</span>`; }
    $('plName').textContent = p.cls.name;
    // Kalkan: kürenin üstünde kemik ışıltısı + buff simgesi
    const sh = game.skills.shield;
    $('shieldFill').style.opacity = sh ? 0.35 + 0.65 * (sh.hp / sh.max) : 0;
    const buffKey = sh ? 'sh' : '';
    if (this.buffKey !== buffKey) { this.buffKey = buffKey; $('buffs').innerHTML = sh ? `<div class="buff" title="Kemik Kalkanı">${icon('i-shield')}<i></i></div>` : ''; }
    if (sh) $('buffs').querySelector('.buff i').style.width = (Math.max(0, sh.t) / SKILLS.shield.dur * 100) + '%';

    const hasF = game.followers().length > 0;
    $('btnAllyAttack').classList.toggle('disabled', !hasF);
    $('btnAllyRecall').classList.toggle('disabled', !hasF);
    $('summonCount').textContent = `${game.minions.length}/${game.summonLimit()}`;
    $('goldTxt').textContent = inv.gold;
    $('potionCount').textContent = inv.count('potion');
    if (this.lastLvl !== p.level) { this.lastLvl = p.level; this.refreshSkills(); }

    // Hedef çerçevesi (üst orta) — gecikmeli hasar şeridi
    const t = p.target;
    const tf = $('targetFrame');
    if (t && !t.dead && t.team === 'enemy') {
      tf.classList.remove('hidden');
      const w = (t.hpRatio * 100) + '%';
      if (this.tgT !== t) {
        this.tgT = t;
        $('tgName').textContent = t.def.name; $('tgLvl').textContent = t.level;
        tf.classList.toggle('elite', !!t.def.boss);
        const lag = $('tgHpLag'); lag.style.transition = 'none'; lag.style.width = w; void lag.offsetWidth; lag.style.transition = '';
      }
      $('tgHp').style.width = w; $('tgHpLag').style.width = w;
    } else { tf.classList.add('hidden'); this.tgT = null; }

    // Etkileşim tuşu
    const it = game.interactTarget, ib = $('btnInteract');
    ib.classList.toggle('hidden', !it);
    if (it) {
      const key = it.kind + it.label;
      if (ib.dataset.k !== key) {
        ib.dataset.k = key;
        const ic = it.kind === 'npc' ? 'i-chat' : it.kind === 'build' ? 'i-hammer' : 'i-portal';
        ib.innerHTML = `${icon(ic)}<span>${esc(it.label)}</span>`;
      }
    }

    // Bekleme süreleri: dairesel süpürme + saniye
    const cd = (id, rem, total) => {
      const el = $(id);
      const r = Math.max(0, Math.min(1, rem / total));
      el.querySelector('.cd').style.setProperty('--p', r);
      const txt = rem > 0.05 && total > 1.5 ? String(rem < 1 ? rem.toFixed(1) : Math.ceil(rem)) : '';
      const ct = el.querySelector('.cdt');
      if (ct.textContent !== txt) ct.textContent = txt;
      if (this.cdPrev[id] > 0 && rem <= 0) { el.classList.remove('rdy'); void el.offsetWidth; el.classList.add('rdy'); }
      this.cdPrev[id] = rem;
    };
    cd('btnRoll', p.rollCd, PLAYER.rollCd);
    cd('btnPotion', p.potionCd, PLAYER.potionCd);
    cd('btnSummon', p.summonCd, game.summonCd());
    for (const id of ['shield', 'nova', 'drain', 'giant']) {
      if (p.level < SKILLS[id].lvl) continue;
      const [rem, tot] = game.skills.cdInfo(id);
      cd(SKILL_BTN[id], rem, tot);
    }

    const qh = game.quests.hudText();
    if (this.qh !== qh) {
      if (this.qh !== undefined) { const qb = $('questBox'); qb.classList.remove('flash'); void qb.offsetWidth; qb.classList.add('flash'); }
      this.qh = qh; $('quest').innerHTML = qh;
    }
  }

  drawMinimap(game) {
    const ctx = this.mm, W = ctx.canvas.width, R = W / 2;
    const p = game.player.pos;
    const map = game.world.map;
    const scale = R / 45; // 45 m yarıçap görünür
    ctx.clearRect(0, 0, W, W);
    ctx.save();
    ctx.beginPath(); ctx.arc(R, R, R, 0, Math.PI * 2); ctx.clip();
    const bg = ctx.createRadialGradient(R, R, 0, R, R, R);
    bg.addColorStop(0, 'rgba(52,44,30,.9)'); bg.addColorStop(1, 'rgba(14,10,6,.96)');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W);
    // Kamera yönüne göre döndür (yukarı = kameranın baktığı yön)
    ctx.translate(R, R);
    ctx.rotate(game.camYaw);
    const P = (x, z) => [(x - p.x) * scale, (z - p.z) * scale];
    const h = map.size / 2;
    ctx.strokeStyle = 'rgba(140,106,61,.75)'; ctx.lineWidth = 2;
    const [bx, by] = P(-h, -h); ctx.strokeRect(bx, by, map.size * scale, map.size * scale);
    for (const z of map.zones) {
      const [x, y] = P(z.x, z.z);
      ctx.fillStyle = 'rgba(190,50,35,.22)';
      ctx.beginPath(); ctx.arc(x, y, z.r * scale, 0, Math.PI * 2); ctx.fill();
    }
    const [hx, hy] = P(map.hub.x, map.hub.z);
    ctx.strokeStyle = 'rgba(217,195,255,.75)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(hx, hy, (map.base ? 17 : 6) * scale, 0, Math.PI * 2); ctx.stroke();
    if (map.base) for (const b of Object.values(BUILDINGS)) { const [x, y] = P(b.x, b.z); ctx.fillStyle = '#b69cff'; ctx.fillRect(x - 2, y - 2, 4, 4); }
    for (const pt of map.portals) {
      const [x, y] = P(pt.x, pt.z);
      ctx.fillStyle = hex(pt.color);
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    for (const pk of game.pickups) {
      const [x, y] = P(pk.pos.x, pk.pos.z);
      ctx.fillStyle = isGear(pk.id) ? hex(RARITY[rarity(pk.plus)].color) : pk.id === 'stone' ? '#6fd8ff' : '#ffe28a';
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
    for (const m of game.monsters) {
      if (m.dead) continue;
      const [x, y] = P(m.pos.x, m.pos.z);
      ctx.fillStyle = m.team === 'ally' ? '#5fff8a' : (m.state === 'chase' ? '#ff4a3a' : '#b84a3e');
      ctx.beginPath(); ctx.arc(x, y, m.def.boss ? 4 : 2.6, 0, Math.PI * 2); ctx.fill();
    }
    if (game.quests.npc && game.quests.npc.sym) {
      const n = game.quests.npc.root.position, [x, y] = P(n.x, n.z);
      ctx.save(); ctx.translate(x, y); ctx.rotate(-game.camYaw);
      ctx.font = 'bold 16px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(game.quests.npc.sym, 0, 0);
      ctx.fillStyle = '#ffd23a'; ctx.fillText(game.quests.npc.sym, 0, 0);
      ctx.restore();
    }
    ctx.restore();
    // oyuncu oku
    ctx.save();
    ctx.translate(R, R);
    ctx.rotate(game.camYaw - game.player.root.rotation.y + Math.PI);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /* ---------- Envanter paneli ---------- */
  toggleInventory(force) {
    const el = $('inventory');
    const open = force ?? el.classList.contains('hidden');
    el.classList.toggle('hidden', !open);
    this.invOpen = open;
    if (open) { $('btnBag').querySelector('.dot').classList.add('hidden'); this.sel = null; this.renderInventory(this.game); }
  }

  /** Bu eşya kuşanılandan daha mı iyi? */
  better(game, it) {
    if (!it || !isGear(it.id) || game.canEquip(it.id)) return false;
    const eq = game.player.equip[GEAR[it.id].slot];
    return gearScore(gearStats(it, UPGRADE)) > gearScore(gearStats(eq, UPGRADE)) + 0.5;
  }

  renderInventory(game) {
    if (!this.invOpen) return;
    const inv = game.inventory, p = game.player;
    const sel = this.sel;
    const slotHtml = (it, extra = '', inGrid = false) => {
      if (!it) return `<div class="slot ${extra}"></div>`;
      const gear = isGear(it.id);
      const locked = gear && game.canEquip(it.id);
      const r = gear ? 'r' + rarity(it.plus) : '';
      return `<div class="slot ${gear ? 'gear' : ''} ${r} ${locked ? 'locked' : ''} ${extra}"><img src="${this.icons[it.id]}">` +
        (it.plus ? `<span class="plus">+${it.plus}</span>` : '') +
        (inGrid && this.better(game, it) ? '<span class="better">▲</span>' : '') +
        `<span class="qty">${it.qty > 1 ? it.qty : ''}</span></div>`;
    };

    // Karakter bebeği: ekipman slotları
    $('equipSlots').innerHTML = Object.entries(SLOT_NAMES).map(([slot, label]) => {
      const it = p.equip[slot];
      const isSel = sel?.where === 'eq' && sel.slot === slot;
      return `<div class="eqSlot ${slot}" data-slot="${slot}">${slotHtml(it, isSel ? 'sel' : '')}<span>${label}</span></div>`;
    }).join('');
    const [d0, d1] = p.dmgRange;
    const row = (k, val) => `<div><span>${k}</span><b>${val}</b></div>`;
    $('statBox').innerHTML = row('Hasar', `${d0}-${d1}`) + row('Can', p.maxHp) + row('Savunma', Math.floor(p.def)) + row('Kritik', `%${Math.round(p.crit * 100)}`) +
      row('Bekleme', `-%${Math.round((p.cdr || 0) * 100)}`) + row('İskelet', `${game.minions.length}/${game.summonLimit()}`);
    $('equipSlots').querySelectorAll('.eqSlot').forEach((el) => el.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); this.sel = p.equip[el.dataset.slot] ? { where: 'eq', slot: el.dataset.slot } : null; this.renderInventory(game);
    }));

    // Envanter ızgarası
    const grid = $('invGrid');
    grid.innerHTML = '';
    for (let i = 0; i < INV_SLOTS; i++) {
      const wrap = document.createElement('div');
      wrap.innerHTML = slotHtml(inv.slots[i], sel?.where === 'inv' && sel.i === i ? 'sel' : '', true);
      const el = wrap.firstChild;
      el.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.sel = inv.slots[i] ? { where: 'inv', i } : null; this.renderInventory(game); });
      grid.appendChild(el);
    }
    const used = inv.slots.filter(Boolean).length;
    $('invFoot').innerHTML = `<span class="g"><img src="${this.icons.coin}"><b>${inv.gold}</b></span><span><img src="${this.icons.bone}"><b>${inv.count('bone')}</b></span>` +
      `<span><img src="${this.icons.ore}"><b>${inv.count('ore')}</b></span><span class="cap">${used}/${INV_SLOTS}</span>`;

    // Açılır eşya kartı
    const info = $('invInfo');
    const it = sel ? game.gearRef(sel) : null;
    if (!it) { info.classList.add('hidden'); return; }
    info.classList.remove('hidden');
    const def = itemDef(it.id);
    const close = `<button class="closeBtn sm" id="invInfoX">${icon('i-close')}</button>`;
    if (!isGear(it.id)) {
      info.innerHTML = `${close}<h4>${esc(def.name)}</h4><div class="type">Malzeme · Adet ${it.qty}</div><div class="sep"></div><div class="st">${esc(def.desc)}</div>` +
        (def.usable ? '<div class="row"><button class="btn" id="invUse">Kullan</button></div>' : '');
      $('invUse')?.addEventListener('click', () => game.useItem(it.id));
    } else {
      const plus = it.plus || 0, rr = rarity(plus);
      const s = gearStats(it, UPGRADE);
      const lines = [];
      if (def.slot === 'weapon') lines.push(`Hasar <b>+${s.atk}</b>`);
      if (s.hp) lines.push(`Can <b>+${s.hp}</b>`);
      if (s.def) lines.push(`Savunma <b>+${Math.floor(s.def)}</b>`);
      if (s.crit) lines.push(`Kritik <b>+%${Math.round(s.crit * 100)}</b>`);
      if (s.cdr) lines.push(`Yetenek bekleme <b>-%${Math.round(s.cdr * 100)}</b>`);
      if (s.summon) lines.push(`İskelet sınırı <b>+${s.summon}</b>`);
      let html = `${close}<h4 class="r${rr}">${esc(game.gearName(it))}</h4><div class="type">${RARITY[rr].name} ${SLOT_NAMES[def.slot]} · Sv.${def.lvl}${sel.where === 'eq' ? ' · <i>Kuşanılı</i>' : ''}</div><div class="sep"></div><div class="st">${lines.join('<br>')}</div>`;
      // Kuşanılanla karşılaştırma
      if (sel.where === 'inv') {
        const e = gearStats(p.equip[def.slot], UPGRADE);
        const diff = [['atk', 'Hasar', 1], ['hp', 'Can', 1], ['def', 'Savunma', 1], ['crit', 'Kritik %', 100], ['cdr', 'Bekleme %', 100], ['summon', 'İskelet', 1]]
          .map(([k, n, m]) => [n, Math.round((s[k] - e[k]) * m)]).filter(([, d]) => d);
        if (diff.length) html += `<div class="cmp">${diff.map(([n, d]) => `<span class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲ +' : '▼ '}${d} ${n}</span>`).join('')}</div>`;
      }
      const err = game.canEquip(it.id);
      if (err && sel.where === 'inv') html += `<div class="bad">${esc(err)}</div>`;
      const up = game.upgradeInfo(it);
      html += '<div class="sep"></div>';
      if (up) {
        const c = up.cost, ok = (have, need) => have >= need ? '' : 'no';
        html += `<div class="cost">Güçlendir +${plus} → +${plus + 1} · Şans %${Math.round(up.chance * 100)}<br>` +
          `<span class="${ok(inv.gold, c.coin)}">${c.coin} Altın</span> · <span class="${ok(inv.count('bone'), c.bone)}">${c.bone} Kemik</span> · <span class="${ok(inv.count('ore'), c.ore)}">${c.ore} Maden</span></div>`;
      } else html += '<div class="cost">En üst seviye (+9)</div>';
      html += '<div class="row">';
      if (sel.where === 'inv') html += `${err ? '' : '<button class="btn" id="invEquip">Kuşan</button>'}<button class="btn sec" id="invSell">Sat · ${game.sellPrice(it)}</button>`;
      else if (def.slot !== 'weapon') html += '<button class="btn sec" id="invUnequip">Çıkar</button>';
      if (up) html += '<button class="btn" id="invUp">Güçlendir</button>';
      html += '</div>';
      info.innerHTML = html;
      $('invEquip')?.addEventListener('click', () => { game.equipFromSlot(sel.i); this.sel = { where: 'eq', slot: def.slot }; this.renderInventory(game); });
      $('invUnequip')?.addEventListener('click', () => { game.unequip(sel.slot); this.sel = null; this.renderInventory(game); });
      $('invSell')?.addEventListener('click', () => { game.sell(sel.i); this.sel = null; this.renderInventory(game); });
      $('invUp')?.addEventListener('click', () => { game.upgrade(sel); this.renderInventory(game); });
    }
    $('invInfoX').addEventListener('click', () => { this.sel = null; this.renderInventory(game); });
  }
}
