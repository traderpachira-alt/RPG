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
  const top = b.max.y + t * 0.5;
  const sideX = W / 2 + t * 0.5;
  // Tepe, arka ve yanlar kafaya yapışık
  box(W + t * 2, t, D + t * 1.6, c.x, top, c.z - t * 0.3);
  box(W + t * 2, H * 0.96, t, c.x, b.min.y + H * 0.5, b.min.z - t * 0.5);
  for (const sx of [-1, 1]) box(t, H * 0.8, D * 0.92 + t, c.x + sx * sideX, b.min.y + H * 0.56, c.z - D * 0.04);
  // Alnın üstünde öne taşan saçak (yüze gölge düşürür)
  box(W + t * 2.2, t * 1.4, t * 1.6, c.x, b.max.y - t * 0.15, b.max.z + t * 0.25, trimMat);
  // Yanaklara inen kenarlar
  for (const sx of [-1, 1]) box(t * 1.1, H * 0.55, t * 1.1, c.x + sx * (sideX + t * 0.05), b.min.y + H * 0.55, b.max.z - t * 0.1, trimMat);
  // Omuzlara dökülen pelerin yakası
  box(W + t * 2.2, t * 2.2, D + t * 1.4, c.x, b.min.y + t * 0.6, c.z - t * 0.5);
  // Arkaya düşen sivri uç
  const tip = box(W * 0.42, W * 0.42, t * 1.6, c.x, top - W * 0.12, b.min.z - t * 1.1);
  tip.rotation.z = Math.PI / 4;
  tip.rotation.x = -0.5;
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
  head.frame.add(g);
  return { group: g, hoodMat, trimMat, eyeMat, haloMat };
}
export let EYE_Y = 0.42; // gözlerin kafa yüksekliğine oranı

let _glow = null;
function glowTex() {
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

/** Cübbeyi değiştirir: doku renkleri + kapüşon + göz rengi */
export function setRobe(player, robeKey) {
  const r = ROBES[robeKey] || ROBES.novice;
  applyRecolor(player.model, 'robe_' + robeKey);
  const d = player.dress;
  if (d) {
    d.hoodMat.color.setHex(r.hood);
    d.trimMat.color.setHex(r.trim);
    d.eyeMat.color.setHex(r.eye);
    d.haloMat.color.setHex(r.eye);
  }
  player.auraColor = r.eye;
}

/** Kafatası başlı nekromant asası. g: GEAR tanımı (staff = büyü rengi, skull = kafatası rengi) */
export function makeStaff(g) {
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
  const { root } = instantiate(SKULL_MODEL, 1, { measure: 'height', tint: g.skull ?? null });
  const head = root.getObjectByName('head');
  const skull = new THREE.Group();
  if (head) {
    root.updateMatrixWorld(true);
    const mesh = head.clone(false);
    mesh.material = Array.isArray(head.material) ? head.material : head.material;
    mesh.position.set(0, 0, 0); mesh.rotation.set(0, 0, 0); mesh.scale.set(1, 1, 1);
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox, sz = bb.getSize(new THREE.Vector3());
    const k = 0.24 / Math.max(sz.x, sz.y, sz.z);
    mesh.scale.setScalar(k);
    const cc = bb.getCenter(new THREE.Vector3());
    mesh.position.set(-cc.x * k, -bb.min.y * k, -cc.z * k);
    skull.add(mesh);
  }
  skull.position.y = 1.08;
  grp.add(skull);
  // Kafatasının üstünde/çevresinde süzülen büyü alevi
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: g.staff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(0.55);
  glow.position.y = 1.2;
  grp.add(glow);
  // İki yanda kemik çıkıntı (boynuz gibi)
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), bone);
    horn.position.set(sx * 0.1, 1.04, 0); horn.rotation.z = -sx * 0.6;
    grp.add(horn);
  }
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
