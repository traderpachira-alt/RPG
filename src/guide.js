// Yön gösterici: oyuncunun önünde zeminde akan oklar + hedefte ışık sütunu.
// Hedef: haritada konulan işaret (pin) ya da aktif görevin hedefi.
import * as THREE from 'three';
import { MAPS, BUILDINGS, NPCS } from './config.js';

export const GUIDE_COLORS = { pin: 0x5fd8ff, quest: 0xffc94a };

/** from haritasından to haritasına giden ilk geçidin indeksi (BFS) */
export function portalToward(from, to) {
  if (from === to) return -1;
  const prev = { [from]: null }, q = [from];
  while (q.length) {
    const m = q.shift();
    if (m === to) break;
    for (const pt of MAPS[m].portals) if (!(pt.to in prev)) { prev[pt.to] = m; q.push(pt.to); }
  }
  if (!(to in prev)) return -1;
  let step = to;
  while (prev[step] !== from) step = prev[step];
  return MAPS[from].portals.findIndex((p) => p.to === step);
}

/** Aktif görevin bu haritadaki hedef noktası */
export function questTarget(game) {
  const qs = game.quests, q = qs.q, mapId = game.mapId, map = MAPS[mapId];
  const via = (toMap, label) => {
    const i = portalToward(mapId, toMap);
    if (i < 0) return null;
    const pt = map.portals[i];
    return { x: pt.x, z: pt.z, r: 3, portal: i, label: `${label} · ${MAPS[pt.to].name} geçidi` };
  };
  if (qs.status === 'end' || !q) return null;
  if (qs.status === 'avail' || qs.status === 'ready') {
    const where = qs.hereMap, n = NPCS[where].quest;
    if (mapId !== where) return via(where, n.name);
    return { x: n.x, z: n.z, r: 3, label: n.name };
  }
  if (q.kind === 'upgrade') { const sm = NPCS[mapId].smith; return { x: sm.x, z: sm.z, r: 3, label: sm.name }; }
  if (q.kind === 'kill') {
    const zs = map.zones.filter((z) => z.type === q.type);
    if (zs.length) {
      const p = game.player.pos;
      const z = zs.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b));
      return { x: z.x, z: z.z, r: z.r, zone: true, label: q.title };
    }
    const home = Object.values(MAPS).find((m) => m.zones.some((z) => z.type === q.type));
    return home ? via(home.id, q.title) : null;
  }
  if (q.kind === 'build') {
    if (mapId !== 'vadi') return via('vadi', q.title);
    const b = BUILDINGS[q.b];
    return { x: b.x, z: b.z, r: 3, label: q.title };
  }
  if (q.kind === 'map') return via(q.map, q.title);
  return null; // çağırma görevi: her yerde yapılabilir
}

export class Guide {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    // Ok (V) şekli, zemine yatık, -Z yönünü gösterir
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.55); sh.lineTo(0.62, -0.05); sh.lineTo(0.42, -0.25); sh.lineTo(0, 0.17); sh.lineTo(-0.42, -0.25); sh.lineTo(-0.62, -0.05); sh.closePath();
    const geo = new THREE.ShapeGeometry(sh);
    geo.rotateX(-Math.PI / 2);
    this.chev = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      m.renderOrder = 4;
      this.group.add(m); this.chev.push(m);
    }
    // Hedefte ışık sütunu + zemin halkası
    this.beamMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    this.beacon = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.8, 16, 14, 1, true), this.beamMat);
    beam.position.y = 8;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 40), this.beamMat);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
    this.beacon.add(beam, ring);
    this.beacon.renderOrder = 4;
    this.ring = ring;
    this.group.add(this.beacon);
    this.t = 0;
    this.color = new THREE.Color();
  }

  /** target: {x, z, r, kind} | null */
  update(dt, player, target) {
    this.t += dt;
    const show = target && !player.dead;
    this.group.visible = !!show;
    if (!show) return;
    this.color.setHex(GUIDE_COLORS[target.kind]);
    const dx = target.x - player.pos.x, dz = target.z - player.pos.z, d = Math.hypot(dx, dz);
    // hedef ışığı
    this.beamMat.color.copy(this.color);
    this.beacon.position.set(target.x, 0, target.z);
    this.beacon.visible = d > 5;
    this.beamMat.opacity = 0.28 + Math.sin(this.t * 3) * 0.08;
    this.ring.scale.setScalar(1 + (this.t * 0.8 % 1) * 0.6);
    // zemindeki akan oklar (hedefe yakınken gizlenir)
    const near = d < Math.max(4, (target.r || 3) * 0.8);
    const yaw = Math.atan2(-dx, -dz), ux = dx / (d || 1), uz = dz / (d || 1);
    const ph = (this.t * 1.1) % 1;
    this.chev.forEach((m, i) => {
      m.visible = !near;
      const k = i + ph;
      const dist = 1.9 + k * 1.25;
      m.position.set(player.pos.x + ux * dist, 0.09, player.pos.z + uz * dist);
      m.rotation.y = yaw;
      m.material.color.copy(this.color);
      m.material.opacity = Math.sin((k / 4) * Math.PI) * 0.85;
    });
  }
}
