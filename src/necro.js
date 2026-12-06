// Nekromant: Kenney Graveyard vampir modeli üzerine kurulmuş karakter tasarımı.
// Palet dokusu yeniden boyanır (cübbe renkleri), kafaya kapüşon + parlayan gözler,
// eline iskelet kafatası taşıyan asa takılır.
import * as THREE from 'three';
import { instantiate, registerRecolor, applyRecolor } from './assets.js';

export const NECRO_MODEL = 'k/graveyard/character-vampire.glb';
const SKULL_MODEL = 'k/graveyard/character-skeleton.glb';

/*
 * Kenney Graveyard paletinde (512×512) vampirin kullandığı sütunlar (x pikseli):
 *   160-191 kırmızı: pelerin, yaka, gözler   224-255 ten
 *   288-319 koyu gri: ceket, saç             480-511 açık gri: pantolon
 *    96-127 turuncu-kahve: ayakkabı, kemer
 */
const col = (x, a) => x >= a && x < a + 32;

/** Cübbe renk şemaları: pelerin (cape), ceket (coat), pantolon (pants), kapüşon (hood/trim) */
export const ROBES = {
  novice: { cape: [0.76, 0.42, 0.5], coat: [0.74, 0.16, 0.85], pants: [0.74, 0.14, 0.2], hood: 0x3a2353, trim: 0x553280, eye: 0x7dffb0 },
  shadow: { cape: [0.47, 0.5, 0.36], coat: [0.5, 0.06, 0.6], pants: [0.5, 0.08, 0.14], hood: 0x15211f, trim: 0x22594a, eye: 0x9dfff0 },
  blood:  { cape: [0.985, 0.66, 0.42], coat: [0.0, 0.1, 0.62], pants: [0.98, 0.18, 0.13], hood: 0x26100f, trim: 0x8c6a22, eye: 0xff5a4a },
  abyss:  { cape: [0.64, 0.6, 0.4], coat: [0.66, 0.2, 0.55], pants: [0.66, 0.2, 0.14], hood: 0x101634, trim: 0x3a5adf, eye: 0x7aa6ff },
  king:   { cape: [0.78, 0.35, 0.5], coat: [0.12, 0.35, 0.8], pants: [0.78, 0.2, 0.14], hood: 0x1a1024, trim: 0xd9b45a, eye: 0xd99bff },
};

for (const [key, r] of Object.entries(ROBES)) {
  registerRecolor('robe_' + key, (x, y, hsl) => {
    if (y < 256) return false;
    if (col(x, 160)) { hsl.h = r.cape[0]; hsl.s = r.cape[1]; hsl.l = r.cape[2] * (hsl.l / 0.57); return true; }
    if (col(x, 224)) { hsl.h = 0.3; hsl.s = 0.1; hsl.l = Math.min(0.86, hsl.l * 1.02); return true; } // solgun ten
    if (col(x, 288)) { hsl.h = r.coat[0]; hsl.s = r.coat[1]; hsl.l *= r.coat[2]; return true; }
    if (col(x, 480)) { hsl.h = r.pants[0]; hsl.s = r.pants[1]; hsl.l = r.pants[2] + (hsl.l - 0.7) * 0.3; return true; }
    if (col(x, 96)) { hsl.h = 0.07; hsl.s = 0.18; hsl.l *= 0.42; return true; } // koyu deri çizme
    return false;
  });
}

