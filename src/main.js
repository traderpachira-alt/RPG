import * as THREE from 'three';
import { loadAll, instantiate, makeIcons, makePortraits } from './assets.js';
import { ITEMS, MONSTERS, ZONES, NATURE, PLAYER, CAPTURE, CLASSES, GEAR, UPGRADE, SUMMON } from './config.js';
import { makeStaff, setRobe } from './necro.js';
import { World, WORLD_MODELS, rng } from './world.js';

/** Ekipmanın 3B görünümü: asalar kodla kurulur, cübbe = cübbeli nekromant figürü */
function gearModel(id, size) {
  const g = GEAR[id];
  if (g?.staff) {
    const grp = new THREE.Group(), st = makeStaff(g);
    st.scale.setScalar(size / 1.4); st.position.y = 0.6 * size / 1.4;
    grp.add(st);
    return grp;
  }
  if (g?.robe) {
    const { root, model } = instantiate(CLASSES.necro.model, size, { measure: 'height', recolor: 'robe_' + g.robe });
    model.traverse((o) => { if (o.isMesh) o.material = o.material.clone(); });
    return root;
  }
  const def = itemDef(id);
  return instantiate(def.model, size, { tint: def.tint }).root;
}
import { Player, Monster, Pickup, dist2D } from './entities.js';
import { Inventory, itemDef, isGear } from './inventory.js';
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
    this.camYaw = Math.PI * 0.85; this.camPitch = 0.55; this.camDist = 12;
    this.camPos = new THREE.Vector3();

    this.monsters = []; // düşman + dost
    this.allies = [];
    this.minions = []; // diriltilen iskeletler
    this.pickups = [];
    this.zoneState = ZONES.map((z) => ({ ...z, members: [], timers: [] }));
    this.captured = 0;
    this.kills = 0;

    addEventListener('resize', () => this.resize());
    // iOS döndürmede boyutu geç bildirebiliyor: birkaç kez tekrar ölç
    const later = () => [50, 250, 600, 1200].forEach((t) => setTimeout(() => this.resize(), t));
    addEventListener('orientationchange', later);
    visualViewport?.addEventListener('resize', () => this.resize());
    document.addEventListener('fullscreenchange', later);
    document.addEventListener('webkitfullscreenchange', later);
  }

  async load() {
    const paths = new Set(WORLD_MODELS);
    Object.values(CLASSES).forEach((c) => paths.add(c.model));
    Object.values(MONSTERS).forEach((m) => paths.add(m.model));
    Object.values(ITEMS).forEach((i) => paths.add(i.model));
    Object.values(GEAR).forEach((g) => g.model && paths.add(g.model));
    paths.add('k/tower-defense/detail-crystal.glb');
    Object.values(MONSTERS).forEach((m) => m.weapon && paths.add(m.weapon));
    NATURE.forEach((n) => paths.add(n.model));
    await loadAll([...paths], (p) => {
      $('loadFill').style.width = (p * 100) + '%';
      $('loadTxt').textContent = `Modeller yükleniyor… %${Math.round(p * 100)}`;
    });
    $('loadTxt').textContent = 'Dünya oluşturuluyor…';
    await new Promise((r) => setTimeout(r, 30));

    this.icons = makeIcons({ ...ITEMS, ...GEAR }, (id) => gearModel(id, 1));
    this.portraits = makePortraits(MONSTERS);
    this.world = new World(this.scene);
    this.input = new Input();
    this.ui = new UI(this.camera, this.icons, this.portraits);
    this.ui.game = this;
    this.inventory = new Inventory();
    this.inventory.onChange = () => this.ui.renderInventory(this);

    for (const zs of this.zoneState) for (let i = 0; i < zs.count; i++) this.spawnMonster(zs);
    this.scatterLoot();

    this.projectiles = [];
    $('loadTxt').classList.add('hidden');
    document.querySelector('.loadbar').classList.add('hidden');
    // Oyuncu karakteri önceden kurulur; başlangıç ekranında portresi gösterilir
    this.player = this.makePlayer();
    $('classPick').classList.remove('hidden');
  }

  makePlayer() {
    const pl = new Player('necro');
    const cls = CLASSES.necro;
    pl.equip.weapon = { id: cls.weapon, plus: 0 };
    pl.equip.armor = { id: cls.armor, plus: 0 };
    pl.recalc(); pl.hp = pl.maxHp;
    pl.refreshVisuals();
    return pl;
  }

  /** Başlangıç ekranı için karakter portresi */
  heroPortrait() {
    const W = 300, H = 360;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(W, H); r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xe8dcff, 0x2a2030, 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 3, 4); sc.add(key);
    const rim = new THREE.DirectionalLight(0x7dffb0, 2.5); rim.position.set(-3, 2, -3); sc.add(rim);
    const p = this.player;
    const parent = p.root.parent;
    sc.add(p.root);
    p.root.rotation.y = 0.45;
    p.play('idle', 0); p.mixer.update(0.3);
    p.root.updateMatrixWorld(true);
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 50);
    cam.position.set(0.1, 1.25, 3.5); cam.lookAt(0, 0.98, 0);
    r.render(sc, cam);
    const url = r.domElement.toDataURL();
    sc.remove(p.root); if (parent) parent.add(p.root);
    p.root.rotation.y = 0;
    r.dispose(); r.forceContextLoss?.();
    return url;
  }

  start() {
    this.scene.add(this.player.root);
    const cls = CLASSES.necro;
    // Başlangıç eşyaları
    this.inventory.add('potion', 3);
    this.inventory.add('stone', 3);
    this.updateCamera(0, true);
    $('loading').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('btnFull').addEventListener('click', () => this.fullscreen());
    this.ui.log(`${cls.name} uyandı. ☠ ile ölüleri dirilt, yaralı yaratıkların ruhunu ◈ ile bağla.`, 'loot');
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  fullscreen() {
    const el = document.documentElement;
    const p = document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.({ navigationUI: 'hide' });
    p?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
  }

  viewSize() {
    const el = document.documentElement;
    return [el.clientWidth || innerWidth, el.clientHeight || innerHeight];
  }

  resize() {
    const [w, h] = this.viewSize();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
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

  dropItem(id, qty, pos, plus = 0) {
    const gear = isGear(id);
    const root = gearModel(id, id === 'coin' ? 0.45 : GEAR[id]?.staff ? 1.1 : GEAR[id]?.robe ? 0.8 : gear ? 0.7 : 0.55);
    const g = new THREE.Group();
    g.add(root);
    g.position.copy(pos);
    g.position.y = 0;
    this.scene.add(g);
    const pk = new Pickup(id, qty, g);
    pk.plus = plus;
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
    for (const a of this.followers()) if (!a.dead && !(a.rise > 0) && dist2D(c, a.pos) < radius) return a;
    return null;
  }

  /** Metin2 tarzı grup aggro: bölgedeki herkes saldırıya geçer */
  aggroZone(zone, target) {
    if (!zone || !target) return;
    for (const m of zone.members) {
      if (!m.dead && m.team === 'enemy' && m.state === 'idle') { m.state = 'chase'; m.target = target; }
    }
  }

  playerHit(p, target) {
    const kind = p.cls.kind;
    if (kind !== 'melee') { this.shoot(p, target); return; }
    const fwdA = p.root.rotation.y;
    for (const m of this.monsters) {
      if (m.dead || m.team !== 'enemy') continue;
      const d = dist2D(p.pos, m.pos);
      if (d > p.range + m.radius) continue;
      const a = Math.atan2(m.pos.x - p.pos.x, m.pos.z - p.pos.z);
      const diff = Math.abs(((a - fwdA + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (diff > PLAYER.atkArc / 2 && d > m.radius + 0.6) continue;
      const { n, crit } = p.rollDmg();
      m.takeDamage(n, p, this, crit);
    }
  }

  /* ---------------- Mermiler (ok / büyü küresi) ---------------- */
  shoot(p, target) {
    const cls = p.cls;
    const from = p.staffTip(new THREE.Vector3());
    const fwd = new THREE.Vector3(Math.sin(p.root.rotation.y), 0, Math.cos(p.root.rotation.y));
    const col = GEAR[p.equip.weapon?.id]?.staff ?? 0x6dff9a;
    // Ruh büyüsü: parlak çekirdek + renkli hale + arkasında iz
    const obj = new THREE.Group();
    obj.add(new THREE.Mesh(this.orbGeo ??= new THREE.IcosahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: 0xffffff })));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.world.dotTex, color: col, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(0.9);
    obj.add(halo);
    obj.userData.color = col;
    obj.position.copy(from);
    this.scene.add(obj);
    this.world.emit(from, { color: col, count: 8, speed: 1.5, up: 0.5, gravity: 0, life: 0.3, size: 0.2, spread: 0.1 });
    const dir = target ? this.aimPoint(target).sub(from).normalize() : fwd.clone();
    const { n, crit } = p.rollDmg();
    this.projectiles.push({ obj, dir, target, speed: cls.projSpeed, life: (cls.range + 4) / cls.projSpeed, n, crit, kind: cls.kind, aoe: cls.aoe || 0, t: 0 });
  }

  aimPoint(m) { return m.pos.clone().add(new THREE.Vector3(0, (m.def?.fly || 0) + m.def.size * 0.3, 0)); }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.t += dt; pr.life -= dt;
      // hafif güdümlü
      if (pr.target && !pr.target.dead && pr.target.team === 'enemy') {
        const want = this.aimPoint(pr.target).sub(pr.obj.position).normalize();
        pr.dir.lerp(want, Math.min(1, dt * 10)).normalize();
      }
      pr.obj.position.addScaledVector(pr.dir, pr.speed * dt);
      pr.obj.lookAt(pr.obj.position.clone().add(pr.dir));
      if (pr.kind === 'orb') {
        pr.obj.children[1].scale.setScalar(0.9 + Math.sin(pr.t * 30) * 0.15);
        pr.obj.children[0].rotation.x += dt * 9; pr.obj.children[0].rotation.y += dt * 7;
        this.world.emit(pr.obj.position, { color: pr.obj.userData.color, count: 2, speed: 0.4, up: 0.2, gravity: 0, life: 0.35, size: 0.22, spread: 0.12 });
      }
      let hit = null;
      for (const m of this.monsters) {
        if (m.dead || m.team !== 'enemy') continue;
        const c = this.aimPoint(m);
        if (c.distanceTo(pr.obj.position) < m.radius + 0.45) { hit = m; break; }
      }
      if (hit || pr.life <= 0) {
        if (pr.kind === 'orb') {
          this.burstFx(pr.obj.position, pr.aoe, pr.obj.userData.color);
          for (const m of this.monsters) {
            if (m.dead || m.team !== 'enemy') continue;
            const d = dist2D(m.pos, pr.obj.position);
            if (d < pr.aoe + m.radius) m.takeDamage(m === hit ? pr.n : Math.round(pr.n * 0.6), this.player, this, pr.crit && m === hit);
          }
        } else if (hit) hit.takeDamage(pr.n, this.player, this, pr.crit);
        this.scene.remove(pr.obj);
        this.projectiles.splice(i, 1);
      }
    }
  }

  burstFx(pos, radius, color = 0x7fd6ff) {
    const geo = new THREE.SphereGeometry(1, 16, 10);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false });
    const s = new THREE.Mesh(geo, mat);
    s.position.copy(pos);
    this.scene.add(s);
    this.world.emit(pos, { color, count: 22, speed: radius * 2.2, up: 2, gravity: -3, life: 0.5, size: 0.3, spread: 0.3 });
    const t0 = performance.now();
    const step = () => {
      const t = (performance.now() - t0) / 350;
      s.scale.setScalar(radius * (0.3 + t * 0.7)); mat.opacity = 0.55 * (1 - t);
      if (t < 1) requestAnimationFrame(step); else { this.scene.remove(s); geo.dispose(); mat.dispose(); }
    };
    step();
  }

  onMonsterDeath(m, killer) {
    if (m.def.summon) {
      this.minions = this.minions.filter((a) => a !== m);
      if (!m.expired) this.ui.log('Bir iskelet askerin parçalandı.', 'bad');
      return;
    }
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
    if (Math.random() < (m.def.gear || 0)) this.dropGear(m);
    this.scheduleRespawn(m);
  }

  /** Yaratığın seviyesine uygun rastgele ekipman */
  dropGear(m) {
    const lvl = m.def.level + 1;
    let pool = Object.entries(GEAR).filter(([, g]) => g.lvl <= lvl && g.lvl >= lvl - 5);
    if (!pool.length) return;
    const [id] = pool[Math.floor(Math.random() * pool.length)];
    const plus = Math.random() < 0.25 ? 1 + Math.floor(Math.random() * Math.min(3, m.def.level / 2 + 1)) : 0;
    this.dropItem(id, 1, m.pos.clone().add(new THREE.Vector3((Math.random() - 0.5), 0, (Math.random() - 0.5))), plus);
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
    return Math.min(0.98, CAPTURE.minChance + (CAPTURE.maxChance - CAPTURE.minChance) * t + (this.player.capBonus || 0));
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
    this.world.emit(s.position, { color: 0x9fe8ff, count: 40, speed: 2.5, up: 3, gravity: -2, life: 1.0, size: 0.3, spread: size * 0.6 });
    const t0 = performance.now();
    const step = () => {
      const t = (performance.now() - t0) / 600;
      s.scale.setScalar(1 + t * 0.8); mat.opacity = 0.6 * (1 - t);
      if (t < 1) requestAnimationFrame(step); else { this.scene.remove(s); geo.dispose(); mat.dispose(); }
    };
    step();
  }

  /* ---------------- Ekipman ---------------- */
  canEquip(id) {
    const g = GEAR[id], p = this.player;
    if (g.lvl > p.level) return `Seviye ${g.lvl} gerekli`;
    return null;
  }

  equipFromSlot(i) {
    const inv = this.inventory, s = inv.slots[i];
    if (!s || !isGear(s.id)) return;
    const err = this.canEquip(s.id);
    if (err) { this.ui.log(err, 'bad'); return; }
    const slot = GEAR[s.id].slot;
    inv.slots[i] = this.player.equip[slot] ? { id: this.player.equip[slot].id, qty: 1, plus: this.player.equip[slot].plus } : null;
    this.player.equip[slot] = { id: s.id, plus: s.plus || 0 };
    this.onGearChanged();
    this.ui.log(`${this.gearName(this.player.equip[slot])} kuşanıldı`, 'good');
  }

  unequip(slot) {
    const it = this.player.equip[slot];
    if (!it) return;
    if (slot === 'weapon') { this.ui.log('Silahsız kalamazsın.', 'bad'); return; }
    if (!this.inventory.hasSpace()) { this.ui.log('Envanter dolu!', 'bad'); return; }
    this.player.equip[slot] = null;
    this.inventory.add(it.id, 1, it.plus);
    this.onGearChanged();
  }

  onGearChanged() {
    this.player.recalc();
    this.player.refreshVisuals();
    this.inventory.onChange();
  }

  gearName(it) { return GEAR[it.id].name + (it.plus ? ` +${it.plus}` : ''); }

  /** ref: {where:'inv', i} | {where:'eq', slot} */
  gearRef(ref) { return ref.where === 'eq' ? this.player.equip[ref.slot] : this.inventory.slots[ref.i]; }

  upgradeInfo(it) {
    if (it.plus >= UPGRADE.max) return null;
    const plus = it.plus || 0;
    return { cost: UPGRADE.cost(plus), chance: UPGRADE.chance[plus] };
  }

  upgrade(ref) {
    const it = this.gearRef(ref);
    if (!it) return;
    const info = this.upgradeInfo(it);
    if (!info) { this.ui.log('Zaten en üst seviyede (+9).', 'bad'); return; }
    const inv = this.inventory, c = info.cost;
    if (inv.gold < c.coin || inv.count('bone') < c.bone || inv.count('ore') < c.ore) { this.ui.log('Malzeme yetersiz!', 'bad'); return; }
    inv.remove('coin', c.coin); inv.remove('bone', c.bone); inv.remove('ore', c.ore);
    if (Math.random() < info.chance) {
      it.plus = (it.plus || 0) + 1;
      this.ui.log(`Güçlendirme başarılı! ${this.gearName(it)}`, 'good');
      this.ui.floatText(this.player.pos, `+${it.plus}!`, 'heal', 2.4);
    } else this.ui.log('Güçlendirme başarısız, malzemeler gitti.', 'bad');
    if (ref.where === 'eq') this.player.recalc();
    inv.onChange();
  }

  sellPrice(it) { return Math.round(GEAR[it.id].price * (1 + (it.plus || 0) * 0.5)); }

  sell(i) {
    const s = this.inventory.slots[i];
    if (!s || !isGear(s.id)) return;
    const price = this.sellPrice(s);
    this.inventory.takeSlot(i);
    this.inventory.add('coin', price);
    this.ui.log(`${this.gearName(s)} satıldı: +${price} Altın`, 'loot');
  }

  /** Oyuncuyu takip eden herkes: yakalanan dostlar + diriltilen iskeletler */
  followers() { return this.minions.length ? this.allies.concat(this.minions) : this.allies; }

  summonLimit() { return SUMMON.max(this.player.level) + (this.player.summonBonus || 0); }

  /* ---------------- Ölü Dirilt ---------------- */
  trySummon() {
    const p = this.player;
    if (p.dead || p.rollTimer > 0) return;
    if (p.summonCd > 0) return;
    const limit = this.summonLimit();
    if (this.minions.length >= limit) {
      // Sınırdaysa en eski iskeleti yenisiyle değiştir
      const old = this.minions[0];
      old.expired = true; old.die(this, null);
    }
    p.summonCd = SUMMON.cd;
    p.castSummon();
    this.summoned = (this.summoned || 0) + 1;
    // Hedef varsa onun yanına, yoksa oyuncunun önüne
    const t = p.target && !p.target.dead && p.target.team === 'enemy' && dist2D(p.target.pos, p.pos) < 12 ? p.target : null;
    const fwd = new THREE.Vector3(Math.sin(p.root.rotation.y), 0, Math.cos(p.root.rotation.y));
    const base = t ? t.pos.clone().addScaledVector(fwd, -1.4) : p.pos.clone().addScaledVector(fwd, 2.4);
    const n = Math.min(SUMMON.perCast(p.level), Math.max(1, limit - this.minions.length));
    for (let i = 0; i < n; i++) {
      const side = new THREE.Vector3(fwd.z, 0, -fwd.x).multiplyScalar((i - (n - 1) / 2) * 1.6);
      const pos = base.clone().add(side);
      this.world.resolve(pos, 0.4);
      setTimeout(() => this.raiseSkeleton(pos, t), 250 + i * 180);
    }
    this.ui.log(n > 1 ? `${n} iskelet topraktan yükseliyor!` : 'Bir iskelet topraktan yükseliyor!', 'good');
  }

  raiseSkeleton(pos, target) {
    const L = this.player.level;
    const m = new Monster('minion', null);
    m.level = L;
    m.maxHp = m.hp = SUMMON.hp(L);
    m.pos.copy(pos);
    m.root.rotation.y = this.player.root.rotation.y;
    this.scene.add(m.root);
    m.becomeAlly(this);
    m.dmg = SUMMON.dmg(L);
    m.hp = m.maxHp;
    m.rise = m.riseTotal = SUMMON.rise;
    m.life = SUMMON.life;
    m.root.position.y = -m.def.size;
    if (target && !target.dead) m.command('attack', target);
    this.monsters.push(m);
    this.minions.push(m);
    this.summonFx(pos);
  }

  /** Yerde açılan mezar çemberi + toprak/ruh patlaması */
  summonFx(pos) {
    const col = this.player.auraColor ?? 0x7dffb0;
    const geo = new THREE.RingGeometry(0.2, 1.3, 6, 1);
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.06, pos.z);
    const crack = new THREE.Mesh(new THREE.CircleGeometry(1.0, 7), new THREE.MeshBasicMaterial({ color: 0x1b1410, transparent: true, opacity: 0.75, depthWrite: false }));
    crack.rotation.x = -Math.PI / 2;
    crack.position.set(pos.x, 0.04, pos.z);
    this.scene.add(ring, crack);
    this.world.emit(new THREE.Vector3(pos.x, 0.2, pos.z), { color: col, count: 30, speed: 1.2, up: 3.5, gravity: -1, life: 1.2, size: 0.3, spread: 0.9 });
    const t0 = performance.now();
    const step = () => {
      const t = (performance.now() - t0) / 1600;
      ring.rotation.z += 0.04;
      ring.scale.setScalar(0.6 + Math.min(1, t * 3) * 0.6);
      mat.opacity = 0.85 * (1 - t);
      crack.material.opacity = 0.75 * Math.min(1, (1 - t) * 2);
      if (t < 1) requestAnimationFrame(step);
      else { this.scene.remove(ring, crack); geo.dispose(); mat.dispose(); crack.geometry.dispose(); crack.material.dispose(); }
    };
    step();
  }

  /* ---------------- Dost komutları ---------------- */
  allyCommand(type) {
    const all = this.followers();
    if (!all.length) { this.ui.log('Henüz dostun yok.', 'bad'); return; }
    if (type === 'attack') {
      const p = this.player;
      let t = p.target && !p.target.dead && p.target.team === 'enemy' ? p.target : this.nearestEnemy(p.pos, 18);
      if (!t) { this.ui.log('Saldırılacak düşman yok.', 'bad'); return; }
      p.target = t;
      all.forEach((a) => a.command('attack', t));
      this.ui.log(`Dostlar ${t.def.name} hedefine saldırıyor!`, 'good');
    } else {
      all.forEach((a) => a.command('recall'));
      this.ui.log('Dostlar yanına dönüyor.', 'good');
    }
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
    for (const a of this.followers()) a.pos.set((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3 - 2);
  }

  questText() {
    const goal = PLAYER.maxAllies;
    if (!this.summoned) return 'Görev: <b>☠ Ölü Dirilt</b> ile yerden iskelet asker çağır';
    if (this.captured === 0) return 'Görev: Bir yaratığı yarala (<b>%30</b> can altı) ve <b>Ruh Taşı</b> ile yakala';
    if (this.allies.length < goal) return `Görev: Dost ekibini kur — <b>${this.allies.length}/${goal}</b> dost`;
    return `Ekip tamam! Daha güçlü bölgeleri keşfet · Öldürülen: <b>${this.kills}</b>`;
  }

  /* ---------------- Ana döngü ---------------- */
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    // Tuval ekranla uyuşmuyorsa (ör. döndürme sonrası) düzelt
    const [vw, vh] = this.viewSize(), sz = this.renderer.getSize(this._sz ??= new THREE.Vector2());
    if (sz.x !== vw || sz.y !== vh) this.resize();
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
    if (inp.pressed.has('summon')) this.trySummon();
    if (inp.pressed.has('potion')) this.useItem('potion');
    if (inp.pressed.has('allyAttack')) this.allyCommand('attack');
    if (inp.pressed.has('allyRecall')) this.allyCommand('recall');
    inp.endFrame();

    p.update(dt, mv, this.camYaw, this);
    // yumuşak hedef: hedef yoksa yakındaki düşmanı göster
    if (!p.target || p.target.dead || p.target.team !== 'enemy' || dist2D(p.pos, p.target.pos) > 12) p.target = this.nearestEnemy(p.pos, 6);

    for (const m of this.monsters) m.update(dt, this);
    this.updateProjectiles(dt);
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
        const left = this.inventory.add(pk.id, pk.qty, pk.plus);
        if (left > 0) { pk.qty = left; this.ui.log('Envanter dolu!', 'bad'); continue; }
        const def = itemDef(pk.id);
        this.ui.log(isGear(pk.id) ? `Ekipman: ${this.gearName(pk)}` : `+${pk.qty} ${def.name}`, 'loot');
        this.scene.remove(pk.root);
        this.pickups.splice(i, 1);
      }
    }

    this.world.update(p.pos, dt, this.camera);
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
    // Engel varsa kamerayı karaktere yaklaştır (hızlı yaklaş, yavaş uzaklaş)
    this.camRay ??= new THREE.Raycaster();
    const block = this.world.cameraBlock(target, desired, this.camRay);
    const want = block < Infinity ? Math.max(1.2, block - 0.4) : this.camDist;
    this.camCur ??= this.camDist;
    this.camCur = want < this.camCur ? want : this.camCur + (want - this.camCur) * Math.min(1, dt * 3);
    desired.sub(target).setLength(this.camCur).add(target);
    if (snap) this.camPos.copy(desired);
    else this.camPos.lerp(desired, 1 - Math.exp(-dt * 14));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(target);
  }
}

