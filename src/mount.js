// Binek: Kemik Küheylan. Sv.8'de Lanetli Mezarlık kampındaki Ölü Ahırı'nda açılan ayin görevi.
// Parçalar toplanır, ayinle at diriltilir; sonra (H) ile binilir. Saldırınca ya da büyü yapınca iner.
import * as THREE from 'three';
import { ITEMS } from './config.js';
import { makeLabel } from './base.js';
import { glowTex, boneMat } from './necro.js';

const $ = (id) => document.getElementById(id);

export const MOUNT = {
  lvl: 8, speed: 1.6, map: 'mezar', stable: { x: -12, z: 70 },
  need: { horsebone: 6, mane: 1, bone: 40, coin: 300 },
  rideY: 0.74, // oyuncu modelinin eyerdeki yüksekliği
};

const darkBone = new THREE.MeshLambertMaterial({ color: 0x9c927c });
const flameMat = new THREE.MeshBasicMaterial({ color: 0x6dffb0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
const clothMat = new THREE.MeshLambertMaterial({ color: 0x3a1f4f });
const trimMat = new THREE.MeshLambertMaterial({ color: 0xc9a45a });

const box = (w, h, d, mat = boneMat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
const cyl = (r1, r2, h, mat = boneMat, seg = 6) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat);

/** Prosedürel iskelet at. İleri yönü +Z. legs: animasyon için kalça pivotları */
export function buildHorse({ alive = true } = {}) {
  const g = new THREE.Group();
  const bm = alive ? boneMat : darkBone;
  // omurga
  const spine = cyl(0.07, 0.07, 1.5, bm); spine.rotation.x = Math.PI / 2; spine.position.set(0, 1.12, 0); g.add(spine);
  for (let i = 0; i < 8; i++) { const v = box(0.06, 0.12, 0.08, bm); v.position.set(0, 1.2, -0.7 + i * 0.2); g.add(v); }
  // kaburga kafesi
  for (let i = 0; i < 5; i++) {
    const r = 0.34 - Math.abs(i - 2) * 0.03;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 5, 12, Math.PI * 1.25), bm);
    rib.rotation.set(0, Math.PI / 2, Math.PI * 0.62);
    rib.position.set(0, 1.12 - r * 0.15, 0.32 - i * 0.16);
    g.add(rib);
  }
  const sternum = box(0.08, 0.05, 0.6, bm); sternum.position.set(0, 0.78, 0.05); g.add(sternum);
  // leğen
  const pelvis = box(0.42, 0.2, 0.3, bm); pelvis.position.set(0, 1.08, -0.62); g.add(pelvis);
  // boyun + kafa
  const neck = new THREE.Group(); neck.position.set(0, 1.18, 0.66); neck.rotation.x = 0.7; g.add(neck);
  for (let i = 0; i < 5; i++) { const v = box(0.15, 0.13, 0.15, bm); v.position.set(0, 0.08 + i * 0.13, 0); neck.add(v); }
  const head = new THREE.Group(); head.position.set(0, 0.7, 0.04); head.rotation.x = -0.2; neck.add(head);
  const skull = box(0.27, 0.28, 0.34, bm); skull.position.set(0, 0.05, -0.02); head.add(skull);
  const snout = box(0.19, 0.17, 0.42, bm); snout.position.set(0, -0.02, 0.28); head.add(snout);
  const jaw = box(0.12, 0.05, 0.4, bm); jaw.position.set(0, -0.11, 0.18); jaw.rotation.x = 0.12; head.add(jaw);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), bm); ear.position.set(s * 0.08, 0.22, -0.1); ear.rotation.x = -0.4; head.add(ear);
    const sock = box(0.05, 0.07, 0.07, new THREE.MeshBasicMaterial({ color: 0x111111 })); sock.position.set(s * 0.1, 0.08, 0.06); head.add(sock);
  }
  g.userData.eyes = [];
  if (alive) {
    for (const s of [-1, 1]) {
      const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0x7dffb8, blending: THREE.AdditiveBlending, depthWrite: false }));
      e.scale.setScalar(0.22); e.position.set(s * 0.11, 0.08, 0.1); head.add(e); g.userData.eyes.push(e);
    }
    // ruh alevi yele + kuyruk
    g.userData.flames = [];
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 5), flameMat); f.position.set(0, 0.12 + i * 0.11, -0.09); f.rotation.x = -0.6; neck.add(f); g.userData.flames.push(f);
    }
    const tail = new THREE.Group(); tail.position.set(0, 1.12, -0.8); tail.rotation.x = -2.3; g.add(tail);
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.08 - i * 0.012, 0.32, 5), flameMat); f.position.y = 0.1 + i * 0.15; tail.add(f); g.userData.flames.push(f); }
    // eyer: mor örtü + altın kenar
    const cloth = box(0.6, 0.05, 0.62, clothMat); cloth.position.set(0, 1.25, -0.08); g.add(cloth);
    for (const s of [-1, 1]) { const side = box(0.04, 0.34, 0.6, clothMat); side.position.set(s * 0.31, 1.1, -0.08); g.add(side); const t = box(0.045, 0.04, 0.62, trimMat); t.position.set(s * 0.32, 0.94, -0.08); g.add(t); }
    const saddle = box(0.36, 0.1, 0.4, new THREE.MeshLambertMaterial({ color: 0x2a1a12 })); saddle.position.set(0, 1.31, -0.1); g.add(saddle);
    const horn = cyl(0.03, 0.03, 0.12, trimMat); horn.position.set(0, 1.4, 0.1); g.add(horn);
  }
  // bacaklar: kalça pivotu → üst kemik → diz pivotu → alt kemik → toynak
  const legs = [];
  for (const [x, z] of [[-0.17, 0.5], [0.17, 0.5], [-0.17, -0.6], [0.17, -0.6]]) {
    const hip = new THREE.Group(); hip.position.set(x, 1.05, z); g.add(hip);
    const up = cyl(0.11, 0.07, 0.5, bm); up.position.y = -0.25; hip.add(up);
    const knee = new THREE.Group(); knee.position.y = -0.5; hip.add(knee);
    const kj = box(0.14, 0.12, 0.14, bm); knee.add(kj);
    const lo = cyl(0.065, 0.05, 0.48, bm); lo.position.y = -0.24; knee.add(lo);
    const hoof = box(0.16, 0.09, 0.18, darkBone); hoof.position.set(0, -0.5, 0.02); knee.add(hoof);
    legs.push({ hip, knee, front: z > 0 });
  }
  // kürek kemikleri
  for (const s of [-1, 1]) { const sc = box(0.05, 0.4, 0.22, bm); sc.position.set(s * 0.3, 1.0, 0.42); sc.rotation.x = 0.35; g.add(sc); }
  g.userData.legs = legs;
  g.scale.setScalar(1.12);
  g.userData.neck = neck;
  g.traverse((o) => { if (o.isMesh && o.material !== flameMat) o.castShadow = true; });
  return g;
}