/** Kafaya kapüşon ve parlayan gözler ekler. head: limbFrame sonucu {frame, box} */
export function dressHead(head) {
  const b = head.box, W = b.max.x - b.min.x, H = b.max.y - b.min.y, D = b.max.z - b.min.z;
  const c = b.getCenter(new THREE.Vector3());
  const hoodMat = new THREE.MeshLambertMaterial({ color: ROBES.novice.hood });
  const trimMat = new THREE.MeshLambertMaterial({ color: ROBES.novice.trim });
  const g = new THREE.Group();
  const box = (w, h, d, x, y, z, m = hoodMat) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z); mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  const t = 0.075 * W; // kumaş kalınlığı
  const top = b.max.y - t * 0.6; // taç doğrudan kafanın üstüne oturur
  // Kapüşon kutusu yerine: başın arkasında yelpaze gibi açılan yüksek nekromant yakası.
  // Sivri, incelen paneller (4 kenarlı koni) kafanın arkasında yarım daire çizer, uçları dışa yatar.
  const R = Math.max(W, D) * 0.5;
  const blade = new THREE.ConeGeometry(1, 1, 4, 1);
  blade.rotateY(Math.PI / 4); blade.translate(0, 0.5, 0);
  const N = 7;
  for (let i = 0; i < N; i++) {
    const a = -1.75 + (i / (N - 1)) * 3.5; // 0 = tam arka
    const k = 1 - Math.abs(a) / 1.75;     // ortadakiler en uzun
    const pv = new THREE.Group();
    pv.position.set(c.x + Math.sin(a) * R, b.min.y + H * 0.08, c.z - Math.cos(a) * R * 0.9);
    pv.rotation.y = -a;
    const h = H * (0.75 + k * 0.75), w = W * (0.2 + k * 0.08);
    const m = new THREE.Mesh(blade, hoodMat);
    m.scale.set(w, h, t * 2.4);
    m.rotation.x = -0.32 - (1 - k) * 0.25;
    m.castShadow = true;
    pv.add(m);
    // panel ortasında süs şeridi
    const s2 = new THREE.Mesh(blade, trimMat);
    s2.scale.set(w * 0.32, h * 0.92, t * 2.6);
    s2.rotation.x = m.rotation.x; s2.position.z = t * 0.12;
    pv.add(s2);
    g.add(pv);
  }
  // Boyunda yuvarlak, kat kat yaka (kutu yerine 10 köşeli halka)
  for (let j = 0; j < 2; j++) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(R * (0.92 - j * 0.1), R * (1.08 - j * 0.1), t * 1.2, 10), j ? trimMat : hoodMat);
    col.position.set(c.x, b.min.y - t * (1.5 - j * 0.9), c.z - t * 0.3);
    col.scale.z = D / W;
    col.castShadow = true;
    g.add(col);
  }
  // Gözler: yüzün önünde küçük parlayan kutular + hale
  const eyeMat = new THREE.MeshBasicMaterial({ color: ROBES.novice.eye });
  const haloMat = new THREE.SpriteMaterial({ color: ROBES.novice.eye, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, map: glowTex() });
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(W * 0.16, H * 0.09, t * 0.4), eyeMat);
    e.position.set(c.x + sx * W * 0.2, b.min.y + H * EYE_Y, b.max.z + t * 0.1);
    g.add(e);
    const halo = new THREE.Sprite(haloMat);
    halo.scale.setScalar(W * 0.45);
    halo.position.copy(e.position).z += t * 0.4;
    g.add(halo);
    eyes.push(e);
  }
  // Kemik taç: kapüşonun üstünde bant + sivri kemikler, önde küçük kafatası ve ruh taşı
  const crown = new THREE.Group();
  const cy = top + t * 0.9, cw = W * 0.98, cd = D * 0.92;
  for (const [w, d, x, z] of [[cw, t, 0, cd / 2], [cw, t, 0, -cd / 2], [t, cd, cw / 2, 0], [t, cd, -cw / 2, 0]]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(w, t * 1.3, d), crownMat);
    band.position.set(c.x + x, cy, c.z - t * 0.3 + z); crown.add(band);
  }
  const spikes = [[0, 0.5, 0.62], [-0.3, 0.5, 0.36], [0.3, 0.5, 0.36], [-0.5, 0.05, 0.3], [0.5, 0.05, 0.3], [-0.3, -0.5, 0.26], [0.3, -0.5, 0.26]];
  for (const [fx, fz, len] of spikes) {
    const b = bone(W * len, t * 0.75, crownMat);
    b.position.set(c.x + fx * cw, cy + t * 0.5, c.z - t * 0.3 + fz * cd);
    b.rotation.set(fz * 0.35, 0, -fx * 0.45);
    crown.add(b);
  }
  const sk = skullMesh(W * 0.3);
  sk.position.set(c.x, cy - t * 0.2, c.z - t * 0.3 + cd / 2 + t * 0.4);
  crown.add(sk);
  const gemMat = new THREE.MeshBasicMaterial({ color: ROBES.novice.eye });
  const gem = new THREE.Mesh(new THREE.BoxGeometry(W * 0.1, W * 0.1, W * 0.1), gemMat);
  gem.rotation.set(Math.PI / 4, 0, Math.PI / 4);
  gem.position.set(c.x, cy + W * 0.4, c.z - t * 0.3 + cd / 2 + t * 0.2);
  crown.add(gem);
  crown.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.add(crown);
  head.frame.add(g);
  return { group: g, hoodMat, trimMat, eyeMat, haloMat, crown, gem, gemMat, halos: g.children.filter((o) => o.isSprite) };
}
export let EYE_Y = 0.42; // gözlerin kafa yüksekliğine oranı

let _glow = null;
export function glowTex() {
  if (_glow) return _glow;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const ctx = cv.getContext('2d');
  const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64);
  _glow = new THREE.CanvasTexture(cv);
  return _glow;
}

const crownMat = new THREE.MeshLambertMaterial({ color: 0xe6dcc2 });
export const boneMat = new THREE.MeshLambertMaterial({ color: 0xe9e2cf });

