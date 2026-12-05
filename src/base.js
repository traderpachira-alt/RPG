// Nekromant üssü: Başlangıç Vadisi'nin ortasında, geliştirilebilir dört bina.
import * as THREE from 'three';
import { instantiate } from './assets.js';
import { BUILDINGS, BUILD_MAX, BUILD_COST, ITEMS } from './config.js';

const RES = [['coin', 'Altın'], ['bone', 'Kemik'], ['ore', 'Maden'], ['stone', 'Ruh Taşı']];

export class Base {
  constructor() {
    this.levels = { tower: 0, altar: 0, garden: 0, forge: 0 };
    this.groups = {};
    this.labels = {};
    this.world = null;
  }

  lv(k) { return this.levels[k] || 0; }
  /* ---- Etkiler ---- */
  get hpBonus() { return this.lv('tower') * 20; }
  get spellMul() { return 1 + this.lv('tower') * 0.05; }
  get minionMul() { return 1 + this.lv('altar') * 0.15; }
  get summonExtra() { return this.lv('altar') >= 3 ? 1 : 0; }
  get lifeBonus() { return this.lv('garden') * 10; }
  get summonCdCut() { return this.lv('garden'); }
  get upgradeBonus() { return this.lv('forge') * 0.05; }

  /** Görselleri dünyaya kurar (yalnızca üs haritasında) */
  build(world) {
    this.world = world;
    this.#common();
    for (const k of Object.keys(BUILDINGS)) this.#building(k);
  }

  /** Oyuncuya en yakın bina (etkileşim için) */
  nearest(pos) {
    let best = null, bd = Infinity;
    for (const [k, b] of Object.entries(BUILDINGS)) {
      const d = Math.hypot(pos.x - b.x, pos.z - b.z) - b.r;
      if (d < 2.6 && d < bd) { bd = d; best = k; }
    }
    return best;
  }