/** Yürüyüş animasyonu (sp: 0 dur, 1 dörtnala) */
export function animateHorse(h, t, sp, dt) {
  const u = h.userData;
  u.ph = (u.ph || 0) + dt * (2 + sp * 9);
  const ph = u.ph;
  u.legs.forEach((l, i) => {
    const o = [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5][i];
    const s = Math.sin(ph + o);
    l.hip.rotation.x = s * 0.55 * sp;
    l.knee.rotation.x = (l.front ? 1 : -1) * Math.max(0, Math.cos(ph + o)) * 0.7 * sp;
  });
  u.neck.rotation.x = 0.7 + Math.sin(ph * 2) * 0.06 * sp + Math.sin(t * 1.5) * 0.03;
  h.userData.bob = Math.abs(Math.sin(ph)) * 0.07 * sp;
  for (const f of u.flames || []) { f.scale.y = 0.8 + Math.sin(t * 14 + f.id) * 0.25; f.scale.x = f.scale.z = 1 + Math.sin(t * 9 + f.id * 2) * 0.15; }
  for (const e of u.eyes) e.material.opacity = 0.8 + Math.sin(t * 5) * 0.2;
}

export class Mount {
  constructor(game) {
    this.game = game;
    this.state = 0; // 0: görev yok · 1: parçalar toplanıyor · 2: at sahipli
    this.horse = null;
    this.mounted = false;
    this.stable = null;
    this.t = 0;
  }

