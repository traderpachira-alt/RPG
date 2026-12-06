// Karanlık Kule: 5 katlı zindan. Her katta yaratık dalgaları; temizlenince ortada kat geçidi açılır.
// 5. kat: Ölümsüz Lich. Günde 3 giriş hakkı.
import * as THREE from 'three';
import { MONSTERS } from './config.js';
import { Monster } from './entities.js';
import { randGem } from './hunt.js';

export const FLOORS = 5;
export const DAILY_RUNS = 3;
const FLOOR_POOL = [
  ['skeleton', 'zombie'],
  ['ghost', 'orc', 'zombie'],
  ['orc', 'tiger', 'ghost'],
  ['vampire', 'tiger', 'ghost'],
  ['vampire'],
];
const tmp = new THREE.Vector3();

export class Dungeon {
  constructor(game) {
    this.game = game;
    this.active = false;
  }

  get level() { return 10 + (this.floor - 1) * 2; }

  /** enterMap kule'yi kurduktan sonra çağrılır */
  enter() {
    this.active = true;
    this.floor = 1;
    this.zone = { type: 'skeleton', x: 0, z: 0, r: 22, members: [], timers: [], respawn: 1e9 };
    this.#startFloor();
  }
  leave() { this.active = false; this.#clearGate(); }

  #startFloor() {
    const g = this.game;
    this.#clearGate();
    this.cleared = false;
    this.waves = this.floor === FLOORS ? 1 : 2;
    this.wave = 0;
    this.left = [];
    g.ui.banner(`Kat ${this.floor} / ${FLOORS}`, this.floor === FLOORS ? 'Kulenin efendisi seni bekliyor' : `Yaratıklar Sv.${this.level}`, 'soul', 'kule');
    setTimeout(() => this.#spawnWave(), 1200);
  }

  /** Yaratığı kulenin katına göre güçlendir */
  #scale(m, L) {
    const d = Math.max(0, L - m.def.level);
    m.level = L;
    m.maxHp = m.hp = Math.round(m.def.hp * (1 + d * 0.2));
    m.dmg = Math.round(m.def.dmg * (1 + d * 0.11));
    m.xpVal = Math.round(m.def.xp * (1 + d * 0.25));
  }

  #spawnWave() {
    const g = this.game;
    if (!this.active || g.mapId !== 'kule') return;
    this.wave++;
    const list = [];
    if (this.floor === FLOORS) {
      const boss = new Monster('lich', this.zone);
      boss.level = 20;
      boss.adornSummon(4, 0xb04aff); // kemik taç, pelerin, ruh alevi
      boss.pos.set(0, 0, -6);
      list.push(boss);
      for (let i = 0; i < 4; i++) list.push(this.#mob('vampire', (i / 4) * Math.PI * 2, 9, 18));
    } else {
      const pool = FLOOR_POOL[this.floor - 1], n = 5 + this.floor + (this.wave - 1) * 2;
      for (let i = 0; i < n; i++) list.push(this.#mob(pool[i % pool.length], (i / n) * Math.PI * 2 + this.wave, 7 + Math.random() * 8, this.level));
    }
    for (const m of list) {
      m.state = 'chase'; m.target = g.player;
      g.scene.add(m.root); g.monsters.push(m); this.zone.members.push(m);
      g.world.emit(tmp.set(m.pos.x, 0.4, m.pos.z), { color: 0xb04aff, count: 18, speed: 2, up: 3, life: 0.9, size: 0.35, spread: 0.6 });
    }
    this.left = list;
    if (this.wave > 1) g.ui.banner(`Dalga ${this.wave}`, 'Daha fazlası geliyor!', '', 'kule');
  }

  #mob(type, a, r, L) {
    const m = new Monster(type, this.zone);
    this.#scale(m, L);
    // üst katlarda elit olma şansı artar
    if (Math.random() < 0.06 + this.floor * 0.05) this.game.hunt.maybeElite(m, true);
    m.pos.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    return m;
  }

  /** Kat geçidi: ortada yükselen ışık sütunu */
  #openGate(final) {
    const g = this.game;
    const grp = new THREE.Group();
    const col = final ? 0xffd36a : 0xb04aff;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 14, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.position.y = 7;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.08;
    grp.add(beam, disc);
    g.scene.add(grp);
    this.gate = { grp, beam, final };
    g.ui.banner(final ? 'Kule Fethedildi!' : `Kat ${this.floor} temizlendi`, final ? 'Ortadaki ışıktan kuleden çık' : 'Ortadaki ışıktan üst kata çık', 'soul', 'kule');
  }
  #clearGate() { if (this.gate) { this.gate.grp.parent?.remove(this.gate.grp); this.gate = null; } }

  nearGate(pos) { return this.gate && Math.hypot(pos.x, pos.z) < 3; }
  get gateLabel() { return this.gate?.final ? 'Kuleden çık' : `Kat ${this.floor + 1}'e çık`; }

  useGate() {
    const g = this.game;
    if (!this.gate) return;
    if (this.gate.final) { this.leave(); g.teleport('vadi'); return; }
    g.fadeOut(() => {
      this.floor++;
      // takipçiler dışındakileri temizle, oyuncuyu girişe al
      for (const m of g.monsters) if (!m.def.summon) g.scene.remove(m.root);
      g.monsters = g.monsters.filter((m) => m.def.summon);
      g.player.pos.set(0, 0, 16);
      g.player.root.rotation.y = Math.PI;
      g.camYaw = 0;
      g.updateCamera(0, true);
      this.#startFloor();
    });
  }

  update(dt) {
    if (!this.active) return;
    if (this.gate) { this.gate.beam.rotation.y += dt; this.gate.beam.material.opacity = 0.3 + Math.sin(performance.now() / 250) * 0.08; }
    if (this.cleared || !this.left.length) return;
    const alive = this.left.filter((m) => !m.dead).length;
    if (alive > 0) return;
    if (this.wave < this.waves) { this.left = []; setTimeout(() => this.#spawnWave(), 1500); return; }
    this.cleared = true;
    const g = this.game, at = () => new THREE.Vector3((Math.random() - 0.5) * 5, 0, 4 + (Math.random() - 0.5) * 3);
    // kat ödülü
    g.dropItem('coin', 40 + this.level * 15, at());
    if (this.floor >= 2) g.dropItem('essence', 1, at());
    if (this.floor % 2 === 0) g.dropItem('stone', 2, at());
    g.dropItem('enchant', 1, at());
    if (Math.random() < 0.4) g.dropItem(randGem(), 1, at());
    if (this.floor === FLOORS) {
      for (let i = 0; i < 3; i++) g.dropGearAt(20, at(), 6);
      g.dropItem('essence', 4, at());
      g.dropItem('bless', 2, at());
      g.dropItem(randGem(), 2, at());
      g.ui.log('Karanlık Kule fethedildi! Ölümsüz Lich yok edildi.', 'loot');
    } else if (Math.random() < 0.6) g.dropGearAt(this.level, at(), 4);
    this.#openGate(this.floor === FLOORS);
  }

  hudText() {
    const alive = this.left.filter((m) => !m.dead).length;
    if (this.gate) return `<b>Karanlık Kule · Kat ${this.floor}/${FLOORS}</b><br><b class="ok">✓ Temizlendi</b> · ortadaki ışığa git`;
    return `<b>Karanlık Kule · Kat ${this.floor}/${FLOORS}</b><br>Dalga ${this.wave}/${this.waves} · kalan <b class="n">${alive}</b>`;
  }
}