const game = new Game();
window.__game = game; // hata ayıklama için
game.load().then(() => {
  // Nekromant tanıtım kartı
  const c = CLASSES.necro;
  $('classCards').innerHTML = `
    <div class="heroCard">
      <img src="${game.heroPortrait()}" alt="">
      <div>
        <div class="cName">${c.icon} ${c.name}</div>
        <div class="cDesc">${c.desc}</div>
        <div class="cSkills"><b>⚔ Ruh Büyüsü</b> — uzaktan, alan hasarlı<br><b>☠ Ölü Dirilt</b> — yerden iskelet asker çağırır<br><b>◈ Ruh Bağla</b> — yaralı yaratığı kalıcı dost yapar</div>
        <div class="cStats">Can ${c.hp} · Hasar ${c.dmg[0]}-${c.dmg[1]} · Menzil ${c.range}m</div>
        <button id="btnStart">Başla</button>
      </div>
    </div>`;
  $('btnStart').addEventListener('click', () => {
    if (matchMedia('(pointer: coarse)').matches) game.fullscreen();
    game.start();
  });
  const q = new URLSearchParams(location.search);
  if (q.has('autostart')) game.start();
}).catch((e) => {
  console.error(e);
  $('loadTxt').textContent = 'Yükleme hatası: ' + e.message;
});