  get owned() { return this.state === 2; }

  serialize() { return { s: this.state, on: this.mounted }; }
  load(d) { this.state = d?.s | 0; this.wantRide = !!d?.on; }

  /** Ölü Ahırı: sadece Lanetli Mezarlık kampında */
  spawn(world, mapId) {
    this.stable = null;
    if (mapId !== MOUNT.map) return;
    const { x, z } = MOUNT.stable;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.1, 40), new THREE.MeshBasicMaterial({ color: 0x5dffa0, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.05, z); world.add(ring);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40), new THREE.MeshBasicMaterial({ color: 0x0b1a12, transparent: true, opacity: 0.55, depthWrite: false }));
    inner.rotation.x = -Math.PI / 2; inner.position.set(x, 0.04, z); world.add(inner);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      world.prop('candle', x + Math.cos(a) * 2.4, z + Math.sin(a) * 2.4, 0);
    }
    // Sahipsizken ahırda yatan solgun at iskeleti
    const statue = buildHorse({ alive: false });
    statue.position.set(x, 0, z); statue.rotation.y = 0.9;
    world.add(statue);
    this.statue = statue;
    statue.visible = !this.owned;
    const l = makeLabel('☠ Ölü Ahırı', '#a8ffcf', 0.8);
    l.position.set(x, 2.6, z); world.add(l);
    this.stable = { x, z, ring };
  }

  nearStable(p) { return this.stable && Math.hypot(p.x - this.stable.x, p.z - this.stable.z) < 3.4; }
  get label() { return this.owned ? 'Ölü Ahırı' : this.state === 1 && this.ready ? 'Ayin hazır!' : 'Ölü Ahırı'; }
  get ready() { const inv = this.game.inventory; return Object.entries(MOUNT.need).every(([id, n]) => inv.count(id) >= n); }

  /** Kamp panelinin içeriği */
  render(body, title) {
    const g = this.game, inv = g.inventory, lvl = g.player.level;
    title.textContent = 'Ölü Ahırı';
    const need = Object.entries(MOUNT.need).map(([id, n]) => {
      const c = inv.count(id), ok = c >= n;
      return `<div class="cpRow ${ok ? 'done' : ''}"><img class="cpIc" src="${g.icons[id]}"><div class="cpInfo"><b>${ITEMS[id].name}</b><span>${ITEMS[id].desc}</span></div><span class="cpProg">${Math.min(c, n)}/${n}</span></div>`;
    }).join('');
    let html;
    if (this.owned) {
      html = `<p class="cpNote"><b>Kemik Küheylan</b> artık sana bağlı. Binmek ya da inmek için sağ üstteki at düğmesine ya da <b>H</b> tuşuna bas.<br>Binekteyken %${Math.round((MOUNT.speed - 1) * 100)} daha hızlı koşarsın; saldırınca ya da büyü yapınca otomatik inersin.</p>`;
    } else if (lvl < MOUNT.lvl) {
      html = `<p class="cpNote">Ahırın ortasında, yıllar önce ölmüş bir savaş atının iskeleti yatıyor. Kemikleri hâlâ ruh fısıltısıyla titriyor…<br><br>Bu ayini yönetecek güce henüz sahip değilsin. <b>Sv.${MOUNT.lvl}</b>'de geri gel.</p>`;
    } else if (this.state === 0) {
      html = `<p class="cpNote">Ahırın ortasında bir savaş atının iskeleti yatıyor. Ama kemiklerinin bir kısmı mezarlığa dağılmış.<br><br><b>Kemik Küheylan</b> görevini al: Lanetli Mezarlık yaratıklarından <b>Küheylan Kemiği</b> topla, bir elitten, patrondan ya da Lanetli Dikilitaştan <b>Gölge Yelesi</b> düşür, sonra ayini burada yap.</p>
        <div class="cpFoot"><button class="btn" id="mtStart">Görevi al</button></div>`;
    } else {
      html = `<p class="cpNote">Parçaları topla ve ayini başlat. Diriltilen at sonsuza dek senin olur.</p><div class="cpList">${need}</div>
        <div class="cpFoot"><button class="btn" id="mtRitual" ${this.ready ? '' : 'disabled'}>☠ Ayini başlat</button></div>`;
    }
    body.innerHTML = html;
    $('mtStart')?.addEventListener('click', () => { this.state = 1; g.ui.banner('Yeni Görev', 'Kemik Küheylan', 'soul'); g.save(); g.camp.render(); });
    $('mtRitual')?.addEventListener('click', () => this.ritual());
  }

  ritual() {
    const g = this.game, inv = g.inventory;
    if (!this.ready || this.owned) return;
    for (const [id, n] of Object.entries(MOUNT.need)) inv.remove(id, n);
    this.state = 2;
    if (this.statue) this.statue.visible = false;
    const { x, z } = this.stable;
    for (let i = 0; i < 3; i++) setTimeout(() => g.world.emit(new THREE.Vector3(x, 0.6 + i * 0.5, z), { color: 0x6dffb0, count: 40, speed: 3.5, up: 4, gravity: -2, life: 1.2, size: 0.35, spread: 1.4 }), i * 220);
    g.ui.banner('Kemik Küheylan', 'Ölü at dirildi! Binmek için H', 'soul');
    navigator.vibrate?.([30, 60, 30, 60, 120]);
    g.camp.close();
    this.ride(true);
    g.save();
  }

  /** Bin / in */
  ride(on) {
    const g = this.game, p = g.player;
    if (on && (!this.owned || p.dead || g.dungeon.active)) {
      if (on && g.dungeon.active) g.ui.log('Zindanda binek kullanılamaz.', 'bad');
      return;
    }
    if (on === this.mounted) return;
    if (!this.horse) this.horse = buildHorse();
    this.mounted = on;
    p.mounted = on;
    if (on) {
      p.root.add(this.horse);
      p.model.position.y = MOUNT.rideY;
      p.play('ride', 0.1);
      g.world.emit(p.pos.clone().setY(0.6), { color: 0x6dffb0, count: 22, speed: 2.5, up: 2, gravity: -2, life: 0.8, size: 0.3, spread: 0.8 });
    } else {
      p.root.remove(this.horse);
      p.model.position.y = 0;
      p.play('idle', 0.1);
    }
    $('btnMount')?.classList.toggle('on', on);
  }
  toggle() {
    if (!this.owned) { this.game.ui.log(`Binek yok. Sv.${MOUNT.lvl}'den itibaren Lanetli Mezarlık'taki Ölü Ahırı'nı ziyaret et.`, 'bad'); return; }
    this.ride(!this.mounted);
  }

  update(dt) {
    this.t += dt;
    const p = this.game.player;
    $('btnMount')?.classList.toggle('hidden', !this.owned);
    if (this.stable) this.stable.ring.material.opacity = 0.35 + Math.sin(this.t * 2) * 0.12;
    if (this.wantRide && this.owned && !this.game.dungeon.active) { this.wantRide = false; this.ride(true); }
    if (this.mounted && (p.dead || p.atkLock > 0 || p.rollTimer > 0)) this.ride(false);
    if (!this.mounted) return;
    animateHorse(this.horse, this.t, p.moving ? 1 : 0.05, dt);
    p.model.position.y = MOUNT.rideY + this.horse.userData.bob;
  }

  /** Yaratık ölünce görev parçaları */
  onKill(m) {
    if (this.state !== 1) return;
    const g = this.game, inv = g.inventory;
    const pos = m.pos.clone().add(new THREE.Vector3(0.5, 0, -0.4));
    if (g.mapId === MOUNT.map && !m.def.static && inv.count('horsebone') < MOUNT.need.horsebone && Math.random() < 0.25) g.dropItem('horsebone', 1, pos);
    else if ((m.def.boss || m.def.static || (m.affix && Math.random() < 0.35)) && inv.count('mane') < 1) g.dropItem('mane', 1, pos);
  }
}
