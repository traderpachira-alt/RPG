import * as THREE from 'three';
import { instantiate } from './assets.js';
import { registerRecolor } from './assets.js';

// Basit tekrarlanabilir rastgele sayı üreteci (harita her açılışta aynı olsun)
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const G = 'k/graveyard/', S = 'k/survival/', F = 'k/fantasy-town/', D = 'k/mini-dungeon/', NK = 'k/nature/', C = 'k/castle/';

// Kale parçaları nekromant üssüne uysun: kumtaşı → soğuk koyu taş, mavi çatı → mor, ahşap → koyu
registerRecolor('castle_dark', (x, y, hsl) => {
  const c = (a) => x >= a && x < a + 32 * 2;
  if (y >= 384) {
    if (x >= 256 && x < 320 || x >= 384) { hsl.h = 0.7; hsl.s = 0.07; hsl.l = 0.18 + hsl.l * 0.36; return true; }
    if (c(320)) { hsl.h = 0.06; hsl.s = 0.22; hsl.l *= 0.55; return true; }
    if (x >= 64 && x < 192) { hsl.h = 0.72; hsl.s = 0.06; hsl.l *= 0.7; return true; }
    return false;
  }
  if (y >= 256) {
    if (x >= 256 && x < 320) { hsl.h = 0.76; hsl.s = 0.42; hsl.l *= 0.55; return true; }
    if (x >= 320 && x < 384) { hsl.h = 0.42; hsl.s = 0.8; hsl.l = 0.62; return true; } // pencere: yeşil ruh ışığı
    if (x >= 64 && x < 192) { hsl.h = 0.76; hsl.s = 0.4; hsl.l *= 0.5; return true; } // sancak
  }
  return false;
});
// Kamp ve bölge süslemeleri (Kenney Survival / Graveyard / Fantasy Town / Mini Dungeon)
// [model, ölçek çarpanı, çarpışma yarıçapı (m)]. Kenney birimi: K ≈ karakterlerle uyumlu ölçek
const K = 2.15;
const PROPS = {
  tent: [NK + 'tent_detailedClosed.glb', 4.2, 1.5], tentS: [NK + 'tent_smallOpen.glb', 4, 1.1], campfire: [S + 'campfire-pit.glb', K * 1.4, 0.4],
  barrel: [S + 'barrel.glb', K * 1.2, 0.35], anvil: [S + 'workbench-anvil.glb', K * 1.3, 0.5], box: [S + 'box.glb', K * 1.4, 0.35], boxL: [S + 'box-large.glb', K * 1.4, 0.45],
  sign: [S + 'signpost.glb', K * 1.6, 0.2], anvil: [S + 'workbench-anvil.glb', K * 1.2, 0.4], fenceF: [S + 'fence-fortified.glb', K * 1.6, 0],
  stall: [F + 'stall-red.glb', K, 1.1], cart: [F + 'cart.glb', K, 0.9],
  lantern: [F + 'lantern.glb', K * 0.95, 0.2], banner: [F + 'banner-red.glb', K * 1.2, 0.2], fenceW: [F + 'fence.glb', K, 0],
  chest: [D + 'chest.glb', K * 1.1, 0.45], dBarrel: [D + 'barrel.glb', K * 1.3, 0.5], dBanner: [D + 'banner.glb', K * 1.5, 0.3],
  grave: [G + 'gravestone-cross.glb', K, 0.3], graveR: [G + 'gravestone-round.glb', K, 0.3], graveB: [G + 'gravestone-broken.glb', K, 0.35],
  graveV: [G + 'gravestone-bevel.glb', K, 0.3], crypt: [G + 'crypt.glb', K * 2.2, 1.9], fenceI: [G + 'iron-fence.glb', K, 0],
  fenceID: [G + 'iron-fence-damaged.glb', K, 0], pineC: [G + 'pine-crooked.glb', K * 1.4, 0.5], pineF: [G + 'pine-fall-crooked.glb', K * 1.4, 0.5],
  post: [G + 'lightpost-single.glb', K * 1.2, 0.2], pumpkin: [G + 'pumpkin-carved.glb', K, 0], candle: [G + 'candle-multiple.glb', K, 0],
  basket: [G + 'fire-basket.glb', K * 1.5, 0.35], cross: [G + 'cross-wood.glb', K, 0.2], coffin: [G + 'coffin-old.glb', K, 0.6],
  altar: [G + 'altar-stone.glb', K * 1.3, 0.8], urn: [G + 'urn-round.glb', K, 0.3],
  darkTree: [NK + 'tree_tall_dark.glb', 3.8, 0.6], darkTree2: [NK + 'tree_default_dark.glb', 3.6, 0.6], darkOak: [NK + 'tree_oak_dark.glb', 4.2, 0.6],
  fallTree: [NK + 'tree_oak_fall.glb', 4.4, 0.6], fallTree2: [NK + 'tree_fat_fall.glb', 4.6, 0.7],
  // Üs parçaları (kale paketi koyu taşa boyanır)
  tBase: [C + 'tower-square-base.glb', 3, 1.7, 'castle_dark'], tMid: [C + 'tower-square-mid.glb', 3, 0, 'castle_dark'],
  tMidW: [C + 'tower-square-mid-windows.glb', 3, 0, 'castle_dark'], tRoof: [C + 'tower-square-roof.glb', 3, 0, 'castle_dark'],
  tTopRoof: [C + 'tower-square-top-roof.glb', 3, 0, 'castle_dark'], tTop: [C + 'tower-square-top.glb', 3, 0, 'castle_dark'],
  tRuin: [C + 'tower-base.glb', 3, 1.6, 'castle_dark'], flag: [C + 'flag.glb', 3, 0, 'castle_dark'], flagL: [C + 'flag-banner-long.glb', 2.4, 0, 'castle_dark'],
  palisade: [S + 'fence-fortified.glb', 4.2, 0],
  altarW: [G + 'altar-wood.glb', K * 1.3, 0.8], obelisk: [G + 'pillar-obelisk.glb', K * 1.05, 0.3], column: [G + 'column-large.glb', K * 1.7, 0.45],
  cryptS: [G + 'crypt-small.glb', K * 1.1, 1.0], cryptSR: [G + 'crypt-small-roof.glb', K * 1.1, 0], graveD: [G + 'grave.glb', K, 0],
  graveBo: [G + 'grave-border.glb', K, 0], graveDec: [G + 'gravestone-decorative.glb', K, 0.3], graveXL: [G + 'gravestone-cross-large.glb', K, 0.3],
  lanternC: [G + 'lantern-candle.glb', K, 0], shovel: [G + 'shovel-dirt.glb', K, 0], post2: [G + 'lightpost-double.glb', K * 1.2, 0.2],
  bench: [G + 'bench.glb', K, 0.4], debris: [G + 'debris.glb', K * 1.3, 0], rocksT: [G + 'rocks-tall.glb', K * 1.2, 0.7],
  urnS: [G + 'urn-square.glb', K, 0.25], stoneWall: [G + 'stone-wall.glb', K * 1.3, 0], gateI: [G + 'iron-fence-border-gate.glb', K * 1.3, 0],
  ironF: [G + 'iron-fence.glb', K * 1.3, 0], logStack: [NK + 'log_stack.glb', 3, 0.6], obeliskN: [NK + 'statue_obelisk.glb', 3, 0.4],
  statueC: [NK + 'statue_columnDamaged.glb', 3.4, 0.4], statueH: [NK + 'statue_head.glb', 3.2, 1.0], crops: [NK + 'crops_dirtDoubleRow.glb', 3, 0],
};
export const WORLD_MODELS = [...new Set(Object.values(PROPS).map((p) => p[0]))];

