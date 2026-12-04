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

export class World {
  constructor(scene) {
    this.scene = scene;
    this.colliders = []; // {x, z, r}
    this.half = WORLD_SIZE / 2;
    this.#sky();
    this.#ground();
    this.#nature();
    this.#zoneMarkers();
  }

  #sky() {
    this.scene.background = new THREE.Color(0x9cc8e8);
    this.scene.fog = new THREE.Fog(0xa9cfe6, 55, 130);
    const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x3a4a22, 1.0);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const s = 24;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 120 });
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);
    this.sun = sun;
    this.sunOffset = new THREE.Vector3(30, 50, 20);
  }

  #ground() {
    const size = WORLD_SIZE + 80;
    const seg = 110;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const colors = [];
    const r = rng(7);
    const c = new THREE.Color();
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const n = Math.sin(x * 0.09) * Math.cos(z * 0.07) * 0.5 + Math.sin((x + z) * 0.031) * 0.5;
      const edge = Math.max(Math.abs(x), Math.abs(z)) > this.half ? 1 : 0;
      c.setHSL(0.26 + n * 0.03 + (r() - 0.5) * 0.015, 0.5 - edge * 0.15, 0.26 + n * 0.04 + (r() - 0.5) * 0.025);
      // Bölge zeminleri hafif toprak rengi
      for (const zn of ZONES) {
        const d = Math.hypot(x - zn.x, z - zn.z);
        if (d < zn.r) c.lerp(new THREE.Color(0x7a6a45), 0.35 * (1 - d / zn.r));
      }
      // Başlangıç yolu / kamp alanı
      const dc = Math.hypot(x, z);
      if (dc < 8) c.lerp(new THREE.Color(0x8a7a55), 0.5 * (1 - dc / 8));
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const ground = new THREE.Mesh(geo, mat);
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  #nature() {
    const r = rng(1234);
    const blocked = (x, z, pad) => {
      if (Math.hypot(x, z) < 10 + pad) return true; // başlangıç kampı
      for (const zn of ZONES) if (Math.hypot(x - zn.x, z - zn.z) < zn.r * 0.8 + pad) return true;
      return false;
    };
    for (const n of NATURE) {
      const big = !!n.collide;
      for (let i = 0; i < n.count; i++) {
        let x, z, tries = 0;
        do {
          x = (r() - 0.5) * (WORLD_SIZE + (big ? 40 : 0));
          z = (r() - 0.5) * (WORLD_SIZE + (big ? 40 : 0));
          tries++;
        } while (tries < 20 && (blocked(x, z, big ? 2 : -3) || (big && this.colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 2.5))));
        const scale = 0.75 + r() * 0.5;
        const { root } = instantiate(n.model, n.size * scale, { measure: 'height' });
        root.position.set(x, 0, z);
        root.rotation.y = r() * Math.PI * 2;
        if (!big) root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
        root.updateMatrixWorld(true);
        root.matrixAutoUpdate = false;
        root.traverse((o) => { o.matrixAutoUpdate = false; });
        this.scene.add(root);
        if (big) this.colliders.push({ x, z, r: n.collide * scale, root, canopy: n.size > 3 ? n.size * scale * 0.45 : n.size * scale });
      }
    }
    // Harita sınırı: kenarlarda yoğun ağaç duvarı zaten var, ayrıca görünmez sınır uygulanır
  }

  #zoneMarkers() {
    // Bölge sınırını belli eden taş halkası
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xc9a25a, transparent: true, opacity: 0.25, depthWrite: false });
    for (const zn of ZONES) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(zn.r - 0.15, zn.r + 0.15, 64), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(zn.x, 0.03, zn.z);
      this.scene.add(ring);
    }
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

  update(target) {
    this.sun.position.copy(target).add(this.sunOffset);
    this.sun.target.position.copy(target);
  }
}
