import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const BASE = './models/';
// Bazı barındırmalar .glb sunmaz; o durumda build:artifact modelleri .json glTF'e çevirir
const EXT = import.meta.env.VITE_MODEL_EXT || '';
const loader = new GLTFLoader();
const cache = new Map();

export async function loadAll(paths, onProgress) {
  let done = 0;
  await Promise.all(paths.map(async (p) => {
    const gltf = EXT ? await loadJsonGltf(BASE + p.replace(/\.glb$/, EXT)) : await loader.loadAsync(BASE + p);
    gltf.scene.traverse((o) => {
      if (o.isSkinnedMesh) o.frustumCulled = false; // animasyonlu modellerde sınır küresi hatalı olabiliyor
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        // Quaternius modelleri metalik görünebiliyor, mobilde ucuz ve canlı kalsın
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { if (m) { m.metalness = 0; m.roughness = 0.9; } });
      }
    });
    cache.set(p, gltf);
    onProgress?.(++done / paths.length);
  }));
}

/**
 * JSON'a gömülü glTF'i yükler. Bazı barındırmalar (CSP) data: URI isteklerini engellediği için
 * base64 tampon burada çözülür ve bellekte GLB'ye geri paketlenip parse edilir.
 */
async function loadJsonGltf(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const json = await res.json();
  let bin = new Uint8Array(0);
  const buf = json.buffers?.[0];
  if (buf?.uri?.startsWith('data:')) {
    const b64 = buf.uri.slice(buf.uri.indexOf(',') + 1);
    const raw = atob(b64);
    bin = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
    delete buf.uri;
  }
  const enc = new TextEncoder().encode(JSON.stringify(json));
  const jsonLen = (enc.length + 3) & ~3, binLen = (bin.length + 3) & ~3;
  const total = 12 + 8 + jsonLen + (bin.length ? 8 + binLen : 0);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jsonLen, true); dv.setUint32(16, 0x4e4f534a, true);
  out.set(enc, 20); out.fill(0x20, 20 + enc.length, 20 + jsonLen);
  if (bin.length) {
    const o = 20 + jsonLen;
    dv.setUint32(o, binLen, true); dv.setUint32(o + 4, 0x004e4942, true);
    out.set(bin, o + 8);
  }
  return loader.parseAsync(out.buffer, '');
}

/**
 * Modeli kopyalar, ayağı y=0'a oturacak, ölçüsü `size` (en büyük kenar) olacak şekilde
 * bir sarmalayıcı grup içine yerleştirir.
 * @returns {{ root: THREE.Group, model: THREE.Object3D, clips: THREE.AnimationClip[] }}
 */
export function instantiate(path, size, { measure = 'max' } = {}) {
  const gltf = cache.get(path);
  if (!gltf) throw new Error('Model yüklenmedi: ' + path);
  const model = SkeletonUtils.clone(gltf.scene);
  const root = new THREE.Group();
  root.add(model);
  if (!gltf._norm) gltf._norm = {};
  const key = measure + size;
  if (!gltf._norm[key]) {
    const box = measureBox(gltf.scene, gltf.animations);
    const dims = box.getSize(new THREE.Vector3());
    const ref = measure === 'height' ? dims.y : Math.max(dims.x, dims.y, dims.z);
    const s = size / (ref || 1);
    const center = box.getCenter(new THREE.Vector3());
    gltf._norm[key] = { s, offset: new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s) };
  }
  const n = gltf._norm[key];
  model.scale.multiplyScalar(n.s);
  model.position.copy(n.offset);
  return { root, model, clips: gltf.animations };
}

// Skinned mesh'ler için kemik pozisyonlarını hesaba katan sınır kutusu
function measureBox(scene, clips = []) {
  // Bazı modellerin dinlenme pozu yan yatık; ölçümü bekleme (idle) pozunda yap
  let mixer = null;
  const idle = clips.find((c) => /idle|flying/i.test(c.name)) || clips[0];
  if (idle) { mixer = new THREE.AnimationMixer(scene); mixer.clipAction(idle).play(); mixer.update(0); }
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  let skinned = false;
  scene.traverse((o) => {
    if (o.isSkinnedMesh) {
      skinned = true;
      const pos = o.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 400));
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i);
        o.applyBoneTransform(i, v);
        v.applyMatrix4(o.matrixWorld);
        if (Number.isFinite(v.x + v.y + v.z)) box.expandByPoint(v);
      }
    }
  });
  if (!skinned || box.isEmpty()) box.setFromObject(scene);
  if (mixer) { mixer.stopAllAction(); mixer.uncacheRoot(scene); scene.updateMatrixWorld(true); }
  return box;
}

export function findClip(clips, suffix) {
  if (!suffix) return null;
  return clips.find((c) => c.name === suffix || c.name.endsWith('|' + suffix)) || null;
}

/** Eşya modellerinden envanter ikonları üretir (dataURL). */
export function makeIcons(itemDefs) {
  const size = 96;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(size, size);
  r.setPixelRatio(1);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2));
  const dl = new THREE.DirectionalLight(0xffffff, 2);
  dl.position.set(2, 3, 4);
  scene.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
  const icons = {};
  for (const [id, def] of Object.entries(itemDefs)) {
    const { root } = instantiate(def.model, 1);
    root.rotation.set(0.35, -0.6, 0.15);
    scene.add(root);
    const box = new THREE.Box3().setFromObject(root);
    const c = box.getCenter(new THREE.Vector3());
    const rad = box.getSize(new THREE.Vector3()).length() / 2;
    cam.position.set(c.x, c.y, c.z + rad / Math.tan(THREE.MathUtils.degToRad(15)) * 0.82);
    cam.lookAt(c);
    r.render(scene, cam);
    icons[id] = r.domElement.toDataURL();
    scene.remove(root);
  }
  r.dispose();
  r.forceContextLoss?.();
  return icons;
}

/** Yaratık portreleri (dost listesi için). */
export function makePortraits(monsterDefs) {
  const size = 64;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(size, size);
  r.setPixelRatio(1);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.4));
  const cam = new THREE.PerspectiveCamera(35, 1, 0.01, 50);
  const out = {};
  for (const [id, def] of Object.entries(monsterDefs)) {
    const { root, model, clips } = instantiate(def.model, 1);
    root.rotation.y = 1.1;
    const idle = clips.find((c) => /idle|flying/i.test(c.name));
    if (idle) { const mx = new THREE.AnimationMixer(model); mx.clipAction(idle).play(); mx.update(0.2); }
    scene.add(root);
    const box = measureBox(root);
    const c = box.getCenter(new THREE.Vector3());
    const rad = box.getSize(new THREE.Vector3()).length() / 2;
    cam.position.set(c.x + rad * 0.2, c.y + rad * 0.6, c.z + rad * 2.1);
    cam.lookAt(c);
    r.render(scene, cam);
    out[id] = r.domElement.toDataURL();
    scene.remove(root);
  }
  r.dispose();
  r.forceContextLoss?.();
  return out;
}