import { Island, makeSea } from './island.js';

const WATER_ZONE = (z) => z.biome === 'pond';

const tmp = new THREE.Vector3();

const _fadeCache = new Map();
/** Bir nesnenin malzemelerini yarı saydam kopyalarıyla değiştirir / geri alır */
function setFade(root, on) {
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    if (on) {
      if (o.userData.m0) return;
      o.userData.m0 = o.material;
      const fade = (m) => {
        let f = _fadeCache.get(m);
        if (!f) { f = m.clone(); f.transparent = true; f.opacity = 0.28; f.depthWrite = false; _fadeCache.set(m, f); }
        return f;
      };
      o.material = Array.isArray(o.material) ? o.material.map(fade) : fade(o.material);
      o.userData.cs0 = o.castShadow; o.castShadow = false;
    } else if (o.userData.m0) {
      o.material = o.userData.m0; o.userData.m0 = null;
      if (o.userData.cs0) o.castShadow = true;
    }
  });
}

export class World {
  /** @param map MAPS içinden harita tanımı */
  constructor(scene, map) {
    this.scene = scene;
    this.map = map;
    this.theme = map.theme;
    this.zones = map.zones;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.colliders = []; // {x, z, r, root, canopy, tag}
    this.half = map.size / 2;
    this.time = 0;
    this.fires = [];   // {pos, light?, rate}
    this.wisps = [];   // ateş böcekleri / ruh ışıkları
    this.disposables = [];
    const hub = map.hub;
    // Yollar: merkezden bölgelere ve geçitlere
    this.paths = [...map.zones, ...map.portals].map((z) => ({ ax: hub.x, az: hub.z, bx: z.x, bz: z.z }));
    this.island = new Island(map, rng(55 + map.seed));
    this.#sky();
    this.#particles();
    this.#ground();
    this.#sea();
    this.#water();
    if (!map.base && !map.dungeon) this.#outpost();
    this.#portals();
    this.#biomes();
    this.#nature();
    this.#zoneMarkers();
    if (this.theme.wisps) this.wispCloud(0, 0, this.half * 0.9, 90, this.theme.wisps);
  }

  /** Haritayı sahneden kaldırır (harita değişiminde) */
  dispose() {
    this.scene.remove(this.group);
    for (const d of this.disposables) d.dispose();
    this.points.geometry.dispose();
  }

  add(...o) { this.group.add(...o); }

