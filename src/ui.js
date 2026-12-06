import { bonusLines, gemLines, setLines } from './smith.js';
import * as THREE from 'three';
import { PLAYER, SLOT_NAMES, UPGRADE, SKILLS, BUILDINGS, GEAR, MONSTERS, MAPS, SUMMON } from './config.js';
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
    $('mmWrap').addEventListener('click', () => this.toggleMap(true));
    $('pinClear').addEventListener('pointerdown', (e) => { e.stopPropagation(); this.game.setPin(null); });
    $('btnAuto').addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.game.input.pressed.add('autowalk'); });
  }

  log(text, cls = '') {
    const el = document.createElement('div');
    el.textContent = text; el.className = cls;
    const log = $('log');
    log.prepend(el);
    while (log.children.length > 3) log.lastChild.remove();
    setTimeout(() => el.remove(), 3000);
  }

  /** Eşyanın ikonu: kademeye göre (+4/+7/+9) görkemli varyant */
  iconOf(it) {
    const t = it && isGear(it.id) ? rarity(it.plus) : 0;
    return (t && this.icons[`${it.id}#${t}`]) || this.icons[it.id];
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
    el.innerHTML = `<img src="${this.iconOf({ id, plus })}" alt="">` + (gear ? esc(def.name) + (plus ? ` +${plus}` : '') : `${esc(def.name)} <b>×${qty}</b>`);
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
      const rank = m.def.boss ? 'boss' : m.affix || m.def.static ? 'elite' : '';
      if (el._rank !== rank) { el._rank = rank; el.classList.toggle('elite', rank === 'elite'); el.classList.toggle('boss', rank === 'boss'); }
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
      const rk = this.game.progress?.skills[id] || 1;
      el.classList.toggle('rkM', rk > 10 && rk < 15);
      el.classList.toggle('rkG', rk >= 15);
      if (fresh === id) { el.classList.remove('fresh'); void el.offsetWidth; el.classList.add('fresh'); }
    }
  }

  updateHud(game) {
    const p = game.player, inv = game.inventory;
    const hpR = Math.max(0, p.hp / p.maxHp);
    $('hpFill').style.height = (hpR * 100) + '%';
    $('plHpTxt').textContent = Math.ceil(Math.max(0, p.hp));
    $('vignette').classList.toggle('low', hpR < 0.3 && !p.dead);
    $('plXp').style.width = p.maxed ? '100%' : (p.xp / p.xpNext * 100) + '%';
    $('xpTxt').textContent = p.maxed ? `Sv.${p.level} · EN ÜST` : `${p.xp} / ${p.xpNext}`;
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
    const ab = $('btnAlly'), eng = hasF && game.armyEngaged();
    ab.classList.toggle('disabled', !hasF);
    if (ab.dataset.m !== String(eng)) {
      ab.dataset.m = eng;
      ab.querySelector('use').setAttribute('href', eng ? '#i-return' : '#i-flag');
      $('allyMode').textContent = eng ? 'Geri' : 'Saldır';
      ab.classList.toggle('engaged', eng);
    }
    $('summonCount').textContent = `${game.minions.length}/${game.summonLimit()}`;
    $('goldTxt').textContent = inv.gold;
    $('potionCount').textContent = inv.count('potion');
    if (this.lastLvl !== p.level) { this.lastLvl = p.level; this.refreshSkills(); }
    const pts = !!game.progress?.unspent;
    if (this.ptsShown !== pts) { this.ptsShown = pts; $('portrait').classList.toggle('pts', pts); }

    // Hedef çerçevesi (üst orta) — gecikmeli hasar şeridi
    const t = p.target;
    const tf = $('targetFrame');
    if (t && !t.dead && t.team === 'enemy') {
      tf.classList.remove('hidden');
      const w = (t.hpRatio * 100) + '%';
      if (this.tgT !== t) {
        this.tgT = t;
        $('tgName').textContent = t.name; $('tgLvl').textContent = t.level;
        tf.classList.toggle('elite', !!(t.def.boss || t.affix || t.def.static));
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
    cd('btnPotion', p.potionCd, PLAYER.potionCd);
    cd('btnSummon', p.summonCd, game.summonCd());
    for (const id of ['shield', 'nova', 'drain', 'giant']) {
      if (p.level < SKILLS[id].lvl) continue;
      const [rem, tot] = game.skills.cdInfo(id);
      cd(SKILL_BTN[id], rem, tot);
    }

    // Yön etiketi: hedefin kameraya göre yönü ve uzaklığı
    const gt = game.guideTarget, tag = $('guideTag');
    tag.classList.toggle('hidden', !gt);
    if (gt) {
      const dx = gt.x - p.pos.x, dz = gt.z - p.pos.z, cs = Math.cos(game.camYaw), sn = Math.sin(game.camYaw);
      const sx = dx * cs - dz * sn, sy = dx * sn + dz * cs;
      tag.querySelector('.gArrow').style.transform = `rotate(${Math.atan2(sx, -sy)}rad)`;
      tag.classList.toggle('pin', gt.kind === 'pin');
      $('btnAuto').classList.toggle('on', !!game.autoWalk);
      $('pinClear').classList.toggle('hidden', gt.kind !== 'pin');
      const txt = `${gt.label} · ${Math.round(Math.hypot(dx, dz))} m`;
      if ($('guideTxt').textContent !== txt) $('guideTxt').textContent = txt;
    }
    if (this.mapOpen) this.drawBigMap(game);

    const qh = game.dungeon?.active ? game.dungeon.hudText() : game.quests.hudText();
    if (this.qh !== qh) {
      if (this.qh !== undefined) { const qb = $('questBox'); qb.classList.remove('flash'); void qb.offsetWidth; qb.classList.add('flash'); }
      this.qh = qh; $('quest').innerHTML = qh;
    }
  }

  /** Harita katmanları (dünya koordinatında). k: metre başına piksel */
  #drawLand(ctx, game, k, full) {
    const map = game.world.map, isl = game.world.island, T = map.theme;
    // ada: köpük kıyı + kumsal + kara
    ctx.beginPath();
    isl.pts.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)));
    ctx.closePath();
    ctx.strokeStyle = 'rgba(235,250,255,.35)'; ctx.lineWidth = 7 / k; ctx.stroke();
    ctx.strokeStyle = hex(T.sand ?? 0xd8c48e); ctx.lineWidth = 3.5 / k; ctx.stroke();
    ctx.fillStyle = T.ground.base; ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fill();
    for (const z of map.zones) {
      ctx.fillStyle = 'rgba(190,50,35,.28)';
      ctx.beginPath(); ctx.arc(z.x, z.z, z.r, 0, Math.PI * 2); ctx.fill();
    }
    if (map.zones.some((z) => z.biome === 'pond')) for (const z of map.zones.filter((zz) => zz.biome === 'pond')) {
      ctx.fillStyle = hex(T.water?.shallow ?? 0x4fa3c7); ctx.beginPath(); ctx.arc(z.x - z.r * 0.2, z.z + z.r * 0.15, z.r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(217,195,255,.8)'; ctx.lineWidth = 1.5 / k;
    ctx.beginPath(); ctx.arc(map.hub.x, map.hub.z, map.base ? 17 : 6, 0, Math.PI * 2); ctx.stroke();
    if (map.base) for (const b of Object.values(BUILDINGS)) { ctx.fillStyle = '#b69cff'; ctx.fillRect(b.x - 2 / k, b.z - 2 / k, 4 / k, 4 / k); }
    for (const pt of map.portals) {
      ctx.fillStyle = hex(pt.color);
      ctx.beginPath(); ctx.arc(pt.x, pt.z, (full ? 6 : 5) / k, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4 / k; ctx.stroke();
    }
    for (const pk of game.pickups) {
      ctx.fillStyle = isGear(pk.id) ? hex(RARITY[rarity(pk.plus)].color) : pk.id === 'stone' ? '#6fd8ff' : '#ffe28a';
      ctx.fillRect(pk.pos.x - 1.5 / k, pk.pos.z - 1.5 / k, 3 / k, 3 / k);
    }
    for (const m of game.monsters) {
      if (m.dead) continue;
      if (m.def.static) {
        // dikilitaş: mor elmas
        const r = 6 / k; ctx.fillStyle = '#c07aff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2 / k;
        ctx.beginPath(); ctx.moveTo(m.pos.x, m.pos.z - r); ctx.lineTo(m.pos.x + r * 0.7, m.pos.z); ctx.lineTo(m.pos.x, m.pos.z + r); ctx.lineTo(m.pos.x - r * 0.7, m.pos.z); ctx.closePath(); ctx.fill(); ctx.stroke();
        continue;
      }
      ctx.fillStyle = m.team === 'ally' ? '#5fff8a' : m.def.boss ? '#ffb02a' : m.affix ? '#ffe05a' : (m.state === 'chase' ? '#ff4a3a' : '#b84a3e');
      ctx.beginPath(); ctx.arc(m.pos.x, m.pos.z, (m.def.boss ? 5 : m.affix ? 3.4 : 2.6) / k, 0, Math.PI * 2); ctx.fill();
    }
  }

  /** Ekrana sabit boyutlu işaretler: NPC, görev hedefi, iğne, oyuncu. P(x,z) → [px,py] */
  #drawMarks(ctx, game, P, R, playerRot) {
    const clampR = R ? R - 9 : Infinity, c = R || 0;
    const at = (x, z) => {
      let [px, py] = P(x, z);
      if (R) { const dx = px - c, dy = py - c, d = Math.hypot(dx, dy); if (d > clampR) { px = c + dx / d * clampR; py = c + dy / d * clampR; } }
      return [px, py];
    };
    const npc = game.quests.npc;
    if (npc && npc.sym) {
      const [x, y] = at(npc.root.position.x, npc.root.position.z);
      ctx.font = 'bold 16px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(npc.sym, x, y);
      ctx.fillStyle = '#ffd23a'; ctx.fillText(npc.sym, x, y);
    }
    const sm = game.smith?.npc;
    if (sm) {
      const [x, y] = at(sm.root.position.x, sm.root.position.z);
      ctx.font = 'bold 13px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText('⚒', x, y); ctx.fillStyle = '#ffb36a'; ctx.fillText('⚒', x, y);
    }
    const qt = game.questGoal;
    if (qt) {
      const [x, y] = at(qt.x, qt.z);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ffc94a'; ctx.strokeStyle = '#2a1a05'; ctx.lineWidth = 2;
      ctx.fillRect(-5, -5, 10, 10); ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
    }
    if (game.pin) {
      const [x, y] = at(game.pin.x, game.pin.z);
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = '#5fd8ff'; ctx.strokeStyle = '#06222c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-7, -9, -7, -17, 0, -17); ctx.bezierCurveTo(7, -17, 7, -9, 0, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#06222c'; ctx.beginPath(); ctx.arc(0, -11.5, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const [px, py] = P(game.player.pos.x, game.player.pos.z);
    ctx.save(); ctx.translate(px, py); ctx.rotate(playerRot);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 7); ctx.lineTo(0, 3.5); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  drawMinimap(game) {
    const ctx = this.mm, W = ctx.canvas.width, R = W / 2;
    const p = game.player.pos, T = game.world.map.theme;
    const k = R / 45; // 45 m yarıçap görünür
    const yaw = game.camYaw, cs = Math.cos(yaw), sn = Math.sin(yaw);
    ctx.clearRect(0, 0, W, W);
    ctx.save();
    ctx.beginPath(); ctx.arc(R, R, R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = hex(T.water?.deep ?? 0x1d6f9e); ctx.fillRect(0, 0, W, W);
    // Kamera yönüne göre döndür (yukarı = kameranın baktığı yön)
    ctx.save();
    ctx.translate(R, R); ctx.rotate(yaw); ctx.scale(k, k); ctx.translate(-p.x, -p.z);
    this.#drawLand(ctx, game, k, false);
    ctx.restore();
    const P = (x, z) => { const dx = (x - p.x) * k, dz = (z - p.z) * k; return [R + dx * cs - dz * sn, R + dx * sn + dz * cs]; };
    this.#drawMarks(ctx, game, P, R, yaw - game.player.root.rotation.y + Math.PI);
    // iç gölge
    const sh = ctx.createRadialGradient(R, R, R * 0.7, R, R, R);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.45)');
    ctx.fillStyle = sh; ctx.fillRect(0, 0, W, W);
    ctx.restore();
  }

  /* ---------- Büyük harita ---------- */
  toggleMap(force) {
    const el = $('bigMap');
    const open = force ?? el.classList.contains('hidden');
    // kapatma dokunuşunun arkadaki mini haritaya düşüp haritayı yeniden açmasını engelle
    if (open && performance.now() - (this.mapClosedAt || 0) < 450) return;
    if (!open) this.mapClosedAt = performance.now();
    el.classList.toggle('hidden', !open);
    this.mapOpen = open;
    if (!open) return;
    const g = this.game, cv = $('bigMapCv');
    const side = innerWidth > 700 ? 190 : 30;
    const size = Math.floor(Math.max(200, Math.min(innerHeight - 40, innerWidth - side - 60)));
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.style.width = cv.style.height = size + 'px';
    cv.width = cv.height = Math.round(size * dpr);
    this.bm = { size, dpr, k: size / (2 * Math.max(...g.world.island.r) * 1.06) };
    $('bmName').textContent = g.world.map.name;
    if (!this.bmBound) {
      this.bmBound = true;
      // dokunmatikte 'click' gecikebilir/kaybolabilir: basıldığı anda kapat
      const close = (e) => { e.preventDefault(); e.stopPropagation(); this.toggleMap(false); };
      $('bmClose').addEventListener('pointerdown', close);
      $('bmClose').addEventListener('click', close);
      $('bigMap').addEventListener('pointerdown', (e) => { if (e.target.id === 'bigMap') this.toggleMap(false); });
      cv.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        const r = cv.getBoundingClientRect(), { size: S, k: K } = this.bm;
        const sx = e.clientX - r.left, sy = e.clientY - r.top;
        const wx = (sx - S / 2) / K, wz = (sy - S / 2) / K;
        const pin = this.game.pin;
        if (pin && Math.hypot((pin.x * K + S / 2) - sx, (pin.z * K + S / 2) - sy) < 24) this.game.setPin(null);
        else if (this.game.world.island.shore(wx, wz) > -3) this.log('Denize işaret konamaz.', 'bad');
        else this.game.setPin({ x: wx, z: wz });
        this.drawBigMap(this.game);
      });
    }
    this.drawBigMap(g);
  }

  drawBigMap(game) {
    if (!this.mapOpen) return;
    const ctx = $('bigMapCv').getContext('2d'), { size: S, dpr, k } = this.bm;
    const T = game.world.map.theme;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // deniz
    const bg = ctx.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.75);
    bg.addColorStop(0, hex(T.water?.shallow ?? 0x5fd0d8)); bg.addColorStop(1, hex(T.water?.deep ?? 0x1d6f9e));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
    ctx.save();
    ctx.translate(S / 2, S / 2); ctx.scale(k, k);
    this.#drawLand(ctx, game, k, true);
    ctx.restore();
    // bölge adları
    ctx.font = '600 11px Cinzel, Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const P = (x, z) => [S / 2 + x * k, S / 2 + z * k];
    const label = (txt, x, z, col) => { const [px, py] = P(x, z); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(txt, px, py); ctx.fillStyle = col; ctx.fillText(txt, px, py); };
    for (const z of game.world.map.zones) if (!z.arena) label(`${MONSTERS[z.type].name} · Sv.${MONSTERS[z.type].level}`, z.x, z.z + z.r + 5, '#ffcfb8');
    for (const pt of game.world.map.portals) { const d = Math.hypot(pt.x, pt.z) || 1; label(MAPS[pt.to].name, pt.x + pt.x / d * 11, pt.z + pt.z / d * 11, '#e8d6ff'); }
    label(game.world.map.base ? 'Üs' : 'Kamp', game.world.map.hub.x, game.world.map.hub.z - 4, '#f0d49a');
    this.#drawMarks(ctx, game, P, 0, Math.PI - game.player.root.rotation.y);
  }

  /* ---------- Basılı tutunca açılan yetenek kartı ---------- */
  showTip(action, el) {
    const g = this.game, p = g.player, [d0, d1] = p.dmgRange, sm = p.spellMul || 1;
    const cdMul = 1 - (p.cdr || 0), sec = (n) => `${(Math.round(n * 10) / 10).toString().replace('.', ',')} sn`;
    const dmg = (m) => `${Math.round(d0 * m * sm)}–${Math.round(d1 * m * sm)}`;
    let ic, name, type, desc, stats = [], lock = null, key = '';
    const sk = SKILLS[action];
    if (sk) {
      ic = SKILL_ICON[action]; name = sk.name; desc = sk.desc; key = sk.key;
      type = action === 'summon' ? 'Temel yetenek · Çağırma' : `Yetenek · Sv.${sk.lvl}`;
      if (p.level < sk.lvl) lock = `Sv.${sk.lvl}'de açılır`;
      if (action === 'summon') {
        const lim = g.summonLimit(), mm = g.minionMul();
        stats = [['Aynı anda', `${lim} iskelet`], ['Her kullanımda', `${SUMMON.perCast(p.level)} iskelet`],
          ['İskelet canı', Math.round(SUMMON.hp(p.level) * mm)], ['İskelet hasarı', Math.round(SUMMON.dmg(p.level) * mm)],
          ['Ömür', sec(SUMMON.life + (g.base.lifeBonus || 0))], ['Bekleme', sec(g.summonCd())]];
        desc += ' Sınırdayken en eski iskeletin yerini yenisi alır.';
      } else if (action === 'shield') stats = [['Emilen hasar', sk.absorb(p.level)], ['Süre', sec(sk.dur)], ['Bekleme', sec(sk.cd * cdMul)]];
      else if (action === 'nova') stats = [['Hasar', dmg(sk.mul)], ['Yarıçap', `${sk.radius} m`], ['Etki', 'Düşmanları geri iter'], ['Bekleme', sec(sk.cd * cdMul)]];
      else if (action === 'drain') stats = [['Toplam hasar', dmg(sk.mul * sk.ticks)], ['İyileşme', `Hasarın %${Math.round(sk.heal * 100)}`], ['Süre', sec(sk.time)], ['Menzil', `${sk.range} m`], ['Bekleme', sec(sk.cd * cdMul)]];
      else if (action === 'giant') stats = [['Ömür', sec(sk.life)], ['Sınır', 'İskelet sınırından sayılmaz'], ['Bekleme', sec(sk.cd * cdMul)]];
    } else if (action === 'potion') {
      ic = 'i-flask'; name = 'Can İksiri'; type = 'Tüketilir'; key = 'Q';
      desc = 'Anında can yeniler. Düşmanlardan düşer, görev ödülü olarak da verilir.';
      stats = [['İyileşme', `${PLAYER.potionHeal} can`], ['Elinde', g.inventory.count('potion')], ['Bekleme', sec(PLAYER.potionCd)]];
    } else if (action === 'ally') {
      const eng = g.armyEngaged();
      ic = eng ? 'i-return' : 'i-flag'; name = eng ? 'Geri Çağır' : 'Saldır Emri'; type = 'Komut · tek tuş, iki iş'; key = 'Z';
      desc = 'Dokununca iskeletlerin hedefindeki (ya da en yakın) düşmana saldırır. Onlar savaşırken tekrar dokunursan savaşı bırakıp yanına döner.';
      stats = [['Ordun', `${g.followers().length} asker`], ['Şu an', eng ? 'Saldırıyor' : 'Seni izliyor']];
    } else return;
    const tip = $('skillTip');
    tip.innerHTML = `<div class="tHead"><div class="tIc">${icon(ic)}</div><div><h4>${esc(name)}</h4><div class="tType">${type}</div></div></div>` +
      `<div class="sep"></div>${key ? `<span class="tKey">${key}</span>` : ''}<div class="tDesc">${esc(desc)}</div>` +
      `<div class="tStats">${stats.map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div>` +
      (lock ? `<div class="tLock">${icon('i-lock')}${lock}</div>` : '');
    tip.classList.remove('hidden');
    // tuşun soluna, dikeyde ortalı yerleştir
    const r = el.getBoundingClientRect(), h = tip.offsetHeight, w = tip.offsetWidth;
    tip.style.left = Math.max(8, r.left - w - 14) + 'px';
    tip.style.top = Math.min(innerHeight - h - 8, Math.max(8, r.top + r.height / 2 - h / 2)) + 'px';
  }
  hideTip() { $('skillTip').classList.add('hidden'); }

  /* ---------- Envanter paneli ---------- */
  toggleInventory(force) {
    const el = $('inventory');
    const open = force ?? el.classList.contains('hidden');
    // kapatma dokunuşunun arkadaki mini haritaya düşüp haritayı yeniden açmasını engelle
    if (open && performance.now() - (this.mapClosedAt || 0) < 450) return;
    if (!open) this.mapClosedAt = performance.now();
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

  /** Dokun = seç, sürükle = taşı (çanta↔çanta, çanta↔kuşanılan) */
  #dragSource(el, ref, onTap) {
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); e.preventDefault();
      const x0 = e.clientX, y0 = e.clientY, id = e.pointerId;
      let ghost = null, over = null;
      const setOver = (t) => { if (over === t) return; over?.classList.remove('dropOver'); over = t; over?.classList.add('dropOver'); };
      const target = (x, y) => {
        const hit = document.elementFromPoint(x, y);
        return hit?.closest('#invGrid .slot, .eqSlot') || null;
      };
      const move = (ev) => {
        if (ev.pointerId !== id) return;
        if (!ghost) {
          if (!ref || Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
          ghost = el.cloneNode(true); ghost.classList.add('dragGhost'); ghost.classList.remove('sel');
          const r = el.getBoundingClientRect(); ghost.style.width = r.width + 'px'; ghost.style.height = r.height + 'px';
          document.body.appendChild(ghost); el.classList.add('dragging');
        }
        ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
        const t = target(ev.clientX, ev.clientY);
        setOver(t && t !== el && t !== el.closest('.eqSlot') ? t : null);
      };
      const up = (ev) => {
        if (ev.pointerId !== id) return;
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        setOver(null);
        if (!ghost) { onTap(); return; }
        ghost.remove(); el.classList.remove('dragging');
        if (ev.type === 'pointerup') this.#drop(ref, target(ev.clientX, ev.clientY));
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  }

  #drop(ref, t) {
    const g = this.game, inv = g.inventory;
    if (!t) return;
    if (t.classList.contains('eqSlot')) {
      if (ref.where !== 'inv') return;
      const it = inv.slots[ref.i];
      if (!it || !isGear(it.id)) { this.log('Bu eşya kuşanılamaz.', 'bad'); return; }
      if (GEAR[it.id].slot !== t.dataset.slot) { this.log(`Bu eşya ${SLOT_NAMES[GEAR[it.id].slot]} yuvasına takılır.`, 'bad'); return; }
      g.equipFromSlot(ref.i); this.sel = null; // bilgi kartı ekipman yuvalarını örtmesin
    } else {
      const i = +t.dataset.i;
      if (ref.where === 'inv') { inv.moveSlot(ref.i, i); this.sel = null; }
      else { g.unequipTo(ref.slot, i); this.sel = null; }
    }
    this.renderInventory(g);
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
      return `<div class="slot ${gear ? 'gear' : ''} ${r} ${locked ? 'locked' : ''} ${extra}"><img src="${this.iconOf(it)}">` +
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
    $('equipSlots').querySelectorAll('.eqSlot').forEach((el) => {
      const ref = { where: 'eq', slot: el.dataset.slot };
      this.#dragSource(el.querySelector('.slot'), p.equip[ref.slot] ? ref : null, () => { this.sel = p.equip[ref.slot] ? ref : null; this.renderInventory(game); });
    });

    // Envanter ızgarası
    const grid = $('invGrid');
    grid.innerHTML = '';
    for (let i = 0; i < INV_SLOTS; i++) {
      const wrap = document.createElement('div');
      wrap.innerHTML = slotHtml(inv.slots[i], sel?.where === 'inv' && sel.i === i ? 'sel' : '', true);
      const el = wrap.firstChild;
      el.dataset.i = i;
      const ref = { where: 'inv', i };
      this.#dragSource(el, inv.slots[i] ? ref : null, () => { this.sel = inv.slots[i] ? ref : null; this.renderInventory(game); });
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
      const extra = bonusLines(it) + gemLines(it) + setLines(it, p.equip);
      if (extra) html += `<div class="sep"></div><div class="xtra">${extra}</div>`;
      // Kuşanılanla karşılaştırma
      if (sel.where === 'inv') {
        const e = gearStats(p.equip[def.slot], UPGRADE);
        const diff = [['atk', 'Hasar', 1], ['hp', 'Can', 1], ['def', 'Savunma', 1], ['crit', 'Kritik %', 100], ['cdr', 'Bekleme %', 100], ['summon', 'İskelet', 1]]
          .map(([k, n, m]) => [n, Math.round((s[k] - e[k]) * m)]).filter(([, d]) => d);
        if (diff.length) html += `<div class="cmp">${diff.map(([n, d]) => `<span class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲ +' : '▼ '}${d} ${n}</span>`).join('')}</div>`;
      }
      const err = game.canEquip(it.id);
      if (err && sel.where === 'inv') html += `<div class="bad">${esc(err)}</div>`;
      const ms = [4, 7, 9].find((m) => m > plus);
      html += `<div class="sep"></div><div class="cost">${ms ? `Demircide güçlendir: +${ms}'te ${RARITY[rarity(ms)].name.toLowerCase()} görünüm` : 'En üst seviye (+9)'}<br>Güçlendirme ve satış ada demircilerinde.</div>`;
      html += '<div class="row">';
      if (sel.where === 'inv') html += `${err ? '' : '<button class="btn" id="invEquip">Kuşan</button>'}`;
      else if (def.slot !== 'weapon') html += '<button class="btn sec" id="invUnequip">Çıkar</button>';
      html += '</div>';
      info.innerHTML = html;
      $('invEquip')?.addEventListener('click', () => { game.equipFromSlot(sel.i); this.sel = { where: 'eq', slot: def.slot }; this.renderInventory(game); });
      $('invUnequip')?.addEventListener('click', () => { game.unequip(sel.slot); this.sel = null; this.renderInventory(game); });
    }
    $('invInfoX').addEventListener('click', () => { this.sel = null; this.renderInventory(game); });
  }
}
