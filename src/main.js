import * as THREE from 'three';
import { loadAll, instantiate, makeIcons, makePortraits } from './assets.js';
import { ITEMS, MONSTERS, ZONES, NATURE, PLAYER, CAPTURE } from './config.js';
import { World, rng } from './world.js';
import { Player, Monster, Pickup, dist2D } from './entities.js';
import { Inventory } from './inventory.js';
import { Input } from './input.js';
import { UI } from './ui.js';

const $ = (id) => document.getElementById(id);

class Game {
  constructor() {
    const mobile = matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    $('game').appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 200);
    this.camYaw = Math.PI * 0.85; this.camPitch = 0.42; this.camDist = 7.5;
    this.camPos = new THREE.Vector3();

    this.monsters = []; // düşman + dost
    this.allies = [];
    this.pickups = [];
    this.zoneState = ZONES.map((z) => ({ ...z, members: [], timers: [] }));
    this.captured = 0;
    this.kills = 0;

    addEventListener('resize', () => this.resize());
  }

  async load() {
    const paths = new Set(['characters/KnightCharacter.glb', 'items/Sword.glb']);
    Object.values(MONSTERS).forEach((m) => paths.add(m.model));
    Object.values(ITEMS).forEach((i) => paths.add(i.model));
    NATURE.forEach((n) => paths.add(n.model));
    await loadAll([...paths], (p) => {
      $('loadFill').style.width = (p * 100) + '%';
      $('loadTxt').textContent = `Modeller yükleniyor… %${Math.round(p * 100)}`;
    });
    $('loadTxt').textContent = 'Dünya oluşturuluyor…';
    await new Promise((r) => setTimeout(r, 30));

    this.icons = makeIcons(ITEMS);
    this.portraits = makePortraits(MONSTERS);
    this.world = new World(this.scene);
    this.player = new Player();
    this.player.team = 'player';
    this.scene.add(this.player.root);
    this.input = new Input();
    this.ui = new UI(this.camera, this.icons, this.portraits);
    this.ui.game = this;
    this.inventory = new Inventory();
    this.inventory.onChange = () => this.ui.renderInventory(this);
    // Başlangıç eşyaları
    this.inventory.add('potion', 3);
    this.inventory.add('stone', 3);

    for (const zs of this.zoneState) for (let i = 0; i < zs.count; i++) this.spawnMonster(zs);
    this.scatterLoot();

    // ilk kare: gölge/derleme ısınması
    this.updateCamera(0, true);
    this.renderer.compile(this.scene, this.camera);
    $('loadTxt').textContent = 'Hazır!';
    $('btnStart').classList.remove('hidden');
  }

  start() {
    $('loading').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('btnFull').addEventListener('click', () => this.fullscreen());
    this.ui.log('Kamptan çık, yaratıkları yarala ve Ruh Taşı ile yakala!', 'loot');
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  fullscreen() {
    const el = document.documentElement;
    const p = document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.({ navigationUI: 'hide' });
    p?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  /* ---------------- Spawn ---------------- */
  spawnMonster(zs) {
    const m = new Monster(zs.type, zs);
    const a = Math.random() * Math.PI * 2, r = Math.random() * zs.r * 0.7;
    m.pos.set(zs.x + Math.cos(a) * r, 0, zs.z + Math.sin(a) * r);
    m.root.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(m.root);
    this.monsters.push(m);
    zs.members.push(m);
    return m;
  }

  scatterLoot() {
    const r = rng(99);
    // Haritaya dağılmış eşyalar (Ruh Taşı, iksir, maden)
    const table = [['stone', 10], ['potion', 8], ['ore', 8], ['coin', 14]];
    for (const [id, n] of table) {
      for (let i = 0; i < n; i++) {
        let x, z;
        do { x = (r() - 0.5) * 180; z = (r() - 0.5) * 180; } while (Math.hypot(x, z) < 6);
        const p = { x, z };
        this.world.resolve(p, 0.6);
        this.dropItem(id, id === 'coin' ? 5 + Math.floor(r() * 10) : 1, new THREE.Vector3(p.x, 0, p.z));
      }
    }
    // kampın yanında birkaç Ruh Taşı (oyunu öğrenmek için)
    this.dropItem('stone', 1, new THREE.Vector3(3, 0, 3));
    this.dropItem('potion', 1, new THREE.Vector3(-3, 0, 2));
  }

  dropItem(id, qty, pos) {
    const { root } = instantiate(ITEMS[id].model, id === 'coin' ? 0.45 : 0.55);
    const g = new THREE.Group();
    g.add(root);
    g.position.copy(pos);
    g.position.y = 0;
    this.scene.add(g);
    const pk = new Pickup(id, qty, g);
    this.pickups.push(pk);
    return pk;
  }

  /* ---------------- Oyun mantığı yardımcıları ---------------- */
  isPlayer(e) { return e === this.player; }

  nearestEnemy(pos, maxD) {
    let best = null, bd = maxD;
    for (const m of this.monsters) {
      if (m.dead || m.team !== 'enemy') continue;
      const d = dist2D(pos, m.pos) - m.radius;
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  /** Oyuncuya ya da dostlara saldıran en yakın düşman */
  enemyAttacking(pos, maxD) {
    let best = null, bd = maxD;
    for (const m of this.monsters) {
      if (m.dead || m.team !== 'enemy' || m.state !== 'chase') continue;
      const d = dist2D(pos, m.pos);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  /** Bölgenin içinde oyuncu veya dost var mı? */
  intruderIn(zone, radius = zone.r) {
    const c = { x: zone.x, z: zone.z };
    const p = this.player;
    if (!p.dead && dist2D(c, p.pos) < radius) return p;
    for (const a of this.allies) if (!a.dead && dist2D(c, a.pos) < radius) return a;
    return null;
  }

  /** Metin2 tarzı grup aggro: bölgedeki herkes saldırıya geçer */
  aggroZone(zone, target) {
    if (!zone || !target) return;
    for (const m of zone.members) {
      if (!m.dead && m.team === 'enemy' && m.state === 'idle') { m.state = 'chase'; m.target = target; }
    }
  }

  playerHit(p) {
    const fwdA = p.root.rotation.y;
    let hits = 0;
    for (const m of this.monsters) {
      if (m.dead || m.team !== 'enemy') continue;
      const d = dist2D(p.pos, m.pos);
      if (d > PLAYER.atkRange + m.radius) continue;
      const a = Math.atan2(m.pos.x - p.pos.x, m.pos.z - p.pos.z);
      let diff = Math.abs(((a - fwdA + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (diff > PLAYER.atkArc / 2 && d > m.radius + 0.6) continue;
      m.takeDamage(p.dmgRoll, p, this);
      hits++;
    }
    return hits;
  }

  onMonsterDeath(m, killer) {
    if (m.team === 'ally') {
      this.allies = this.allies.filter((a) => a !== m);
      this.ui.log(`Dostun ${m.def.name} öldü!`, 'bad');
      return;
    }
    this.kills++;
    this.player.gainXp(m.def.xp, this);
    if (this.player.target === m) this.player.target = null;
    // Ganimet
    for (const [id, min, max, chance] of m.def.drops) {
      if (Math.random() < chance) {
        const q = min + Math.floor(Math.random() * (max - min + 1));
        const off = new THREE.Vector3((Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 1.6);
        this.dropItem(id, q, m.pos.clone().add(off));
      }
    }
    this.scheduleRespawn(m);
  }

  scheduleRespawn(m) {
    const zs = m.zone;
    if (!zs) return;
    zs.members = zs.members.filter((x) => x !== m);
    zs.timers.push(zs.respawn);
  }

  captureChance(m) {
    const r = m.hpRatio;
    if (r > CAPTURE.threshold) return 0;
    const t = 1 - r / CAPTURE.threshold; // 0 eşikte, 1 ölüme yakın
    return CAPTURE.minChance + (CAPTURE.maxChance - CAPTURE.minChance) * t;
  }

  capturableTarget() {
    const p = this.player;
    const cand = [];
    if (p.target) cand.push(p.target);
    for (const m of this.monsters) cand.push(m);
    for (const m of cand) {
      if (m && !m.dead && m.team === 'enemy' && m.hpRatio <= CAPTURE.threshold && dist2D(m.pos, p.pos) <= PLAYER.captureRange) return m;
    }
    return null;
  }

  tryCapture() {
    const p = this.player;
    if (p.dead || p.captureCd > 0) return;
    const m = this.capturableTarget();
    if (!m) {
      const t = p.target;
      this.ui.log(t && !t.dead ? `Önce canını %${CAPTURE.threshold * 100} altına düşür.` : 'Yakınında yakalanabilir yaratık yok.', 'bad');
      return;
    }
    if (this.allies.length >= PLAYER.maxAllies) { this.ui.log(`En fazla ${PLAYER.maxAllies} dost taşıyabilirsin.`, 'bad'); return; }
    if (!this.inventory.remove('stone', 1)) { this.ui.log('Ruh Taşı yok! Haritada ve yaratıklardan bulabilirsin.', 'bad'); return; }
    p.captureCd = PLAYER.captureCd;
    const chance = this.captureChance(m);
    this.captureFx(m.pos, m.def.size);
    if (Math.random() < chance) {
      this.zoneLeave(m);
      m.becomeAlly(this);
      this.allies.push(m);
      if (p.target === m) p.target = null;
      this.captured++;
      this.ui.log(`${m.def.name} yakalandı! Artık seninle savaşıyor.`, 'good');
      this.ui.floatText(m.pos, 'YAKALANDI!', 'heal', m.def.size + 0.5);
      // Bölgedeki diğerleri hâlâ sana saldırıyorsa yeni dosta da saldırabilir
      for (const e of this.monsters) if (e.target === m && e.team === 'enemy') e.target = p;
    } else {
      this.ui.log(`Ruh Taşı kırıldı! (şans %${Math.round(chance * 100)})`, 'bad');
      this.ui.floatText(m.pos, 'KAÇTI', 'info', m.def.size + 0.5);
      if (m.team === 'enemy') { m.state = 'chase'; m.target = p; }
    }
  }

  zoneLeave(m) {
    // Yakalanan yaratık bölgeden ayrılır, yerine yenisi doğar
    this.scheduleRespawn(m);
    m.zone = null;
  }

  captureFx(pos, size) {
    const geo = new THREE.SphereGeometry(size * 0.7, 16, 12);
    const mat = new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: 0.6, depthWrite: false });
    const s = new THREE.Mesh(geo, mat);
    s.position.copy(pos); s.position.y += size * 0.4;
    this.scene.add(s);
    const t0 = performance.now();
    const step = () => {
      const t = (performance.now() - t0) / 600;
      s.scale.setScalar(1 + t * 0.8); mat.opacity = 0.6 * (1 - t);
      if (t < 1) requestAnimationFrame(step); else { this.scene.remove(s); geo.dispose(); mat.dispose(); }
    };
    step();
  }

  useItem(id) {
    const p = this.player;
    if (id === 'potion') {
      if (p.dead) return;
      if (p.potionCd > 0) return;
      if (p.hp >= p.maxHp) { this.ui.log('Canın zaten dolu.'); return; }
      if (!this.inventory.remove('potion', 1)) { this.ui.log('İksirin kalmadı.', 'bad'); return; }
      const h = Math.min(PLAYER.potionHeal, p.maxHp - p.hp);
      p.hp += h; p.potionCd = PLAYER.potionCd;
      this.ui.floatText(p.pos, '+' + Math.round(h), 'heal');
    }
  }

  onPlayerRespawn() {
    for (const m of this.monsters) if (m.team === 'enemy' && m.state === 'chase') { m.state = 'return'; m.target = null; }
    for (const a of this.allies) a.pos.set((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3 - 2);
  }

  questText() {
    const goal = PLAYER.maxAllies;
    if (this.captured === 0) return 'Görev: Bir yaratığı yarala (<b>%30</b> can altı) ve <b>Ruh Taşı</b> ile yakala';
    if (this.allies.length < goal) return `Görev: Dost ekibini kur — <b>${this.allies.length}/${goal}</b> dost`;
    return `Ekip tamam! Daha güçlü bölgeleri keşfet · Öldürülen: <b>${this.kills}</b>`;
  }

  /* ---------------- Ana döngü ---------------- */
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    const inp = this.input;
    const p = this.player;

    // Kamera (sağ el)
    const cd = inp.consumeCam();
    const sens = inp.isTouch ? 0.006 : 0.005;
    this.camYaw -= cd.x * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + cd.y * sens * 0.8, 0.12, 1.15);

    // Aksiyonlar
    const mv = inp.getMove();
    if (inp.pressed.has('bag')) this.ui.toggleInventory();
    if (inp.pressed.has('attack') || inp.held.has('attack')) p.tryAttack(this);
    if (inp.pressed.has('roll')) {
      const s = Math.sin(this.camYaw), c = Math.cos(this.camYaw);
      const dir = new THREE.Vector3(-mv.y * s + mv.x * c, 0, -mv.y * c - mv.x * s);
      p.tryRoll(this, dir);
    }
    if (inp.pressed.has('capture')) this.tryCapture();
    if (inp.pressed.has('potion')) this.useItem('potion');
    inp.endFrame();

    p.update(dt, mv, this.camYaw, this);
    // yumuşak hedef: hedef yoksa yakındaki düşmanı göster
    if (!p.target || p.target.dead || p.target.team !== 'enemy' || dist2D(p.pos, p.target.pos) > 12) p.target = this.nearestEnemy(p.pos, 6);

    for (const m of this.monsters) m.update(dt, this);
    // Ölüleri temizle
    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      if (m.dead && m.deathTimer <= 0) { this.scene.remove(m.root); this.monsters.splice(i, 1); }
    }
    // Yaratıklar birbirinin içine girmesin
    this.separate();

    // Respawn
    for (const zs of this.zoneState) {
      for (let i = zs.timers.length - 1; i >= 0; i--) {
        zs.timers[i] -= dt;
        if (zs.timers[i] <= 0 && !this.intruderIn(zs, zs.r + 6)) { zs.timers.splice(i, 1); this.spawnMonster(zs); }
      }
    }

    // Eşya toplama (otomatik, mıknatıs)
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.update(dt);
      if (p.dead || pk.age < 0.4) continue;
      const d = dist2D(pk.pos, p.pos);
      if (d < 3) pk.pos.lerp(p.pos, Math.min(1, dt * (6 - d)));
      if (d < 0.8) {
        const left = this.inventory.add(pk.id, pk.qty);
        if (left > 0) { pk.qty = left; this.ui.log('Envanter dolu!', 'bad'); continue; }
        const def = ITEMS[pk.id];
        this.ui.log(`+${pk.qty} ${def.name}`, 'loot');
        this.scene.remove(pk.root);
        this.pickups.splice(i, 1);
      }
    }

    this.world.update(p.pos);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.ui.updateBars(this.monsters, p);
    this.hudTimer = (this.hudTimer || 0) - dt;
    if (this.hudTimer <= 0) { this.hudTimer = 0.1; this.ui.updateHud(this); this.ui.drawMinimap(this); }
  }

  separate() {
    const list = this.monsters.filter((m) => !m.dead);
    list.push(this.player);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const min = (a.radius + b.radius) * 0.8;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2), push = (min - d) / 2;
          const nx = dx / d, nz = dz / d;
          const wa = a === this.player ? 0.3 : 1, wb = b === this.player ? 0.3 : 1;
          a.pos.x -= nx * push * wa; a.pos.z -= nz * push * wa;
          b.pos.x += nx * push * wb; b.pos.z += nz * push * wb;
        }
      }
    }
  }

  updateCamera(dt, snap = false) {
    const p = this.player.pos;
    const target = new THREE.Vector3(p.x, p.y + 1.5, p.z);
    const cp = Math.cos(this.camPitch);
    const desired = new THREE.Vector3(
      target.x + Math.sin(this.camYaw) * cp * this.camDist,
      target.y + Math.sin(this.camPitch) * this.camDist,
      target.z + Math.cos(this.camYaw) * cp * this.camDist,
    );
    if (snap) this.camPos.copy(desired);
    else this.camPos.lerp(desired, 1 - Math.exp(-dt * 14));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(target);
  }
}

const game = new Game();
window.__game = game; // hata ayıklama için
game.load().then(() => {
  $('btnStart').addEventListener('click', () => {
    if (matchMedia('(pointer: coarse)').matches) game.fullscreen();
    game.start();
  });
  if (new URLSearchParams(location.search).has('autostart')) game.start();
}).catch((e) => {
  console.error(e);
  $('loadTxt').textContent = 'Yükleme hatası: ' + e.message;
});