  /* ---------------- Gökyüzü, ışık, sis ---------------- */
  #sky() {
    const T = this.theme;
    const horizon = new THREE.Color(T.horizon);
    this.scene.background = horizon;
    this.scene.fog = new THREE.Fog(horizon, T.fog[0], T.fog[1]);
    // Gradyan gök kubbesi (kamerayı takip eder)
    const geo = new THREE.SphereGeometry(400, 24, 12);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(T.top) }, mid: { value: new THREE.Color(T.mid) }, bottom: { value: horizon } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP;
        void main(){ float h = vP.y; vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.6, h)) : mix(bottom, mid, smoothstep(-0.02, 0.12, h));
        gl_FragColor = vec4(c, 1.0); }`,
    });
    this.disposables.push(geo, mat);
    const dome = new THREE.Mesh(geo, mat);
    dome.renderOrder = -1;
    dome.frustumCulled = false;
    this.add(dome);
    this.dome = dome;

    const hemi = new THREE.HemisphereLight(T.hemi[0], T.hemi[1], T.hemi[2]);
    this.add(hemi);
    const sun = new THREE.DirectionalLight(T.sun[0], T.sun[1]);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const s = 40;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 130 });
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.03;
    this.add(sun, sun.target);
    this.sun = sun;
    this.sunOffset = new THREE.Vector3(32, 46, 18);
  }

  /* ---------------- Zemin: doku + bölge/yol renkleri ---------------- */
  #groundTexture() {
    const G = this.theme.ground;
    const n = 256, cv = document.createElement('canvas');
    cv.width = cv.height = n;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = G.base;
    ctx.fillRect(0, 0, n, n);
    const r = rng(99);
    // Çimen lekeleri ve kısa sap çizgileri
    for (let i = 0; i < 1800; i++) {
      const x = r() * n, y = r() * n, l = 0.4 + r() * 0.12;
      ctx.fillStyle = `hsla(${G.hue + r() * 16}, ${G.sat + r() * 14}%, ${l * 100}%, 0.7)`;
      ctx.fillRect(x, y, 1 + r() * 2.5, 2 + r() * 4);
    }
    for (let i = 0; i < 60; i++) {
      const x = r() * n, y = r() * n, rad = 6 + r() * 18;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const dark = r() < 0.5;
      g.addColorStop(0, dark ? 'rgba(40,60,20,0.18)' : 'rgba(220,230,150,0.14)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { ctx.save(); ctx.translate(ox, oy); ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill(); ctx.restore(); }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.disposables.push(tex);
    return tex;
  }

  /** Noktanın merkez→bölge yollarına uzaklığı */
  pathDist(x, z) {
    let best = Infinity;
    for (const p of this.paths) {
      const dx = p.bx - p.ax, dz = p.bz - p.az, len2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - p.ax) * dx + (z - p.az) * dz) / len2));
      // hafif kıvrımlı yol
      const wob = Math.sin(t * 9 + p.bx) * 2.2 * Math.sin(t * Math.PI);
      const L = Math.sqrt(len2), nx = -dz / L, nz = dx / L;
      const px = p.ax + dx * t + nx * wob - x, pz = p.az + dz * t + nz * wob - z;
      best = Math.min(best, Math.hypot(px, pz));
    }
    return best;
  }

  zoneAt(x, z, pad = 0) {
    for (const zn of this.zones) if (Math.hypot(x - zn.x, z - zn.z) < zn.r + pad) return zn;
    return null;
  }

  #ground() {
    const size = this.map.size + 120;
    const seg = 170;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const colors = [];
    const r = rng(7 + this.map.seed);
    const c = new THREE.Color();
    const dirt = new THREE.Color(this.theme.dirt), sand0 = new THREE.Color(this.theme.sand ?? 0xd8c48e), dark = new THREE.Color(0x4f4c44), sand = new THREE.Color(0xd8c48e), moss = new THREE.Color(0x5c6a44);
    const hub = this.map.hub;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const n = Math.sin(x * 0.09) * Math.cos(z * 0.07) * 0.5 + Math.sin((x + z) * 0.031) * 0.5;
      const v = 0.92 + n * 0.1 + (r() - 0.5) * 0.06;
      c.setRGB(v, v * (1.0 + n * 0.03), v * 0.95);
      // Kıyı: kumsal ve suya doğru eğim
      const sh = this.island.shore(x, z);
      if (sh > 0) pos.setY(i, -Math.min(3, sh * 0.45));
      // Yollar
      const pd = this.pathDist(x, z);
      if (pd < 2.4) c.lerp(dirt, 0.8 * (1 - Math.max(0, pd - 1.2) / 1.2));
      // Bölge zeminleri
      for (const zn of this.zones) {
        const d = Math.hypot(x - zn.x, z - zn.z);
        const k = Math.max(0, 1 - d / (zn.r * 1.35));
        if (!k) continue;
        const col = zn.biome === 'graveyard' || zn.biome === 'crypt' ? dark : zn.biome === 'haunted' ? moss : zn.biome === 'pond' ? sand : dirt;
        c.lerp(col, Math.min(1, k * 1.4) * (zn.biome === 'meadow' ? 0.15 : 0.6));
      }
      // Merkez (üs / karakol) alanı
      const dc = Math.hypot(x - hub.x, z - hub.z);
      if (dc < hub.r * 0.75) c.lerp(dirt, 0.6 * Math.min(1, (hub.r * 0.75 - dc) / 4));
      if (sh > -8) c.lerp(sand0, Math.min(1, (sh + 8) / 5));
      if (sh > 0) c.multiplyScalar(Math.max(0.55, 1 - sh / 12));
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const tex = this.#groundTexture();
    tex.repeat.set(size / 7, size / 7);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex });
    this.disposables.push(geo, mat);
    const ground = new THREE.Mesh(geo, mat);
    ground.receiveShadow = true;
    this.add(ground);
  }

  /* ---------------- Ada çevresindeki deniz ---------------- */
  #sea() {
    const sea = makeSea(this.island, this.theme);
    this.disposables.push(sea.geo, sea.mat, this.island.tex);
    this.add(sea.mesh);
    this.sea = sea;
  }

  /* ---------------- Gölet (yengeç bölgesi) ---------------- */
  #water() {
    for (const zn of this.zones.filter(WATER_ZONE)) {
      const mat = new THREE.MeshLambertMaterial({ color: 0x4fa3c7, transparent: true, opacity: 0.78, emissive: 0x0b3550 });
      const w = new THREE.Mesh(new THREE.CircleGeometry(zn.r * 0.55, 40), mat);
      w.rotation.x = -Math.PI / 2;
      w.position.set(zn.x - zn.r * 0.2, 0.04, zn.z + zn.r * 0.15);
      w.receiveShadow = true;
      this.add(w);
      this.water = { mesh: w, mat };
    }
  }

  /* ---------------- Yerleştirme yardımcıları ---------------- */
  /** Kenney parçası yerleştirir. parent: ekleneceği grup, tag: çarpışma etiketi (sonradan silmek için), y: yükseklik */
  prop(key, x, z, rot = 0, { scale = 1, collide = true, parent = null, tag = null, y = 0 } = {}) {
    const [model, size, col, recolor] = PROPS[key];
    const { root } = instantiate(model, size * scale, { measure: 'scale', recolor });
    root.position.set(x, y, z);
    root.rotation.y = rot;
    (parent || this.group).add(root);
    this.#freeze(root);
    if (collide && col) this.colliders.push({ x, z, r: col * scale, root, canopy: Math.max(col * scale, 1.5), tag });
    return root;
  }

  /** Aynı parçadan çok sayıda: tek çizim çağrısı (InstancedMesh). list: [x, z, rot, scale] */
  instances(key, list) {
    const [model, size] = PROPS[key];
    const { root } = instantiate(model, size, { measure: 'scale' });
    root.updateMatrixWorld(true);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    root.traverse((o) => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, list.length);
      im.castShadow = true; im.receiveShadow = true;
      list.forEach(([x, z, rot, scale = 1], k) => {
        q.setFromAxisAngle(up, rot); sc.setScalar(scale); p.set(x, 0, z);
        im.setMatrixAt(k, m4.compose(p, q, sc).multiply(o.matrixWorld));
      });
      im.computeBoundingSphere();
      this.add(im);
    });
  }

  #freeze(root) {
    root.updateMatrixWorld(true);
    root.traverse((o) => { o.matrixAutoUpdate = false; });
  }

  /** Ateş (parçacık + isteğe bağlı ışık) */
  fire(x, y, z, { light = false, size = 1, parent = null, color = 0xff9a3c } = {}) {
    const f = { pos: new THREE.Vector3(x, y, z), rate: 18 * size, acc: 0, size, color };
    if (light) {
      const l = new THREE.PointLight(color, 14, 13, 1.6);
      l.position.set(x, y + 0.8, z);
      (parent || this.group).add(l);
      f.light = l;
    }
    // sıcak ışık halesi
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dotTex, color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.set(x, y + 0.35 * size, z);
    glow.scale.setScalar(1.8 * size);
    (parent || this.group).add(glow);
    f.glow = glow;
    f.parent = parent;
    this.fires.push(f);
    return f;
  }

  /** Bir gruba ait ateşleri kaldırır (bina yeniden kurulurken) */
  removeFires(parent) { this.fires = this.fires.filter((f) => f.parent !== parent); }
  removeColliders(tag) { this.colliders = this.colliders.filter((c) => c.tag !== tag); }

  /** Kamera ile karakter arasında kalan ağaç/kaya/yapıları yarı saydam yapar */
  #fadeOccluders(cam, tgt) {
    const dx = tgt.x - cam.x, dz = tgt.z - cam.z, len2 = dx * dx + dz * dz || 1;
    this.faded ??= new Set();
    const now = new Set();
    for (const c of this.colliders) {
      if (!c.root || c.noFade) continue;
      const t = ((c.x - cam.x) * dx + (c.z - cam.z) * dz) / len2;
      if (t < 0.02 || t > 0.97) continue;
      const px = cam.x + dx * t - c.x, pz = cam.z + dz * t - c.z;
      if (px * px + pz * pz < (c.canopy + 0.6) ** 2) now.add(c.root);
    }
    for (const r of this.faded) if (!now.has(r)) setFade(r, false);
    for (const r of now) if (!this.faded.has(r)) setFade(r, true);
    this.faded = now;
  }

  /* ---------------- Uzak haritalarda giriş karakolu ---------------- */
  #outpost() {
    const h = this.map.hub;
    this.prop('campfire', h.x, h.z - 3);
    this.fire(h.x, 0.15, h.z - 3, { light: true });
    this.prop('tentS', h.x - 5, h.z - 4, 0.8);
    this.prop('tent', h.x + 5.5, h.z - 3.5, -0.7);
    this.prop('box', h.x - 6, h.z + 1, 0.3); this.prop('barrel', h.x + 6.5, h.z + 1);
    this.prop('lantern', h.x - 3, h.z + 3); this.prop('lantern', h.x + 3, h.z + 3);
    this.prop('banner', h.x - 7, h.z - 6, 1.2);
  }

  /* ---------------- Geçitler ---------------- */
  /** Kamp ışınlanma taşı: dikilitaş + yerde dönen girdap */
  waystone(x, z, color = 0x9d7bff) {
    const root = this.prop('obeliskN', x, z, 0);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { t: { value: 0 }, col: { value: new THREE.Color(color) } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float t; uniform vec3 col; varying vec2 vU;
        void main(){ vec2 p = vU * 2.0 - 1.0; float r = length(p); if (r > 1.0 || r < 0.25) discard;
          float a = atan(p.y, p.x);
          float sw = sin(a * 4.0 - r * 8.0 + t * 3.0) * 0.5 + 0.5;
          float k = smoothstep(1.0, 0.8, r) * smoothstep(0.25, 0.45, r) * (0.3 + 0.7 * sw);
          gl_FragColor = vec4(col * k * 1.4, k); }`,
    });
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), mat);
    disc.rotation.x = -Math.PI / 2; disc.position.set(x, 0.07, z);
    this.add(disc);
    const light = new THREE.PointLight(color, 6, 9, 1.6);
    light.position.set(x, 2.2, z); this.add(light);
    const w = { x, z, mat, root };
    (this.waystones ??= []).push(w);
    return w;
  }

  #portals() {
    this.portals = [];
    const hub = this.map.hub;
    for (const def of this.map.portals) {
      const g = new THREE.Group();
      g.position.set(def.x, 0, def.z);
      // geçit merkeze bakar
      g.rotation.y = Math.atan2(hub.x - def.x, hub.z - def.z);
      this.add(g);
      const stone = new THREE.MeshLambertMaterial({ color: 0x4a4656 });
      const dark = new THREE.MeshLambertMaterial({ color: 0x2e2b38 });
      const box = (w, h, d, x, y, z, m = stone) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; g.add(b); return b; };
      // basamak, iki sütun, üst kemer
      box(6.4, 0.3, 3.2, 0, 0.15, 0, dark);
      box(5.2, 0.3, 2.4, 0, 0.45, 0);
      for (const sx of [-1, 1]) {
        box(0.9, 4.6, 0.9, sx * 2.25, 2.6, 0);
        box(1.2, 0.4, 1.2, sx * 2.25, 0.8, 0, dark);
        box(1.2, 0.4, 1.2, sx * 2.25, 4.9, 0, dark);
      }
      box(5.6, 0.7, 1.1, 0, 5.4, 0);
      const key = box(0.9, 0.9, 0.6, 0, 5.9, 0.1, dark);
      key.rotation.z = Math.PI / 4;
      // Dönen girdap
      const col = new THREE.Color(def.color);
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { t: { value: 0 }, col: { value: col } },
        vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform float t; uniform vec3 col; varying vec2 vU;
          void main(){ vec2 p = vU * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
            float a = atan(p.y, p.x);
            float sw = sin(a * 3.0 + r * 9.0 - t * 4.0) * 0.5 + 0.5;
            float k = smoothstep(1.0, 0.75, r) * (0.35 + 0.65 * sw) + smoothstep(0.35, 0.0, r) * 0.8;
            gl_FragColor = vec4(mix(col, vec3(1.0), smoothstep(0.4, 0.0, r) * 0.6) * k, k); }`,
      });
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.2), mat);
      disc.position.set(0, 2.75, 0);
      g.add(disc);
      const light = new THREE.PointLight(def.color, 8, 10, 1.6);
      light.position.set(0, 2.5, 1.5);
      g.add(light);
      g.updateMatrixWorld(true);
      // çarpışma: sütunlar
      for (const sx of [-1, 1]) {
        const p = new THREE.Vector3(sx * 2.25, 0, 0).applyMatrix4(g.matrixWorld);
        this.colliders.push({ x: p.x, z: p.z, r: 0.7, root: g, canopy: 0.8 });
      }
      const fwd = new THREE.Vector3(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y));
      this.portals.push({ ...def, group: g, mat, fwd, exit: new THREE.Vector3(def.x, 0, def.z).addScaledVector(fwd, 9) });
    }
  }

  /* ---------------- Karanlık Kule: sütun halkası, mangallar, mezar süsleri ---------------- */
  #arena() {
    const R = 21;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.prop('column', Math.cos(a) * R, Math.sin(a) * R, -a);
      if (i % 3 === 1) {
        const bx = Math.cos(a) * (R - 3.5), bz = Math.sin(a) * (R - 3.5);
        this.prop('lanternC', bx, bz, -a, { collide: false });
        this.fire(bx, 1.6, bz, { size: 0.6, light: true, color: 0xb04aff });
      }
      if (i % 3 === 2) this.prop('graveDec', Math.cos(a) * (R - 2.5), Math.sin(a) * (R - 2.5), -a + Math.PI / 2);
    }
    // ortada rün dairesi (kat geçidi burada açılır)
    const rune = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.8, 48), new THREE.MeshBasicMaterial({ color: 0x8a5ad0, transparent: true, opacity: 0.5, depthWrite: false }));
    rune.rotation.x = -Math.PI / 2; rune.position.y = 0.06;
    this.add(rune);
    this.wispCloud?.(0, 0, 18, 30, 0xb04aff);
  }

  /* ---------------- Bölge süslemeleri ---------------- */
  #biomes() {
    const r = rng(4242 + this.map.seed);
    const ring = (zn, rad, n, fn) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.3;
        fn(zn.x + Math.cos(a) * rad, zn.z + Math.sin(a) * rad, a);
      }
    };
    const inside = (zn, min, max) => {
      const a = r() * Math.PI * 2, d = min + r() * (max - min);
      return [zn.x + Math.cos(a) * d * zn.r, zn.z + Math.sin(a) * d * zn.r];
    };
    for (const zn of this.zones) {
      if (zn.biome === 'graveyard') {
        for (let i = 0; i < 14; i++) {
          const [x, z] = inside(zn, 0.25, 0.95);
          this.prop(['grave', 'graveR', 'graveB', 'graveV'][i % 4], x, z, r() * 0.5 - 0.25 + Math.PI);
        }
        ring(zn, zn.r + 1.5, 26, (x, z, a) => { if (r() < 0.75) this.prop(r() < 0.3 ? 'fenceID' : 'fenceI', x, z, -a + Math.PI / 2, { collide: false }); });
        for (let i = 0; i < 3; i++) { const [x, z] = inside(zn, 1.25, 1.5); this.prop(r() < 0.5 ? 'pineC' : 'pineF', x, z, r() * 6); }
        for (let i = 0; i < 2; i++) { const [x, z] = inside(zn, 0.9, 1.05); this.prop('post', x, z, r() * 6); }
        for (let i = 0; i < 5; i++) { const [x, z] = inside(zn, 0.2, 1.1); this.prop('pumpkin', x, z, r() * 6, { collide: false }); }
      } else if (zn.biome === 'crypt') {
        this.prop('crypt', zn.x, zn.z - zn.r * 0.75, 0);
        this.prop('altar', zn.x, zn.z, 0);
        this.prop('basket', zn.x - 3, zn.z + 1.5); this.fire(zn.x - 3, 1.15, zn.z + 1.5, { size: 0.7 });
        this.prop('basket', zn.x + 3, zn.z + 1.5); this.fire(zn.x + 3, 1.15, zn.z + 1.5, { size: 0.7 });
        for (let i = 0; i < 6; i++) { const [x, z] = inside(zn, 0.35, 0.95); this.prop(i % 2 ? 'coffin' : 'urn', x, z, r() * 6); }
        for (let i = 0; i < 6; i++) { const [x, z] = inside(zn, 0.3, 1.0); this.prop('cross', x, z, r() * 0.4 - 0.2); }
        for (let i = 0; i < 8; i++) { const [x, z] = inside(zn, 1.15, 1.6); this.prop(i % 2 ? 'darkTree' : 'darkOak', x, z, r() * 6); }
        this.wispCloud(zn.x, zn.z, zn.r, 18, 0xb07aff);
      } else if (zn.biome === 'haunted') {
        for (let i = 0; i < 10; i++) { const [x, z] = inside(zn, 1.05, 1.6); this.prop(['darkTree', 'darkTree2', 'darkOak'][i % 3], x, z, r() * 6); }
        for (let i = 0; i < 6; i++) { const [x, z] = inside(zn, 0.2, 0.9); this.prop('candle', x, z, r() * 6, { collide: false }); }
        for (let i = 0; i < 3; i++) { const [x, z] = inside(zn, 0.3, 0.8); this.prop('coffin', x, z, r() * 6); }
        this.wispCloud(zn.x, zn.z, zn.r, 22, 0x8ff5ff);
      } else if (zn.biome === 'orc') {
        ring(zn, zn.r + 1.2, 18, (x, z, a) => { if (Math.sin(a * 3) < 0.6) this.prop('fenceF', x, z, -a + Math.PI / 2, { collide: false }); });
        this.prop('tent', zn.x - 4, zn.z - 4, 0.8); this.prop('tent', zn.x + 4.5, zn.z - 3, -0.9);
        this.prop('campfire', zn.x, zn.z); this.fire(zn.x, 0.15, zn.z, { size: 0.9 });
        this.prop('dBarrel', zn.x + 5.5, zn.z + 3); this.prop('dBarrel', zn.x + 6, zn.z + 4);
        this.prop('dBanner', zn.x - 6, zn.z + 2.5, 0.4); this.prop('dBanner', zn.x + 2, zn.z - 7, 0);
        this.prop('chest', zn.x - 2, zn.z - 6.5, 0.3);
      } else if (zn.biome === 'forest' && this.map.id === 'kizil') {
        for (let i = 0; i < 4; i++) { const [x, z] = inside(zn, 0.5, 0.95); this.prop(i % 2 ? 'logStack' : 'rocksT', x, z, r() * 6); }
        for (let i = 0; i < 6; i++) { const [x, z] = inside(zn, 1.1, 1.4); this.prop(i % 2 ? 'fallTree' : 'fallTree2', x, z, r() * 6); }
      } else if (zn.biome === 'meadow') {
        this.wispCloud(zn.x, zn.z, zn.r * 1.3, 10, 0xfff3a0);
      }
    }
  }

  /* ---------------- Doğa: ağaç/kaya (çarpışmalı) + çimen/çiçek (instanced) ---------------- */
  #nature() {
    if (this.map.dungeon) { this.#arena(); return; }
    const r = rng(1234 + this.map.seed);
    const blocked = (x, z, pad, big) => {
      const hub = this.map.hub;
      if (Math.hypot(x - hub.x, z - hub.z) < hub.r + 2 + pad) return true; // üs / karakol
      if (this.island.shore(x, z) > (big ? -6 : -4)) return true; // kumsal ve deniz
      for (const pt of this.map.portals) if (Math.hypot(x - pt.x, z - pt.z) < 7 + pad) return true;
      if (this.pathDist(x, z) < (big ? 3.2 : 1.6)) return true;
      for (const zn of this.zones) {
        const d = Math.hypot(x - zn.x, z - zn.z);
        if (d < zn.r * (big ? 1.2 : 0.75) + pad) return true;
        if (WATER_ZONE(zn) && d < zn.r * 0.7) return true;
        if (!big && zn.biome !== 'meadow' && zn.biome !== 'forest' && d < zn.r * 1.3) return true;
      }
      return false;
    };
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const n of this.map.nature) {
      const big = !!n.collide;
      const placed = [];
      for (let i = 0; i < n.count; i++) {
        let x, z, tries = 0;
        do {
          x = (r() - 0.5) * (this.map.size + (big ? 40 : 10));
          z = (r() - 0.5) * (this.map.size + (big ? 40 : 10));
          tries++;
        } while (tries < 25 && (blocked(x, z, big ? 1 : 0, big) || (big && this.colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 2.5))));
        if (tries >= 25) continue;
        placed.push([x, z, 0.75 + r() * 0.5, r() * Math.PI * 2]);
      }
      if (big) {
        for (const [x, z, scale, rot] of placed) {
          const { root } = instantiate(n.model, n.size * scale, { measure: 'scale', tint: n.tint });
          root.position.set(x, 0, z);
          root.rotation.y = rot;
          this.#freeze(root);
          this.add(root);
          this.colliders.push({ x, z, r: n.collide * scale, root, canopy: n.canopy ? n.canopy * scale : 1.2 });
        }
      } else {
        // Küçük süsler: model başına tek çizim çağrısı
        const { root } = instantiate(n.model, n.size, { measure: 'scale', tint: n.tint });
        root.updateMatrixWorld(true);
        root.traverse((o) => {
          if (!o.isMesh) return;
          const im = new THREE.InstancedMesh(o.geometry, o.material, placed.length);
          im.receiveShadow = true;
          im.castShadow = false;
          placed.forEach(([x, z, scale, rot], k) => {
            q.setFromAxisAngle(up, rot);
            sc.setScalar(scale);
            p.set(x, 0, z);
            m4.compose(p, q, sc).multiply(o.matrixWorld);
            im.setMatrixAt(k, m4);
          });
          im.computeBoundingSphere();
          this.add(im);
        });
      }
    }
  }

  #zoneMarkers() {
    // Bölge sınırını belli eden soluk halka
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf0c66a, transparent: true, opacity: 0.22, depthWrite: false });
    for (const zn of this.zones) {
      if (zn.arena) continue;
      const ring = new THREE.Mesh(new THREE.RingGeometry(zn.r - 0.12, zn.r + 0.12, 64), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(zn.x, 0.05, zn.z);
      this.add(ring);
    }
  }

  /* ---------------- Parçacıklar (ateş, kıvılcım, toz, ruh ışıkları) ---------------- */
  #particles() {
    // yumuşak yuvarlak nokta dokusu
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    this.dotTex = new THREE.CanvasTexture(cv);

    const N = 1200;
    this.pMax = N;
    const geo = new THREE.BufferGeometry();
    this.pPos = new Float32Array(N * 3);
    this.pCol = new Float32Array(N * 3);
    this.pSize = new Float32Array(N);
    this.pData = Array.from({ length: N }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, g: 0, s: 1, r: 1, gg: 1, b: 1 }));
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.pSize, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.dotTex }, scale: { value: 400 } },
      vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float scale;
        void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'uniform sampler2D map; varying vec3 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * t.a, t.a); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.add(this.points);
    this.pNext = 0;
  }

  /** Parçacık yayar. opts: color, count, speed, up, gravity, life, size, spread */
  emit(pos, { color = 0xffffff, count = 10, speed = 3, up = 2, gravity = -6, life = 0.6, size = 0.35, spread = 0.2 } = {}) {
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const k = this.pNext; this.pNext = (k + 1) % this.pMax;
      const d = this.pData[k];
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
      d.vx = Math.cos(a) * s; d.vz = Math.sin(a) * s; d.vy = up * (0.5 + Math.random());
      d.g = gravity; d.max = d.life = life * (0.6 + Math.random() * 0.6); d.s = size * (0.7 + Math.random() * 0.6);
      d.r = c.r; d.gg = c.g; d.b = c.b;
      this.pPos[k * 3] = pos.x + (Math.random() - 0.5) * spread;
      this.pPos[k * 3 + 1] = pos.y + (Math.random() - 0.5) * spread;
      this.pPos[k * 3 + 2] = pos.z + (Math.random() - 0.5) * spread;
    }
  }

  /** Bölgede süzülen ışık noktaları */
  wispCloud(x, z, rad, n, color) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      this.wisps.push({ x: x + (Math.random() - 0.5) * rad * 2, z: z + (Math.random() - 0.5) * rad * 2, y: 0.5 + Math.random() * 2, ph: Math.random() * 10, c, k: -1 });
    }
  }

  #updateParticles(dt, focus) {
    const P = this.pPos, C = this.pCol, Z = this.pSize;
    for (let k = 0; k < this.pMax; k++) {
      const d = this.pData[k];
      if (d.life <= 0) { if (Z[k]) Z[k] = 0; continue; }
      d.life -= dt;
      d.vy += d.g * dt;
      P[k * 3] += d.vx * dt; P[k * 3 + 1] += d.vy * dt; P[k * 3 + 2] += d.vz * dt;
      const f = Math.max(0, d.life / d.max);
      C[k * 3] = d.r * f; C[k * 3 + 1] = d.gg * f; C[k * 3 + 2] = d.b * f;
      Z[k] = d.s * (0.4 + f * 0.6);
    }
    // Ateşler: yalnızca yakındakiler parçacık üretir
    for (const f of this.fires) {
      const near = Math.hypot(f.pos.x - focus.x, f.pos.z - focus.z) < 45;
      if (f.light) f.light.intensity = 12 + Math.sin(this.time * 17) * 1.5 + Math.sin(this.time * 7.3) * 2;
      f.glow.material.opacity = 0.45 + Math.sin(this.time * 13 + f.pos.x) * 0.08;
      if (!near) continue;
      f.acc += dt * f.rate;
      while (f.acc > 1) {
        f.acc--;
        const ember = Math.random() < 0.15;
        this.emit(f.pos, ember
          ? { color: 0xffc06a, count: 1, speed: 0.5, up: 2.5, gravity: 0.5, life: 1.4, size: 0.08 * f.size, spread: 0.4 * f.size }
          : { color: f.color !== 0xff9a3c ? f.color : Math.random() < 0.5 ? 0xff7a1a : 0xffb53a, count: 1, speed: 0.25, up: 1.6, gravity: 0.6, life: 0.7, size: 0.45 * f.size, spread: 0.35 * f.size });
      }
    }
    // Ruh ışıkları / ateş böcekleri (yakında olanlar sabit parçacık yuvası kullanır)
    for (const w of this.wisps) {
      const near = Math.abs(w.x - focus.x) < 40 && Math.abs(w.z - focus.z) < 40;
      if (!near) continue;
      w.ph += dt;
      const x = w.x + Math.sin(w.ph * 0.7) * 1.5, z = w.z + Math.cos(w.ph * 0.5) * 1.5, y = w.y + Math.sin(w.ph * 1.3) * 0.4;
      const blink = 0.5 + 0.5 * Math.sin(w.ph * 2.2);
      this.emit({ x, y, z }, { color: w.c.getHex(), count: 1, speed: 0, up: 0, gravity: 0, life: 0.08 + dt, size: 0.18 + blink * 0.12, spread: 0 });
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    this.points.geometry.attributes.size.needsUpdate = true;
  }

  /** Daire çarpışma: konumu engellerden ve harita dışından iter. */
  resolve(pos, radius) {
    for (const c of this.colliders) {
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const min = c.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        pos.x = c.x + (dx / d) * min;
        pos.z = c.z + (dz / d) * min;
      }
    }
    this.island.clamp(pos, 2.5);
  }

  update(target, dt = 0.016, camera = null) {
    this.time += dt;
    this.sun.position.copy(target).add(this.sunOffset);
    this.sun.target.position.copy(target);
    if (camera) this.dome.position.copy(camera.position);
    for (const pt of this.portals) {
      pt.mat.uniforms.t.value = this.time;
      if (Math.abs(pt.x - target.x) < 40 && Math.abs(pt.z - target.z) < 40 && Math.random() < 0.5) {
        const s = (Math.random() - 0.5) * 3.2;
        this.emit(tmp.set(pt.x + pt.fwd.z * s, 0.4, pt.z - pt.fwd.x * s), { color: pt.color, count: 1, speed: 0.2, up: 2.2, gravity: 0.3, life: 1.4, size: 0.25, spread: 0.2 });
      }
    }
    for (const w of this.waystones || []) w.mat.uniforms.t.value = this.time;
    if (camera) this.#fadeOccluders(camera.position, target);
    this.sea.mat.uniforms.t.value = this.time;
    if (this.water) this.water.mat.emissive.setHSL(0.55, 0.7, 0.1 + Math.sin(this.time * 1.5) * 0.02);
    this.#updateParticles(dt, target);
  }
}