/** Kemik: gövde + iki uçta boğum. Y ekseni boyunca, tabanı orijinde */
export function bone(len, th, mat = boneMat) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(th, len, th), mat); shaft.position.y = len / 2;
  const k1 = new THREE.Mesh(new THREE.BoxGeometry(th * 2, th * 1.2, th * 1.5), mat); k1.position.y = th * 0.4;
  const k2 = k1.clone(); k2.position.y = len - th * 0.4;
  g.add(shaft, k1, k2);
  return g;
}

const mkBone = (...a) => bone(...a);

/** İskelet modelinin kafasından küçük kafatası (asa, taç, omuzluk). size: en büyük boyut */
export function skullMesh(size, tint = null) {
  const { root } = instantiate(SKULL_MODEL, 1, { measure: 'height', tint });
  const head = root.getObjectByName('head');
  const out = new THREE.Group();
  if (!head) return out;
  const mesh = head.clone(false);
  mesh.position.set(0, 0, 0); mesh.rotation.set(0, 0, 0); mesh.scale.set(1, 1, 1);
  mesh.geometry.computeBoundingBox();
  const bb = mesh.geometry.boundingBox, sz = bb.getSize(new THREE.Vector3());
  const k = size / Math.max(sz.x, sz.y, sz.z);
  mesh.scale.setScalar(k);
  const cc = bb.getCenter(new THREE.Vector3());
  mesh.position.set(-cc.x * k, -bb.min.y * k, -cc.z * k);
  out.add(mesh);
  return out;
}

/**
 * Gövdeye kemik detayları: göğüste kaburga + iman tahtası, omuzlarda kemik omuzluk.
 * Kademeli parçalar (tier2 omuz kafatasları, tier3 sırtta dönen kemik halesi) gizli başlar.
 */
export function dressBody(torso, arms) {
  const out = { tier2: [], tier3: [], glow: [] };
  if (torso) {
    const b = torso.box, TW = b.max.x - b.min.x, TH = b.max.y - b.min.y, c = b.getCenter(new THREE.Vector3());
    const th = TW * 0.07, z = b.max.z + th * 0.55;
    const g = new THREE.Group();
    const sternum = bone(TH * 0.62, th);
    sternum.position.set(c.x, b.min.y + TH * 0.28, z);
    g.add(sternum);
    for (let i = 0; i < 3; i++) {
      for (const sx of [-1, 1]) {
        const rib = bone(TW * (0.34 - i * 0.04), th * 0.85);
        rib.position.set(c.x + sx * th * 0.6, b.min.y + TH * (0.78 - i * 0.17), z);
        rib.rotation.z = -sx * (Math.PI / 2 + 0.28);
        g.add(rib);
      }
    }
    // kemik kemer tokası
    const buckle = skullMesh(TW * 0.22);
    buckle.position.set(c.x, b.min.y + TH * 0.04, z + th * 0.3);
    g.add(buckle);
    // sırtta dönen kemik halesi (+9)
    const halo = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const bn = bone(TW * 0.32, th * 0.9, boneMat);
      const a = (i / 8) * Math.PI * 2;
      bn.position.set(Math.cos(a) * TW * 0.72, Math.sin(a) * TW * 0.72, 0);
      bn.rotation.z = a - Math.PI / 2;
      halo.add(bn);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(TW * 0.72, th * 0.35, 6, 32), new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.add(ring);
    halo.position.set(c.x, b.max.y + TH * 0.15, b.min.z - TW * 0.45);
    halo.visible = false;
    g.add(halo);
    out.tier3.push(halo); out.halo = halo; out.haloRing = ring;
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    torso.frame.add(g);
  }
  // Omuzlar: +7'de kafatası ve kemik dikenleri
  for (const [arm, side] of arms) {
    if (!arm) continue;
    const b = arm.box, AW = b.max.x - b.min.x, c = b.getCenter(new THREE.Vector3());
    const th = AW * 0.16, g = new THREE.Group();
    const big = new THREE.Group();
    const sk = skullMesh(AW * 0.62);
    sk.position.set(c.x + side * AW * 0.1, b.max.y + th * 0.3, c.z);
    sk.rotation.y = side * Math.PI / 2;
    big.add(sk);
    for (let i = 0; i < 3; i++) {
      const sp = bone(AW * 0.45, th * 0.6);
      sp.position.set(c.x + side * AW * 0.3, b.max.y + th * 0.4, c.z + (i - 1) * AW * 0.4);
      sp.rotation.z = -side * (0.25 + i * 0.12);
      sp.rotation.x = (i - 1) * 0.35;
      big.add(sp);
    }
    big.visible = false;
    g.add(big);
    out.tier2.push(big);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    arm.frame.add(g);
  }
  return out;
}

