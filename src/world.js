import * as THREE from 'three';
import { instantiate } from './assets.js';
import { NATURE, ZONES, WORLD_SIZE } from './config.js';

// Basit tekrarlanabilir rastgele sayı üreteci (harita her açılışta aynı olsun)
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const G = 'k/graveyard/', S = 'k/survival/', F = 'k/fantasy-town/', D = 'k/mini-dungeon/', NK = 'k/nature/';
// Kamp ve bölge süslemeleri (Kenney Survival / Graveyard / Fantasy Town / Mini Dungeon)
// [model, ölçek çarpanı, çarpışma yarıçapı (m)]. Kenney birimi: K ≈ karakterlerle uyumlu ölçek
const K = 2.15;
const PROPS = {
  tent: [NK + 'tent_detailedClosed.glb', 4.2, 1.5], tentS: [NK + 'tent_smallOpen.glb', 4, 1.1], campfire: [S + 'campfire-pit.glb', K * 1.4, 0.4],
  barrel: [S + 'barrel.glb', K * 1.2, 0.35], box: [S + 'box.glb', K * 1.4, 0.35], boxL: [S + 'box-large.glb', K * 1.4, 0.45],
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
};
export const WORLD_MODELS = [...new Set(Object.values(PROPS).map((p) => p[0]))];

const WATER_ZONE = (z) => z.biome === 'pond';

export class World {
  constructor(scene) {
    this.scene = scene;
    this.colliders = []; // {x, z, r, root, canopy}
    this.half = WORLD_SIZE / 2;
    this.time = 0;
    this.fires = [];   // {pos, light?, rate}
    this.wisps = [];   // ateş böcekleri / ruh ışıkları
    this.paths = ZONES.map((z) => ({ x: z.x, z: z.z }));
    this.#sky();
    this.#particles();
    this.#ground();
    this.#water();
    this.#camp();
    this.#biomes();
    this.#nature();
    this.#zoneMarkers();
  }

