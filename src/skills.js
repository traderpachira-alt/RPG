// Seviye ile açılan nekromant yetenekleri
import * as THREE from 'three';
import { SKILLS } from './config.js';
import { dist2D } from './entities.js';

const tmp = new THREE.Vector3();

export class Skills {
  constructor(game) {
    this.game = game;
    this.cds = { shield: 0, nova: 0, drain: 0, giant: 0 };
    this.shield = null; // {hp, max, t, bones: Group}
    this.drainFx = null; // {target, t, tick, beam}
  }

  unlocked(id) { return this.game.player.level >= SKILLS[id].lvl; }
  cdMul() { return 1 - (this.game.player.cdr || 0); }
  /** Kalan / toplam bekleme */
  cdInfo(id) { return [Math.max(0, this.cds[id]), SKILLS[id].cd * this.cdMul()]; }

  cast(id) {
    const g = this.game, p = g.player, s = SKILLS[id];
    if (p.dead) return;
    if (!this.unlocked(id)) { g.ui.log(`${s.name} Sv.${s.lvl}'de açılır`, 'bad'); return; }
    if (this.cds[id] > 0) return;
    let ok = false;
    if (id === 'shield') ok = this.#shield();
    else if (id === 'nova') ok = this.#nova();
    else if (id === 'drain') ok = this.#drain();
    else if (id === 'giant') ok = g.raiseGiant();
    if (ok) this.cds[id] = s.cd * this.cdMul();
  }

