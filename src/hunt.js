// Av döngüsü: Lanetli Dikilitaşlar (vuruldukça yaratık dalgası çağıran taşlar), elit yaratıklar, patron yetenekleri.
import * as THREE from 'three';
import { MONSTERS, MAPS } from './config.js';
import { Monster, dist2D } from './entities.js';

const STONE_FIRST = 35;   // haritaya girdikten sonra ilk taş (sn)
const STONE_NEXT = 150;   // kırıldıktan sonra yenisi (sn)
const ELITE_CHANCE = 0.07;

export const AFFIX = {
  fast:  { name: 'Hızlı',    color: 0x7fe0ff },
  armor: { name: 'Zırhlı',   color: 0xc8c8d8 },
  vamp:  { name: 'Kan Emici', color: 0xff4a5a },
  rage:  { name: 'Öfkeli',   color: 0xff9a2a },
};

const tmp = new THREE.Vector3();
const GEM_IDS = ['gem_ruby', 'gem_emerald', 'gem_sapphire', 'gem_onyx'];
export const randGem = () => GEM_IDS[Math.floor(Math.random() * GEM_IDS.length)];

export class Hunt {
  constructor(game) {
    this.game = game;
    this.stone = null;
    this.stoneTimer = STONE_FIRST;
    this.slams = [];
  }

  /** Harita değişince */
  enter() {
    this.stone = null; this.stoneZone = null;
    this.stoneTimer = STONE_FIRST;
    for (const s of this.slams) s.mesh.parent?.remove(s.mesh);
    this.slams = [];
  }