  /* ---------------- Gökyüzü, ışık, sis ---------------- */
  #sky() {
    const horizon = new THREE.Color(0xcfe3ee);
    this.scene.background = horizon;
    this.scene.fog = new THREE.Fog(horizon, 50, 125);
    // Gradyan gök kubbesi (kamerayı takip eder)
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(400, 24, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { top: { value: new THREE.Color(0x4f97d9) }, mid: { value: new THREE.Color(0x9cc9ea) }, bottom: { value: horizon } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP;
          void main(){ float h = vP.y; vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.6, h)) : mix(bottom, mid, smoothstep(-0.02, 0.12, h));
          gl_FragColor = vec4(c, 1.0); }`,
      }),
    );
    dome.renderOrder = -1;
    dome.frustumCulled = false;
    this.scene.add(dome);
    this.dome = dome;

    const hemi = new THREE.HemisphereLight(0xdff0ff, 0x5a6b3a, 1.15);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe9c4, 2.3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const s = 26;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 120 });
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);
    this.sun = sun;
    this.sunOffset = new THREE.Vector3(32, 46, 18);
  }

  /* ---------------- Zemin: doku + bölge/yol renkleri ---------------- */
  #groundTexture() {
    const n = 256, cv = document.createElement('canvas');
    cv.width = cv.height = n;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#7f9c5a';
    ctx.fillRect(0, 0, n, n);
    const r = rng(99);
    // Çimen lekeleri ve kısa sap çizgileri
    for (let i = 0; i < 1800; i++) {
      const x = r() * n, y = r() * n, l = 0.44 + r() * 0.12;
      ctx.fillStyle = `hsla(${80 + r() * 16}, ${28 + r() * 14}%, ${l * 100}%, 0.7)`;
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
    return tex;
  }

  /** Noktanın kamp→bölge yollarına uzaklığı */
  pathDist(x, z) {
    let best = Infinity;
    for (const p of this.paths) {
      const len2 = p.x * p.x + p.z * p.z;
      const t = Math.max(0, Math.min(1, (x * p.x + z * p.z) / len2));
      // hafif kıvrımlı yol
      const wob = Math.sin(t * 9 + p.x) * 2.2 * Math.sin(t * Math.PI);
      const nx = -p.z / Math.sqrt(len2), nz = p.x / Math.sqrt(len2);
      const px = p.x * t + nx * wob - x, pz = p.z * t + nz * wob - z;
      best = Math.min(best, Math.hypot(px, pz));
    }
    return best;
  }

  zoneAt(x, z, pad = 0) {
    for (const zn of ZONES) if (Math.hypot(x - zn.x, z - zn.z) < zn.r + pad) return zn;
    return null;
  }

  #ground() {
    const size = WORLD_SIZE + 120;
    const seg = 170;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const colors = [];
    const r = rng(7);
    const c = new THREE.Color();
    const dirt = new THREE.Color(0xb59a6a), dark = new THREE.Color(0x5d5a48), sand = new THREE.Color(0xd8c48e), moss = new THREE.Color(0x6c7a4c);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const n = Math.sin(x * 0.09) * Math.cos(z * 0.07) * 0.5 + Math.sin((x + z) * 0.031) * 0.5;
      const v = 0.92 + n * 0.1 + (r() - 0.5) * 0.06;
      c.setRGB(v, v * (1.0 + n * 0.03), v * 0.95);
      // Yollar
      const pd = this.pathDist(x, z);
      if (pd < 2.4) c.lerp(dirt, 0.8 * (1 - Math.max(0, pd - 1.2) / 1.2));
      // Bölge zeminleri
      for (const zn of ZONES) {
        const d = Math.hypot(x - zn.x, z - zn.z);
        const k = Math.max(0, 1 - d / (zn.r * 1.35));
        if (!k) continue;
        const col = zn.biome === 'graveyard' || zn.biome === 'crypt' ? dark : zn.biome === 'haunted' ? moss : zn.biome === 'pond' ? sand : dirt;
        c.lerp(col, Math.min(1, k * 1.4) * (zn.biome === 'meadow' ? 0.15 : 0.6));
      }
      // Kamp alanı
      const dc = Math.hypot(x, z);
      if (dc < 11) c.lerp(dirt, 0.75 * Math.min(1, (11 - dc) / 4));
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const tex = this.#groundTexture();
    tex.repeat.set(size / 7, size / 7);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex });
    const ground = new THREE.Mesh(geo, mat);
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  /* ---------------- Gölet (yengeç bölgesi) ---------------- */
  #water() {
    for (const zn of ZONES.filter(WATER_ZONE)) {
      const mat = new THREE.MeshLambertMaterial({ color: 0x4fa3c7, transparent: true, opacity: 0.78, emissive: 0x0b3550 });
      const w = new THREE.Mesh(new THREE.CircleGeometry(zn.r * 0.55, 40), mat);
      w.rotation.x = -Math.PI / 2;
      w.position.set(zn.x - zn.r * 0.2, 0.04, zn.z + zn.r * 0.15);
      w.receiveShadow = true;
      this.scene.add(w);
      this.water = { mesh: w, mat };
    }
  }

  /* ---------------- Yerleştirme yardımcıları ---------------- */
  prop(key, x, z, rot = 0, { scale = 1, collide = true } = {}) {
    const [model, size, col] = PROPS[key];
    const { root } = instantiate(model, size * scale, { measure: 'scale' });
    root.position.set(x, 0, z);
    root.rotation.y = rot;
    this.#freeze(root);
    this.scene.add(root);
    if (collide && col) this.colliders.push({ x, z, r: col * scale, root, canopy: Math.max(col * scale, 1.5) });
    return root;
  }

  #freeze(root) {
    root.updateMatrixWorld(true);
    root.traverse((o) => { o.matrixAutoUpdate = false; });
  }

  /** Ateş (parçacık + isteğe bağlı ışık) */
  fire(x, y, z, { light = false, size = 1 } = {}) {
    const f = { pos: new THREE.Vector3(x, y, z), rate: 18 * size, acc: 0, size };
    if (light) {
      const l = new THREE.PointLight(0xff9a3c, 14, 13, 1.6);
      l.position.set(x, y + 0.8, z);
      this.scene.add(l);
      f.light = l;
    }
    // sıcak ışık halesi
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dotTex, color: 0xff9a3c, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.set(x, y + 0.35 * size, z);
    glow.scale.setScalar(1.8 * size);
    this.scene.add(glow);
    f.glow = glow;
    this.fires.push(f);
  }

  /* ---------------- Başlangıç kampı ---------------- */
  #camp() {
    this.prop('campfire', 0, -3.2);
    this.fire(0, 0.15, -3.2, { light: true });
    this.prop('tent', -5.5, -5.5, 0.6);
    this.prop('tentS', 5.2, -6, -0.7);
    this.prop('stall', -6.8, 4.2, 2.2);
    this.prop('anvil', 6.4, 2.6, -2.0);
    this.prop('barrel', 7.6, 0.8); this.prop('barrel', 8.1, 1.8);
    this.prop('box', -8.4, 1.4, 0.3); this.prop('boxL', -8.6, 0.0, 0.1);
    this.prop('chest', 2.2, -7.6, 3.4);
    this.prop('cart', -2.4, -8.2, 1.6);
    this.prop('sign', 3.2, 2.8, -0.8);
    this.prop('lantern', -3.2, 6.6, 0); this.prop('lantern', 4.4, 6.4, 0);
    this.prop('banner', -8, -3, 1.2); this.prop('banner', 8, -3.5, -1.2);
    // Çit yayı (girişler açık)
    for (let a = 0; a < Math.PI * 2; a += 0.21) {
      const deg = (a * 180) / Math.PI;
      if ((deg > 60 && deg < 110) || (deg > 200 && deg < 250) || deg > 330 || deg < 20) continue;
      this.prop('fenceW', Math.cos(a) * 10.5, Math.sin(a) * 10.5, -a, { collide: false });
    }
  }

  /* ---------------- Bölge süslemeleri ---------------- */
  #biomes() {
    const r = rng(4242);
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
    for (const zn of ZONES) {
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
      } else if (zn.biome === 'meadow') {
        this.wispCloud(zn.x, zn.z, zn.r * 1.3, 10, 0xfff3a0);
      }
    }
  }

  /* ---------------- Doğa: ağaç/kaya (çarpışmalı) + çimen/çiçek (instanced) ---------------- */
  #nature() {
    const r = rng(1234);
    const blocked = (x, z, pad, big) => {
      if (Math.hypot(x, z) < 12 + pad) return true; // başlangıç kampı
      if (this.pathDist(x, z) < (big ? 3.2 : 1.6)) return true;
      for (const zn of ZONES) {
        const d = Math.hypot(x - zn.x, z - zn.z);
        if (d < zn.r * (big ? 1.2 : 0.75) + pad) return true;
        if (WATER_ZONE(zn) && d < zn.r * 0.7) return true;
        if (!big && zn.biome !== 'meadow' && zn.biome !== 'forest' && d < zn.r * 1.3) return true;
      }
      return false;
    };
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const n of NATURE) {
      const big = !!n.collide;
      const placed = [];
      for (let i = 0; i < n.count; i++) {
        let x, z, tries = 0;
        do {
          x = (r() - 0.5) * (WORLD_SIZE + (big ? 40 : 10));
          z = (r() - 0.5) * (WORLD_SIZE + (big ? 40 : 10));
          tries++;
        } while (tries < 25 && (blocked(x, z, big ? 1 : 0, big) || (big && this.colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 2.5))));
        if (tries >= 25) continue;
        placed.push([x, z, 0.75 + r() * 0.5, r() * Math.PI * 2]);
      }
      if (big) {
        for (const [x, z, scale, rot] of placed) {
          const { root } = instantiate(n.model, n.size * scale, { measure: 'scale' });
          root.position.set(x, 0, z);
          root.rotation.y = rot;
          this.#freeze(root);
          this.scene.add(root);
          this.colliders.push({ x, z, r: n.collide * scale, root, canopy: n.canopy ? n.canopy * scale : 1.2 });
        }
      } else {
        // Küçük süsler: model başına tek çizim çağrısı
        const { root } = instantiate(n.model, n.size, { measure: 'scale' });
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
          this.scene.add(im);
        });
      }
    }
  }

  #zoneMarkers() {
    // Bölge sınırını belli eden soluk halka
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf0c66a, transparent: true, opacity: 0.22, depthWrite: false });
    for (const zn of ZONES) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(zn.r - 0.12, zn.r + 0.12, 64), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(zn.x, 0.05, zn.z);
      this.scene.add(ring);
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
    this.scene.add(this.points);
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
          : { color: Math.random() < 0.5 ? 0xff7a1a : 0xffb53a, count: 1, speed: 0.25, up: 1.6, gravity: 0.6, life: 0.7, size: 0.45 * f.size, spread: 0.35 * f.size });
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
    const h = this.half - 2;
    pos.x = THREE.MathUtils.clamp(pos.x, -h, h);
    pos.z = THREE.MathUtils.clamp(pos.z, -h, h);
  }

  /** Kamera ile karakter arasındaki ağaç/kayaları bulur (kamera bunlardan önce durur) */
  cameraBlock(from, to, ray) {
    const dx = to.x - from.x, dz = to.z - from.z;
    const len2 = dx * dx + dz * dz || 1;
    const cand = [];
    for (const c of this.colliders) {
      // xz düzleminde doğru parçasına uzaklık
      const t = Math.max(0, Math.min(1, ((c.x - from.x) * dx + (c.z - from.z) * dz) / len2));
      const px = from.x + dx * t - c.x, pz = from.z + dz * t - c.z;
      if (px * px + pz * pz < (c.canopy + 0.5) ** 2) cand.push(c.root);
    }
    if (!cand.length) return Infinity;
    const dir = new THREE.Vector3().subVectors(to, from);
    const far = dir.length();
    ray.set(from, dir.normalize());
    ray.far = far;
    const hit = ray.intersectObjects(cand, true)[0];
    return hit ? hit.distance : Infinity;
  }

  update(target, dt = 0.016, camera = null) {
    this.time += dt;
    this.sun.position.copy(target).add(this.sunOffset);
    this.sun.target.position.copy(target);
    if (camera) this.dome.position.copy(camera.position);
    if (this.water) this.water.mat.emissive.setHSL(0.55, 0.7, 0.1 + Math.sin(this.time * 1.5) * 0.02);
    this.#updateParticles(dt, target);
  }
}