  /* ---- Kemik Kalkanı ---- */
  #shield() {
    const g = this.game, p = g.player, s = SKILLS.shield;
    this.#dropShield();
    const bones = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0xf1ead6, emissive: 0x2a3a30 });
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.09), mat);
      const k1 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.12), mat); k1.position.y = 0.22;
      const k2 = k1.clone(); k2.position.y = -0.22;
      b.add(shaft, k1, k2);
      b.userData.a = (i / 7) * Math.PI * 2;
      b.userData.h = 0.7 + (i % 3) * 0.35;
      bones.add(b);
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.12, 40), new THREE.MeshBasicMaterial({ color: 0x9dffc8, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
    bones.add(ring);
    g.scene.add(bones);
    const max = Math.round(s.absorb(p.level) * g.progress.skillMul('shield'));
    this.shield = { hp: max, max, t: s.dur, bones, ring, mat };
    p.play('summon', 0.08, true); p.atkLock = 0.35;
    g.world.emit(tmp.set(p.pos.x, 1, p.pos.z), { color: 0xf1ead6, count: 30, speed: 3, up: 2, gravity: -2, life: 0.7, size: 0.25, spread: 0.6 });
    g.ui.floatText(p.pos, `Kalkan ${max}`, 'info', 2.4);
    return true;
  }
  #dropShield() {
    if (!this.shield) return;
    const sh = this.shield;
    this.game.world.emit(tmp.set(this.game.player.pos.x, 1, this.game.player.pos.z), { color: 0xf1ead6, count: 20, speed: 3.5, up: 1.5, gravity: -6, life: 0.6, size: 0.22, spread: 0.8 });
    sh.bones.removeFromParent();
    sh.bones.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    this.shield = null;
  }
  /** Oyuncuya gelen hasarı emer, kalan hasarı döndürür */
  absorb(n) {
    const sh = this.shield;
    if (!sh) return n;
    const a = Math.min(sh.hp, n);
    sh.hp -= a;
    if (sh.hp <= 0) this.#dropShield();
    return n - a;
  }

  /* ---- Ruh Patlaması ---- */
  #nova() {
    const g = this.game, p = g.player, s = SKILLS.nova;
    p.play('attack', 0.05, true); p.atkLock = 0.4;
    const col = p.auraColor ?? 0x7dffb0;
    // Yere yayılan şok dalgası
    const geo = new THREE.RingGeometry(0.6, 1, 48);
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = -Math.PI / 2; ring.position.set(p.pos.x, 0.1, p.pos.z);
    g.scene.add(ring);
    g.burstFx(tmp.set(p.pos.x, 1, p.pos.z).clone(), 1.6, col);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.world.emit(tmp.set(p.pos.x + Math.cos(a) * 1.2, 0.5, p.pos.z + Math.sin(a) * 1.2), { color: col, count: 2, speed: 7, up: 1, gravity: -2, life: 0.6, size: 0.35, spread: 0.2 });
    }
    const t0 = performance.now();
    const step = () => {
      const t = (performance.now() - t0) / 450;
      ring.scale.setScalar(0.5 + t * s.radius);
      mat.opacity = 0.9 * (1 - t);
      if (t < 1) requestAnimationFrame(step); else { ring.removeFromParent(); geo.dispose(); mat.dispose(); }
    };
    step();
    let hits = 0;
    for (const m of g.monsters) {
      if (m.dead || m.team !== 'enemy') continue;
      const d = dist2D(m.pos, p.pos);
      if (d > s.radius + m.radius) continue;
      const { n, crit } = p.rollDmg();
      tmp.set(m.pos.x - p.pos.x, 0, m.pos.z - p.pos.z).normalize();
      m.pos.addScaledVector(tmp, 1.6);
      g.world.resolve(m.pos, m.radius);
      m.takeDamage(Math.round(n * s.mul * g.progress.skillMul('nova')), p, g, crit);
      hits++;
    }
    if (!hits) g.ui.log('Ruh Patlaması boşa gitti.', '');
    return true;
  }

  /* ---- Hayat Emme ---- */
  #drain() {
    const g = this.game, p = g.player, s = SKILLS.drain;
    let t = p.target;
    if (!t || t.dead || t.team !== 'enemy' || dist2D(t.pos, p.pos) > s.range) t = g.nearestEnemy(p.pos, s.range);
    if (!t) { g.ui.log('Menzilde hedef yok.', 'bad'); return false; }
    p.target = t;
    this.#stopDrain();
    const mat = new THREE.MeshBasicMaterial({ color: 0xff4a5a, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1, 8, 1, true), mat);
    g.scene.add(beam);
    this.drainFx = { target: t, t: s.time, tick: 0, beam, mat };
    p.play('attack', 0.05, true);
    return true;
  }
  #stopDrain() {
    if (!this.drainFx) return;
    this.drainFx.beam.removeFromParent();
    this.drainFx.beam.geometry.dispose(); this.drainFx.mat.dispose();
    this.drainFx = null;
  }

  update(dt) {
    const g = this.game, p = g.player;
    for (const k in this.cds) this.cds[k] -= dt;
    // Kalkan
    const sh = this.shield;
    if (sh) {
      sh.t -= dt;
      sh.bones.position.copy(p.pos);
      for (const b of sh.bones.children) {
        if (b.userData.a == null) continue;
        b.userData.a += dt * 3;
        b.position.set(Math.cos(b.userData.a) * 1.05, b.userData.h + Math.sin(b.userData.a * 2) * 0.1, Math.sin(b.userData.a) * 1.05);
        b.rotation.set(0.5, -b.userData.a, 0.3);
      }
      sh.ring.material.opacity = 0.25 + 0.3 * (sh.hp / sh.max);
      if (sh.t <= 0 || p.dead) this.#dropShield();
    }
    // Hayat emme
    const d = this.drainFx;
    if (d) {
      const s = SKILLS.drain, t = d.target;
      if (p.dead || t.dead || dist2D(t.pos, p.pos) > s.range + 4) { this.#stopDrain(); return; }
      d.t -= dt; d.tick -= dt;
      const a = p.staffTip(new THREE.Vector3()), b = g.aimPoint(t);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      d.beam.position.copy(mid);
      d.beam.scale.set(1 + Math.sin(performance.now() / 40) * 0.3, a.distanceTo(b), 1);
      d.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      p.faceTowards(Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z), dt, 10);
      // hedeften oyuncuya akan kan zerreleri
      const f = Math.random();
      g.world.emit(b.clone().lerp(a, f), { color: 0xff3a4a, count: 1, speed: 0.3, up: 0.2, gravity: 0, life: 0.3, size: 0.25, spread: 0.15 });
      if (d.tick <= 0) {
        d.tick = s.time / s.ticks;
        const { n, crit } = p.rollDmg();
        const dmg = Math.round(n * s.mul * g.progress.skillMul('drain'));
        t.takeDamage(dmg, p, g, crit);
        const heal = Math.min(p.maxHp - p.hp, Math.round(dmg * s.heal));
        if (heal > 0) { p.hp += heal; g.ui.floatText(p.pos, '+' + heal, 'heal'); }
      }
      if (d.t <= 0) this.#stopDrain();
    }
  }

  reset() { this.#dropShield(); this.#stopDrain(); }
}