  /* ---------- Elitler ---------- */
  maybeElite(m, force = false) {
    if (m.def.boss || m.def.static || (!force && Math.random() > ELITE_CHANCE)) return;
    const keys = Object.keys(AFFIX), a = keys[Math.floor(Math.random() * keys.length)];
    m.affix = a;
    m.title = `${AFFIX[a].name} ${m.def.name}`;
    m.maxHp = m.hp = Math.round(m.maxHp * 3);
    m.dmg = Math.round(m.dmg * (a === 'rage' ? 2.1 : 1.6));
    if (a === 'fast') m.speedMul = 1.45;
    m.xpVal = (m.xpVal ?? m.def.xp) * 4;
    m.gearChance = 0.6;
    m.model.scale.multiplyScalar(1.22);
    // ayak altında renkli parıltı halkası
    const ring = new THREE.Mesh(new THREE.RingGeometry(m.def.size * 0.42, m.def.size * 0.58, 32),
      new THREE.MeshBasicMaterial({ color: AFFIX[a].color, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
    m.root.add(ring); m.eliteRing = ring;
  }

  /* ---------- Dikilitaş ---------- */
  #spawnStone() {
    const g = this.game, map = g.world.map, isl = g.world.island;
    const lv = map.zones.filter((z) => !z.boss).map((z) => MONSTERS[z.type].level);
    const level = Math.max(...lv) + 1;
    // kamptan ve geçitlerden uzak, adanın içinde rastgele bir yer
    let x = 0, z = 0;
    for (let k = 0; k < 60; k++) {
      const zn = map.zones[Math.floor(Math.random() * map.zones.length)];
      const a = Math.random() * Math.PI * 2, r = zn.r + 6 + Math.random() * 10;
      x = zn.x + Math.cos(a) * r; z = zn.z + Math.sin(a) * r;
      if (isl.shore(x, z) > -10) continue;
      if (Math.hypot(x - map.hub.x, z - map.hub.z) < map.hub.r + 18) continue;
      if (map.portals.some((p) => Math.hypot(x - p.x, z - p.z) < 14)) continue;
      if (map.zones.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 3)) continue;
      break;
    }
    const near = map.zones.filter((o) => !o.boss).reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b));
    const zone = { type: near.type, x, z, r: 9, members: [], timers: [], respawn: 1e9, stone: true };
    const m = new Monster('dikilitas', zone);
    m.level = level;
    m.maxHp = m.hp = 500 + level * 160;
    m.xpVal = 40 + level * 30;
    m.pos.set(x, 0, z);
    m.radius = 1.1;
    g.scene.add(m.root);
    g.monsters.push(m);
    zone.members.push(m);
    // taşın etrafında dönen lanet halkası + ışık
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.1, 40), new THREE.MeshBasicMaterial({ color: 0xb04aff, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
    m.root.add(ring);
    const light = new THREE.PointLight(0xb04aff, 10, 12, 1.6); light.position.y = 2.5; m.root.add(light);
    m.stoneRing = ring;
    m.waves = [0.75, 0.5, 0.25];
    this.stone = m; this.stoneZone = zone;
    g.world.colliders.push(this.stoneCol = { x, z, r: 1.0, root: null, canopy: 0 });
    g.ui.banner('Lanetli Dikilitaş', `${map.name} adasında bir taş yükseldi! (Sv.${level})`, 'soul', 'stone');
    g.ui.log('Haritada ◆ işaretli dikilitaşı kır: vurdukça yaratık çağırır, kırılınca hazine düşürür.', 'loot');
    g.world.emit(tmp.set(x, 1, z), { color: 0xb04aff, count: 60, speed: 4, up: 5, gravity: -3, life: 1.4, size: 0.4, spread: 1.2 });
  }

  #wave(m, k) {
    const g = this.game, zone = this.stoneZone, n = 2 + k;
    const target = g.player;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random();
      const mm = new Monster(zone.type, zone);
      mm.pos.set(m.pos.x + Math.cos(a) * 3.5, 0, m.pos.z + Math.sin(a) * 3.5);
      mm.state = 'chase'; mm.target = target;
      this.maybeElite(mm);
      g.scene.add(mm.root); g.monsters.push(mm); zone.members.push(mm);
      g.world.emit(tmp.set(mm.pos.x, 0.5, mm.pos.z), { color: 0xb04aff, count: 14, speed: 2, up: 3, life: 0.8, size: 0.35, spread: 0.5 });
    }
    g.ui.floatText(m.pos, 'Lanet dalgası!', 'crit', 4);
    navigator.vibrate?.(30);
  }

  /** Öldürülen yaratık için ek işler (main.onMonsterDeath çağırır) */
  onKill(m) {
    const g = this.game;
    if (m === this.stone) {
      this.stone = null;
      this.stoneTimer = STONE_NEXT;
      g.world.colliders = g.world.colliders.filter((c) => c !== this.stoneCol);
      const lvl = m.level, at = () => m.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3));
      g.dropItem('coin', 20 + lvl * 12, at());
      g.dropItem('essence', 1 + (Math.random() < 0.4 ? 1 : 0), at());
      g.dropItem('stone', 1 + Math.floor(Math.random() * 2), at());
      g.dropItem('bone', 3 + Math.floor(Math.random() * 3), at());
      for (let i = 0; i < 2; i++) g.dropGearAt(lvl, at(), 2);
      if (Math.random() < 0.4) g.dropItem(randGem(), 1, at());
      if (Math.random() < 0.35) g.dropItem('enchant', 1, at());
      g.camp.on('stone');
      g.ui.banner('Dikilitaş Kırıldı', 'Lanet dağıldı, hazineyi topla!', 'soul', 'stone');
      g.world.emit(tmp.set(m.pos.x, 1.5, m.pos.z), { color: 0xd9b8ff, count: 80, speed: 6, up: 6, gravity: -6, life: 1.4, size: 0.5, spread: 1 });
      return;
    }
    if (m.affix) {
      g.dropItem('essence', 1, m.pos.clone());
      if (Math.random() < 0.1) g.dropItem('enchant', 1, m.pos.clone().add(new THREE.Vector3(-0.6, 0, 0.3)));
      if (Math.random() < 0.08) g.dropItem(randGem(), 1, m.pos.clone().add(new THREE.Vector3(0.3, 0, -0.6)));
      if (Math.random() < 0.5) g.dropItem('stone', 1, m.pos.clone().add(new THREE.Vector3(0.6, 0, 0.4)));
    }
    if (m.def.boss) {
      g.ui.banner(`${m.def.name} Yenildi!`, 'Değerli ganimet düştü', 'soul', 'boss');
      const at = () => m.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3));
      for (let i = 0; i < 2; i++) g.dropGearAt(m.def.level + 2, at(), 4);
      g.dropItem(randGem(), 1, at());
      g.dropItem('enchant', 2, at());
      if (Math.random() < 0.5) g.dropItem('bless', 1, at());
    }
  }

  /* ---------- Patron yetenekleri: yere vuruş (önceden uyarılı) ve yardımcı çağırma ---------- */
  #bossAI(m, dt) {
    const g = this.game;
    if (m.dead || m.state !== 'chase' || !m.target) return;
    m.slamCd = (m.slamCd ?? 4) - dt;
    m.addCd = (m.addCd ?? 12) - dt;
    if (m.slamCd <= 0 && dist2D(m.pos, m.target.pos) < 14) {
      m.slamCd = 6.5;
      this.#slam(m, m.target.pos.clone(), 3.4, Math.round(m.dmg * 1.8));
    }
    if (m.addCd <= 0) {
      m.addCd = 18;
      const pool = g.world.map.zones.filter((z) => !z.boss);
      const zn = pool.reduce((a, b) => (Math.hypot(a.x - m.pos.x, a.z - m.pos.z) < Math.hypot(b.x - m.pos.x, b.z - m.pos.z) ? a : b));
      const addZone = { type: zn.type, x: m.pos.x, z: m.pos.z, r: 12, members: [], timers: [], respawn: 1e9 };
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        const mm = new Monster(zn.type, addZone);
        mm.pos.set(m.pos.x + Math.cos(a) * 3, 0, m.pos.z + Math.sin(a) * 3);
        mm.state = 'chase'; mm.target = m.target; mm.minionOf = m;
        g.scene.add(mm.root); g.monsters.push(mm);
      }
      g.ui.floatText(m.pos, 'Yardım çağırdı!', 'crit', m.def.size + 1);
    }
  }

  #slam(m, at, r, dmg) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat);
    const edge = new THREE.Mesh(new THREE.RingGeometry(r * 0.94, r, 40), new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    disc.rotation.x = edge.rotation.x = -Math.PI / 2;
    mesh.add(disc, edge);
    mesh.position.set(at.x, 0.07, at.z);
    this.game.scene.add(mesh);
    m.play('attack', 0.1, true); m.lockTimer = 1.2;
    this.slams.push({ mesh, disc, t: 1.25, T: 1.25, at, r, dmg, src: m });
  }

  #updateSlams(dt) {
    const g = this.game;
    for (let i = this.slams.length - 1; i >= 0; i--) {
      const s = this.slams[i];
      s.t -= dt;
      const k = 1 - s.t / s.T;
      s.disc.scale.setScalar(Math.max(0.05, k));
      if (s.t > 0) continue;
      // patlama: alandaki oyuncu ve iskeletler hasar alır
      const p = g.player;
      if (!p.dead && dist2D(p.pos, s.at) < s.r + p.radius) p.takeDamage(s.dmg, g);
      for (const a of g.followers()) if (!a.dead && dist2D(a.pos, s.at) < s.r) a.takeDamage(Math.round(s.dmg * 0.7), s.src, g);
      g.world.emit(tmp.set(s.at.x, 0.3, s.at.z), { color: 0xff6a3a, count: 40, speed: 5, up: 3, gravity: -6, life: 0.7, size: 0.4, spread: s.r * 0.6 });
      navigator.vibrate?.(40);
      s.mesh.parent?.remove(s.mesh);
      this.slams.splice(i, 1);
    }
  }

  update(dt) {
    const g = this.game;
    if (!g.world.map.zones.length) return;
    // dikilitaş zamanlayıcı
    if (!this.stone && !g.world.map.base && !g.world.map.dungeon) {
      this.stoneTimer -= dt;
      if (this.stoneTimer <= 0) this.#spawnStone();
    }
    if (g.world.map.base && !this.stone) {
      // üs adasında da taş çıkar, ama daha seyrek
      this.stoneTimer -= dt * 0.6;
      if (this.stoneTimer <= 0) this.#spawnStone();
    }
    const st = this.stone;
    if (st && !st.dead) {
      st.stoneRing.rotation.z += dt * 0.8;
      st.stoneRing.material.opacity = 0.5 + Math.sin(performance.now() / 300) * 0.2;
      while (st.waves.length && st.hpRatio <= st.waves[0]) { st.waves.shift(); this.#wave(st, 3 - st.waves.length); }
      if (Math.random() < 0.3) g.world.emit(tmp.set(st.pos.x + (Math.random() - 0.5) * 2, 0.3, st.pos.z + (Math.random() - 0.5) * 2), { color: 0xb04aff, count: 1, speed: 0.3, up: 2.5, gravity: 0.4, life: 1.6, size: 0.3, spread: 0.2 });
    }
    for (const m of g.monsters) {
      if (m.def.boss) this.#bossAI(m, dt);
      if (m.eliteRing) m.eliteRing.rotation.z += dt;
    }
    this.#updateSlams(dt);
  }
}
