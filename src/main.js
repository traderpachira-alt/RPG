import * as THREE from 'three';
import { loadAll, instantiate, makeIcons, makePortraits } from './assets.js';
import { ITEMS, MONSTERS, ZONES, NATURE, PLAYER, CAPTURE, CLASSES, GEAR, UPGRADE } from './config.js';
import { World, WORLD_MODELS, rng } from './world.js';

const ARROW_MODEL = 'k/mini-forest/weapon-arrow.glb';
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
    this.camYaw = Math.PI * 0.85; this.camPitch = 0.42; this.camDist = 7.5;
    this.camPos = new THREE.Vector3();

    this.monsters = []; // düşman + dost
    this.allies = [];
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
    Object.values(GEAR).forEach((g) => paths.add(g.model));
    paths.add(ARROW_MODEL);
    NATURE.forEach((n) => paths.add(n.model));
    await loadAll([...paths], (p) => {
      $('loadFill').style.width = (p * 100) + '%';
      $('loadTxt').textContent = `Modeller yükleniyor… %${Math.round(p * 100)}`;
    });
    $('loadTxt').textContent = 'Dünya oluşturuluyor…';
    await new Promise((r) => setTimeout(r, 30));

    this.icons = makeIcons({ ...ITEMS, ...GEAR });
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
    $('classPick').classList.remove('hidden');
  }

  start(clsId) {
    this.player = new Player(clsId);
    this.scene.add(this.player.root);
    const cls = CLASSES[clsId];
    this.player.equip.weapon = { id: cls.weapon, plus: 0 };
    this.player.equip.armor = { id: cls.armor, plus: 0 };
    this.player.recalc(); this.player.hp = this.player.maxHp;
    this.player.refreshVisuals();
    // Başlangıç eşyaları
    this.inventory.add('potion', 3);
    this.inventory.add('stone', 3);
    this.updateCamera(0, true);
    $('loading').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('btnFull').addEventListener('click', () => this.fullscreen());
    this.ui.log(`${cls.name} olarak başladın! Yaratıkları yarala ve Ruh Taşı ile yakala.`, 'loot');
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
    const { root } = instantiate(itemDef(id).model, id === 'coin' ? 0.45 : gear ? 0.7 : 0.55, { tint: itemDef(id).tint });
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
    const from = p.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
    const fwd = new THREE.Vector3(Math.sin(p.root.rotation.y), 0, Math.cos(p.root.rotation.y));
    from.addScaledVector(fwd, 0.6);
    let obj;
    if (cls.kind === 'arrow') {
      const { root } = instantiate(ARROW_MODEL, 0.9);
      obj = new THREE.Group();
      // okun uzun eksenini +Z'ye hizala (lookAt +Z'yi hedefe çevirir)
      const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
      if (size.x > size.z && size.x > size.y) root.rotation.y = Math.PI / 2;
      else if (size.y > size.z) root.rotation.x = Math.PI / 2;
      obj.add(root);
    } else {
      const col = GEAR[p.equip.weapon?.id]?.staff ?? 0x7fd6ff;
      obj = new THREE.Group();
      obj.add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })));
      obj.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false })));
      obj.userData.color = col;
    }
    obj.position.copy(from);
    this.scene.add(obj);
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
      if (pr.kind === 'orb') pr.obj.children[1].scale.setScalar(1 + Math.sin(pr.t * 30) * 0.15);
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

  /** Yaratığın seviyesine uygun rastgele ekipman; %65 ihtimalle oyuncunun sınıfına ait */
  dropGear(m) {
    const lvl = m.def.level + 1;
    let pool = Object.entries(GEAR).filter(([, g]) => g.lvl <= lvl && g.lvl >= lvl - 5);
    const own = pool.filter(([, g]) => !g.cls || g.cls === this.player.clsId);
    if (own.length && Math.random() < 0.65) pool = own;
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
    if (g.cls && g.cls !== p.clsId) return `Sadece ${CLASSES[g.cls].name}`;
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

  /* ---------------- Dost komutları ---------------- */
  allyCommand(type) {
    if (!this.allies.length) { this.ui.log('Henüz dostun yok.', 'bad'); return; }
    if (type === 'attack') {
      const p = this.player;
      let t = p.target && !p.target.dead && p.target.team === 'enemy' ? p.target : this.nearestEnemy(p.pos, 18);
      if (!t) { this.ui.log('Saldırılacak düşman yok.', 'bad'); return; }
      p.target = t;
      this.allies.forEach((a) => a.command('attack', t));
      this.ui.log(`Dostlar ${t.def.name} hedefine saldırıyor!`, 'good');
    } else {
      this.allies.forEach((a) => a.command('recall'));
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
  // Sınıf seçim kartları
  const box = $('classCards');
  box.innerHTML = Object.entries(CLASSES).map(([id, c]) => `
    <button class="classCard" data-cls="${id}">
      <div class="cIcon">${c.icon}</div><div class="cName">${c.name}</div>
      <div class="cDesc">${c.desc}</div>
      <div class="cStats">Can ${c.hp} · Hasar ${c.dmg[0]}-${c.dmg[1]} · Menzil ${c.range}m</div>
    </button>`).join('');
  box.querySelectorAll('.classCard').forEach((el) => el.addEventListener('click', () => {
    if (matchMedia('(pointer: coarse)').matches) game.fullscreen();
    game.start(el.dataset.cls);
  }));
  const q = new URLSearchParams(location.search);
  if (q.has('autostart')) game.start(q.get('class') || 'warrior');
}).catch((e) => {
  console.error(e);
  $('loadTxt').textContent = 'Yükleme hatası: ' + e.message;
});
