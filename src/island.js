// Her harita bir ada: kıyı şeridi açıya bağlı yarıçap R(θ) ile tanımlanır.
// Kıyı; bölgeleri, geçitleri ve üssü her zaman içine alacak şekilde genişletilir.
import * as THREE from 'three';

const N = 720; // açısal örnek sayısı
const TAU = Math.PI * 2;

export class Island {
  constructor(map, rand) {
    const half = map.size / 2;
    this.maxR = half * 1.5;
    const ph = [rand() * TAU, rand() * TAU, rand() * TAU, rand() * TAU];
    // Gereken alanlar: (konum, gereken yarıçap)
    const need = [];
    const add = (x, z, pad) => { const d = Math.hypot(x, z); need.push({ a: Math.atan2(z, x), d, n: d + pad, w: Math.max(0.12, Math.atan2(pad * 1.4, Math.max(d, 1))) }); };
    for (const zn of map.zones) add(zn.x, zn.z, zn.r * 1.5 + 10);
    for (const pt of map.portals) add(pt.x, pt.z, 13);
    add(map.hub.x, map.hub.z, map.hub.r + 12);
    const r = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      let R = half * (0.9 + 0.06 * Math.sin(3 * a + ph[0]) + 0.04 * Math.sin(5 * a + ph[1]) + 0.025 * Math.sin(9 * a + ph[2]) + 0.012 * Math.sin(17 * a + ph[3]));
      for (const f of need) {
        let da = Math.abs(a - f.a) % TAU; if (da > Math.PI) da = TAU - da;
        if (da < f.w) R = Math.max(R, f.n - (da / f.w) ** 2 * Math.max(0, f.n - R) * 0.9);
      }
      r[i] = Math.min(R, this.maxR - 6);
    }
    // yumuşat
    for (let pass = 0; pass < 6; pass++) {
      const c = r.slice();
      for (let i = 0; i < N; i++) r[i] = Math.max(c[i], (c[(i + N - 2) % N] + c[(i + N - 1) % N] + c[i] + c[(i + 1) % N] + c[(i + 2) % N]) / 5);
    }
    this.r = r;
    // Kıyı çizgisi (mini harita için)
    this.pts = [];
    for (let i = 0; i < N; i += 4) { const a = (i / N) * TAU; this.pts.push([Math.cos(a) * r[i], Math.sin(a) * r[i]]); }
    // GPU için: yarıçap 16 bit olarak RG kanallarında
    const data = new Uint8Array(N * 4);
    for (let i = 0; i < N; i++) {
      const v = Math.round((r[i] / this.maxR) * 65535);
      data[i * 4] = v >> 8; data[i * 4 + 1] = v & 255; data[i * 4 + 3] = 255;
    }
    this.tex = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat);
    this.tex.wrapS = THREE.RepeatWrapping;
    this.tex.needsUpdate = true;
  }

  /** θ açısındaki kıyı yarıçapı (doğrusal ara değer) */
  R(a) {
    let f = (((a % TAU) + TAU) % TAU) / TAU * N;
    const i = Math.floor(f) % N; f -= Math.floor(f);
    return this.r[i] * (1 - f) + this.r[(i + 1) % N] * f;
  }
  /** Noktanın kıyıya işaretli uzaklığı (içeride negatif) */
  shore(x, z) { return Math.hypot(x, z) - this.R(Math.atan2(z, x)); }
  /** Konumu adanın içinde tutar */
  clamp(pos, margin = 2.5) {
    const d = Math.hypot(pos.x, pos.z), lim = this.R(Math.atan2(pos.z, pos.x)) - margin;
    if (d > lim) { pos.x *= lim / d; pos.z *= lim / d; }
  }
}

/** Kıyıda köpüren, dalgalanan deniz */
export function makeSea(island, theme) {
  const W = theme.water || {};
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    t: { value: 0 },
    shallow: { value: new THREE.Color(W.shallow ?? 0x5fd0d8) },
    deep: { value: new THREE.Color(W.deep ?? 0x1d6f9e) },
    foam: { value: new THREE.Color(W.foam ?? 0xf4fbff) },
    maxR: { value: island.maxR },
    shoreTex: { value: island.tex },
  }]);
  const mat = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 vW;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float t; uniform vec3 shallow; uniform vec3 deep; uniform vec3 foam; uniform float maxR; uniform sampler2D shoreTex;
      varying vec2 vW;
      #include <fog_pars_fragment>
      float shoreR(float a) {
        vec4 s = texture2D(shoreTex, vec2(a / 6.2831853 + 0.5 / 720.0, 0.5));
        return (s.r * 255.0 * 256.0 + s.g * 255.0) / 65535.0 * maxR;
      }
      void main() {
        float a = atan(vW.y, vW.x); if (a < 0.0) a += 6.2831853;
        float s = length(vW) - shoreR(a);           // kıyıya uzaklık (m)
        float depth = smoothstep(0.0, 34.0, s);
        vec3 c = mix(shallow, deep, depth);
        // küçük dalgacıklar
        float w = sin(vW.x * 0.55 + t * 1.3) * sin(vW.y * 0.47 - t * 1.1) + sin((vW.x + vW.y) * 0.9 + t * 2.0) * 0.5;
        c += vec3(0.06, 0.08, 0.09) * smoothstep(0.6, 1.4, w) * (1.0 - depth * 0.6);
        // kıyıya vuran köpük şeritleri
        float wob = sin(a * 37.0 + t * 0.8) * 0.5 + sin(a * 91.0 - t * 1.3) * 0.3;
        float band = sin(s * 1.4 - t * 2.2 + wob) * 0.5 + 0.5;
        float f = smoothstep(5.5, 0.6, s + wob) * smoothstep(0.35, 0.85, band);
        f = max(f, smoothstep(1.6, 0.4, s + wob * 0.5));
        c = mix(c, foam, clamp(f, 0.0, 1.0) * 0.85);
        float alpha = mix(0.78, 0.96, depth);
        gl_FragColor = vec4(c, alpha);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const geo = new THREE.PlaneGeometry(1400, 1400, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -0.22;
  mesh.renderOrder = 1;
  return { mesh, mat, geo };
}