/** Cübbeyi değiştirir: doku renkleri + kapüşon + göz rengi */
export function setRobe(player, robeKey, plus = 0) {
  const r = ROBES[robeKey] || ROBES.novice;
  const tier = plus >= 9 ? 3 : plus >= 7 ? 2 : plus >= 4 ? 1 : 0;
  applyRecolor(player.model, 'robe_' + robeKey);
  const d = player.dress;
  if (d) {
    d.hoodMat.color.setHex(r.hood);
    d.trimMat.color.setHex(r.trim);
    // +4: süsler ve taç taşı parlar
    d.trimMat.emissive.setHex(tier >= 1 ? r.eye : 0x000000).multiplyScalar(tier >= 1 ? 0.35 + tier * 0.12 : 0);
    d.eyeMat.color.setHex(r.eye);
    d.haloMat.color.setHex(r.eye);
    d.haloMat.opacity = 0.55 + tier * 0.12;
    for (const h of d.halos) h.scale.setScalar(h.userData.s0 ??= h.scale.x).multiplyScalar(1 + tier * 0.25);
    d.gemMat.color.setHex(r.eye);
    d.gem.scale.setScalar(1 + tier * 0.35);
    // +9: taç altın gibi parlar
    crownMat.emissive.setHex(tier >= 3 ? 0x8a6a10 : tier >= 2 ? 0x2a2418 : 0x000000);
  }
  const b = player.bones;
  if (b) {
    for (const o of b.tier2) o.visible = tier >= 2;
    for (const o of b.tier3) o.visible = tier >= 3;
    if (b.haloRing) b.haloRing.material.color.setHex(r.eye);
  }
  boneMat.emissive.setHex(tier >= 3 ? r.eye : 0x000000).multiplyScalar(tier >= 3 ? 0.12 : 0);
  player.auraColor = r.eye;
  player.robeTier = tier;
}

/** Kafatası başlı nekromant asası. g: GEAR tanımı (staff = büyü rengi, skull = kafatası rengi) */
export function makeStaff(g, plus = 0) {
  const tier = plus >= 9 ? 3 : plus >= 7 ? 2 : plus >= 4 ? 1 : 0;
  const grp = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: g.wood ?? 0x3d2a1c });
  const bone = new THREE.MeshLambertMaterial({ color: 0xe9e2cf });
  // Sap: hafif bükük iki parça + bağlar
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), wood);
  lower.position.y = 0.1;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.06), wood);
  upper.position.set(0.012, 0.8, 0); upper.rotation.z = -0.05;
  grp.add(lower, upper);
  for (const y of [0.42, 0.98]) {
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.05, 0.085), bone);
    wrap.position.y = y;
    grp.add(wrap);
  }
  // Kafatasını iskelet modelinin kafasından al
  const skull = skullMesh(0.24, g.skull ?? null);
  skull.position.y = 1.08;
  grp.add(skull);
  // Kafatasının üstünde/çevresinde süzülen büyü alevi
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: g.staff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(0.55 + tier * 0.18);
  glow.position.y = 1.2;
  grp.add(glow);
  // İki yanda kemik çıkıntı (boynuz gibi)
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), bone);
    horn.position.set(sx * 0.1, 1.04, 0); horn.rotation.z = -sx * 0.6;
    grp.add(horn);
  }
  const glowMat = new THREE.MeshBasicMaterial({ color: g.staff });
  // +4: sapta parlayan rün bilezikleri
  if (tier >= 1) {
    for (const y of [0.62, 0.84]) {
      const ring = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.1), glowMat);
      ring.position.y = y; grp.add(ring);
    }
  }
  // +7: kafatasının iki yanında kemik kanatlar
  if (tier >= 2) {
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
      const w = mkBone(0.2 + i * 0.05, 0.026);
      w.position.set(sx * 0.1, 1.08 + i * 0.02, -0.02);
      w.rotation.z = -sx * (0.5 + i * 0.38);
      grp.add(w);
    }
  }
  // +9: kafatasının çevresinde dönen ruh kırıkları
  if (tier >= 3) {
    const orbit = new THREE.Group();
    orbit.position.y = 1.18;
    for (let i = 0; i < 3; i++) {
      const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.045), glowMat);
      const a = (i / 3) * Math.PI * 2;
      sh.position.set(Math.cos(a) * 0.24, Math.sin(a * 2) * 0.04, Math.sin(a) * 0.24);
      orbit.add(sh);
    }
    grp.add(orbit);
    grp.userData.orbit = orbit;
  }
  grp.userData.tier = tier;
  if (g.crystal) {
    // Üst seviye asalar: kafatasının üstünde dönen kristal
    const { root: cr } = instantiate('k/tower-defense/detail-crystal.glb', 0.2, { tint: g.staff });
    cr.position.y = 1.36;
    grp.add(cr);
    grp.userData.spin = cr;
  }
  grp.userData.tip = glow;
  grp.userData.color = g.staff;
  return grp;
}