  /* ---- Sabit üs süsleri: çit, kamp ateşi, çadırlar ---- */
  #common() {
    const w = this.world;
    w.prop('campfire', 0, 0.5);
    w.fire(0, 0.15, 0.5, { light: true });
    w.prop('tent', -12, -9, 0.7);
    w.prop('tentS', 12.5, -8.5, -0.8);
    w.prop('stall', 11.5, 8, 2.6);
    w.prop('cart', 2.5, 13.2, 1.7);
    w.prop('chest', -2.6, -4.6, 0.2);
    w.prop('box', 13.6, 4.6, 0.4); w.prop('boxL', 13.4, 6.2, 0.1);
    w.prop('barrel', -13, 4.5); w.prop('barrel', -13.6, 5.6);
    w.prop('sign', 3.2, 15.5, -0.3);
    w.prop('bench', -3, 3.2, 0.2);
    // Çit (palisat): dört yönde kapı
    const R = 17;
    const stakes = [];
    for (let a = 0; a < Math.PI * 2; a += 0.122) {
      const deg = ((a * 180) / Math.PI) % 360;
      if ([0, 90, 180, 270].some((g) => Math.abs(deg - g) < 8 || Math.abs(deg - g - 360) < 8)) continue;
      stakes.push([Math.cos(a) * R, Math.sin(a) * R, -a + Math.PI / 2]);
      w.colliders.push({ x: Math.cos(a) * R, z: Math.sin(a) * R, r: 1.1, root: null, canopy: 0 });
    }
    w.instances('palisade', stakes);
    // Kapı fenerleri
    for (const g of [0, 90, 180, 270]) {
      const a = (g * Math.PI) / 180;
      for (const s of [-1, 1]) {
        const b = a + s * 0.19;
        w.prop('post', Math.cos(b) * (R + 0.6), Math.sin(b) * (R + 0.6), -b);
      }
    }
    // Kale paketinden sancaklar
    w.prop('flagL', -2.4, -11.5, 0); w.prop('flagL', 2.4, -11.5, 0);
  }

  /** Bir binanın görünümü (seviyeye göre) */
  #building(k) {
    const w = this.world, b = BUILDINGS[k], n = this.lv(k);
    if (this.groups[k]) { this.groups[k].removeFromParent(); w.removeColliders(k); w.removeFires(this.groups[k]); }
    const g = new THREE.Group();
    w.group.add(g);
    this.groups[k] = g;
    const P = (key, dx, dz, rot = 0, o = {}) => w.prop(key, b.x + dx, b.z + dz, rot, { parent: g, tag: k, ...o });
    const F = (dx, y, dz, o = {}) => w.fire(b.x + dx, y, b.z + dz, { parent: g, ...o });
    const H = 3.03; // kale katı yüksekliği
    if (k === 'tower') {
      if (!n) {
        P('tRuin', 0, 0, 0.3, { scale: 0.8 });
        P('debris', 2.2, 1.6, 1); P('debris', -2, 1.8, 2.5); P('rocksT', 2.4, -1.6, 0.5);
      } else {
        P('tBase', 0, 0, 0);
        if (n >= 2) P('tMid', 0, 0, 0, { y: H, collide: false });
        if (n >= 3) P('tMidW', 0, 0, 0, { y: H * 2, collide: false });
        if (n >= 3) { P('tTopRoof', 0, 0, 0, { y: H * 3, collide: false }); P('flag', 0, 0, 0, { y: H * 4 - 0.2, collide: false }); }
        else P('tRoof', 0, 0, 0, { y: H * n, collide: false });
        if (n >= 2) { P('basket', -2.4, 2.1); F(-2.4, 1.15, 2.1, { size: 0.6, color: 0x7dffb0 }); P('basket', 2.4, 2.1); F(2.4, 1.15, 2.1, { size: 0.6, color: 0x7dffb0 }); }
        if (n >= 3) { const l = new THREE.PointLight(0x7dffb0, 10, 16, 1.5); l.position.set(b.x, H * 2.5, b.z + 2); g.add(l); }
      }
    } else if (k === 'altar') {
      if (!n) { P('debris', 0, 0, 0.4); P('graveB', 0.9, -0.6, 2); P('debris', -1, 0.6, 2); }
      else {
        P(n >= 2 ? 'altar' : 'altarW', 0, 0, Math.PI / 2);
        P('candle', 0.2, 0.9, 0, { collide: false }); P('candle', -0.3, -0.9, 1, { collide: false });
        if (n >= 2) { P('obelisk', 1.8, 1.8); P('obelisk', 1.8, -1.8); }
        if (n >= 3) {
          P('obelisk', -1.8, 1.8); P('obelisk', -1.8, -1.8);
          P('basket', 0, 2.6); F(0, 1.15, 2.6, { size: 0.7, color: 0x9d6bff });
          P('basket', 0, -2.6); F(0, 1.15, -2.6, { size: 0.7, color: 0x9d6bff });
          const { root } = instantiate('k/tower-defense/detail-crystal.glb', 0.7, { tint: 0x9dffc8 });
          root.position.set(b.x, 1.9, b.z);
          g.add(root);
          this.crystal = root;
        } else this.crystal = null;
      }
    } else if (k === 'garden') {
      if (!n) { P('shovel', 1.6, -0.4, 0.7, { collide: false }); P('graveD', -1, 0, 0.2, { collide: false }); P('debris', 0.4, 1.4, 1, { collide: false }); }
      const graves = [[-1.5, -1.2], [0, -1.2], [1.5, -1.2], [-1.5, 1.6], [0, 1.6], [1.5, 1.6]];
      const cnt = [0, 3, 6, 6][n];
      graves.slice(0, cnt).forEach(([x, z], i) => {
        P(i % 2 ? 'graveD' : 'graveBo', x, z, 0, { collide: false });
        P(['graveDec', 'grave', 'graveR', 'graveXL'][i % 4], x, z - 0.9, Math.PI, { collide: true });
      });
      if (n >= 2) { for (const x of [-2.6, 0, 2.6]) P(x ? 'ironF' : 'gateI', x, 3.4, 0, { collide: false }); P('lanternC', -2.9, -2.6); P('lanternC', 2.9, -2.6); }
      if (n >= 3) { P('cryptS', 0, -4.3, 0); P('cryptSR', 0, -4.3, 0, { y: 2.37, collide: false }); P('post2', 3.4, 0.6); }
    } else if (k === 'forge') {
      if (!n) { P('debris', 0, 0, 0.4); P('box', 0.9, 0.6, 0.6); P('debris', -1, -0.8, 2); }
      else {
        P('anvil', 0, 0, -Math.PI / 2);
        P('barrel', 1.4, 1.4); P('logStack', -1.6, 1.4, 0.3);
        if (n >= 2) { P('campfire', 1.6, -1.6); F(1.6, 0.15, -1.6, { size: 0.7 }); P('box', -1.6, -1.6, 0.2); }
        if (n >= 3) { P('dBanner', 2.8, 0, -Math.PI / 2); P('chest', -0.4, -2.6, Math.PI); P('dBarrel', 2.6, 2.4); }
      }
    }
    // Ad etiketi
    const label = makeLabel(`${b.name} · Sv.${n}`, n ? '#d9c3ff' : '#c9bfa8');
    label.position.set(b.x, k === 'tower' ? (n ? H * n + 6.4 : 4.2) : 3.3, b.z);
    g.add(label);
    g.updateMatrixWorld(true);
  }

  update(dt) {
    if (this.crystal) { this.crystal.rotation.y += dt * 1.5; this.crystal.position.y = 1.9 + Math.sin(performance.now() / 500) * 0.12; }
  }

  /* ---- Geliştirme ---- */
  cost(k) { const n = this.lv(k); return n >= BUILD_MAX ? null : BUILD_COST(n + 1); }

  /** @returns hata metni ya da null */
  check(k, game) {
    const c = this.cost(k);
    if (!c) return 'En üst seviyede';
    if (game.player.level < c.req) return `Seviye ${c.req} gerekli`;
    const inv = game.inventory;
    for (const [id, nm] of RES) if (inv.count(id) < c[id]) return `${nm} yetersiz`;
    return null;
  }

  upgrade(k, game) {
    const err = this.check(k, game);
    if (err) { game.ui.log(err, 'bad'); return false; }
    const c = this.cost(k);
    for (const [id] of RES) game.inventory.remove(id, c[id]);
    this.levels[k]++;
    if (this.world) {
      this.#building(k);
      const b = BUILDINGS[k];
      game.world.emit(new THREE.Vector3(b.x, 0.5, b.z), { color: 0x9dffc8, count: 60, speed: 3, up: 5, gravity: -3, life: 1.4, size: 0.35, spread: 2 });
    }
    game.ui.log(`${BUILDINGS[k].name} Sv.${this.levels[k]} oldu!`, 'good');
    game.onBaseChanged(k);
    return true;
  }

  /* ---- Panel ---- */
  renderPanel(game, focus) {
    const el = document.getElementById('baseBody');
    const inv = game.inventory;
    el.innerHTML = Object.entries(BUILDINGS).map(([k, b]) => {
      const n = this.lv(k), c = this.cost(k), err = this.check(k, game);
      const cost = c ? RES.filter(([id]) => c[id]).map(([id, nm]) => `<span class="${inv.count(id) >= c[id] ? '' : 'no'}">${c[id]} ${nm}</span>`).join(' · ') +
        (c.req > 1 ? ` · <span class="${game.player.level >= c.req ? '' : 'no'}">Sv.${c.req}</span>` : '') : 'Tamamlandı';
      return `<div class="bRow ${k === focus ? 'focus' : ''}">
        <div class="bIcon"><svg class="ic"><use href="#${B_ICON[k]}"/></svg></div>
        <div class="bInfo"><div class="bName">${b.name} <span class="pips">${Array.from({ length: BUILD_MAX }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span></div>
          <div class="bEff">${b.effect(n)}</div>
          ${c ? `<div class="bNext">Sonraki: ${b.effect(n + 1)}</div>` : ''}
          <div class="bCost">${cost}</div></div>
        <button class="bUp" data-k="${k}" ${err ? 'disabled' : ''}>${c ? (n ? 'Geliştir' : 'İnşa Et') : '✓'}</button>
      </div>`;
    }).join('') + `<div class="bRes">Elinde: <b>${inv.gold}</b> Altın · <b>${inv.count('bone')}</b> Kemik · <b>${inv.count('ore')}</b> Maden · <b>${inv.count('stone')}</b> ${ITEMS.stone.name}</div>`;
    el.querySelectorAll('.bUp').forEach((btn) => btn.addEventListener('click', () => {
      if (this.upgrade(btn.dataset.k, game)) this.renderPanel(game, btn.dataset.k);
    }));
  }
}

/** Dünyada asılı yazı etiketi */
const B_ICON = { tower: 'i-tower', altar: 'i-altar', garden: 'i-grave', forge: 'i-hammer' };

export function makeLabel(text, color = '#fff', scale = 1) {
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  ctx.font = '700 30px Cinzel, Georgia, serif';
  const w = Math.ceil(ctx.measureText(text).width) + 28;
  cv.width = w; cv.height = 46;
  ctx.font = '700 30px Cinzel, Georgia, serif';
  ctx.fillStyle = 'rgba(16,11,7,0.7)';
  ctx.beginPath(); ctx.roundRect(0, 0, w, 46, 12); ctx.fill();
  ctx.fillStyle = color; ctx.textBaseline = 'middle';
  ctx.fillText(text, 14, 24);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true, fog: false }));
  sp.scale.set((w / 46) * 0.62 * scale, 0.62 * scale, 1);
  sp.renderOrder = 5;
  return sp;
}
