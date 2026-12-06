import { Mount } from './mount.js';
import * as THREE from 'three';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/cinzel/900.css';
import { loadAll, instantiate, makeIcons, makePortraits } from './assets.js';
import { ITEMS, MONSTERS, MAPS, PLAYER, CLASSES, GEAR, UPGRADE, SUMMON, SKILLS, NPCS, BUILDINGS, gearTier, MAX_LEVEL } from './config.js';
import { makeStaff, setRobe, ROBES, bone, skullMesh, glowTex } from './necro.js';
import { World, WORLD_MODELS, rng } from './world.js';

/** Ekipmanın 3B görünümü: asalar kodla kurulur, cübbe = cübbeli nekromant figürü */
/** Yalnızca cübbe (karaktersiz): blok tarzı etek, omuzluk, yen, kemer ve sırta düşmüş kapüşon */
function makeRobeModel(key, size, tier = 0) {
  const r = ROBES[key], c = new THREE.Color();
  const mat = (col) => new THREE.MeshLambertMaterial({ color: col });
  const coat = mat(c.setHSL(r.cape[0], r.cape[1] * 0.9, r.cape[2] * 0.2).getHex());
  const cape = mat(c.setHSL(r.cape[0], r.cape[1], r.cape[2] * 0.36).getHex());
  const hood = mat(r.hood), trim = mat(r.trim);
  // +4: süsler cübbenin göz rengiyle parlar
  if (tier >= 1) trim.emissive.setHex(r.eye).multiplyScalar(0.3 + tier * 0.12);
  const g = new THREE.Group();
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  // etek: kare kesitli, aşağı doğru genişleyen gövde
  const skirt = new THREE.CylinderGeometry(0.2, 0.34, 0.78, 4, 1); skirt.rotateY(Math.PI / 4);
  add(skirt, coat, 0, 0.39, 0);
  // sırttaki pelerin
  add(new THREE.BoxGeometry(0.5, 0.74, 0.05), cape, 0, 0.42, -0.2, 0.12);
  // omuzluk + yaka
  add(new THREE.BoxGeometry(0.46, 0.1, 0.34), cape, 0, 0.8, -0.01);
  add(new THREE.BoxGeometry(0.2, 0.08, 0.08), trim, 0, 0.82, 0.16);
  // yenler (kollar), uçları süslü
  for (const sx of [-1, 1]) {
    const sl = new THREE.CylinderGeometry(0.06, 0.1, 0.46, 4, 1); sl.rotateY(Math.PI / 4);
    add(sl, coat, sx * 0.27, 0.56, 0.01, 0, 0, sx * 0.22);
    add(new THREE.BoxGeometry(0.15, 0.05, 0.15), trim, sx * 0.32, 0.34, 0.01, 0, 0, sx * 0.22);
  }
  // kemer, ön şerit
  add(new THREE.BoxGeometry(0.47, 0.06, 0.47), trim, 0, 0.52, 0, 0, 0, 0).scale.set(1, 1, 0.97);
  add(new THREE.BoxGeometry(0.06, 0.5, 0.02), trim, 0, 0.24, 0.27, -0.17);
  add(new THREE.BoxGeometry(0.09, 0.09, 0.03), mat(0xe8d9a8), 0, 0.52, 0.245);
  // sırta düşmüş kapüşon
  add(new THREE.BoxGeometry(0.34, 0.24, 0.12), hood, 0, 0.78, -0.2, -0.3);
  add(new THREE.BoxGeometry(0.13, 0.13, 0.06), hood, 0, 0.62, -0.27, -0.3, 0, Math.PI / 4);
  // +7: omuzlarda kafatası ve kemik dikenleri
  if (tier >= 2) {
    const bm = new THREE.MeshLambertMaterial({ color: 0xe9e2cf, emissive: tier >= 3 ? r.eye : 0x000000, emissiveIntensity: 0.15 });
    for (const sx of [-1, 1]) {
      const sk = skullMesh(0.14); sk.position.set(sx * 0.2, 0.84, 0.02); sk.rotation.y = sx * 0.5; g.add(sk);
      for (let i = 0; i < 2; i++) { const b = bone(0.16, 0.025, bm); b.position.set(sx * 0.2, 0.86, -0.06 + i * 0.07); b.rotation.z = -sx * (0.7 + i * 0.25); g.add(b); }
    }
    for (let i = 0; i < 3; i++) { const rib = bone(0.14, 0.022, bm); rib.position.set(0.005, 0.72 - i * 0.07, 0.235); rib.rotation.z = Math.PI / 2; g.add(rib); }
  }
  // +9: sırtta kemik halesi ve ışıltı
  if (tier >= 3) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.018, 6, 30), new THREE.MeshBasicMaterial({ color: r.eye }));
    ring.position.set(0, 0.92, -0.28); g.add(ring);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: r.eye, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.setScalar(0.9); glow.position.set(0, 0.6, -0.1); g.add(glow);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.scale.setScalar(size / 0.85);
  const root = new THREE.Group(); root.add(g);
  return root;
}

/** Takılara kademeye göre ışıltı halesi */
function tierHalo(root, tier, color) {
  if (!tier) return root;
  const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()).length();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: 0.25 + tier * 0.15, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(sz * (0.9 + tier * 0.25)); glow.position.copy(c);
  const g = new THREE.Group(); g.add(root, glow);
  // +7/+9: etrafında dönen ince ışık halkaları (ikonlarda da görünür)
  for (let i = 1; i < tier; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(sz * (0.42 + i * 0.08), sz * 0.018, 6, 40), new THREE.MeshBasicMaterial({ color }));
    ring.position.copy(c); ring.rotation.set(0.35 * i - 0.5, 0.4 * (i - 1.5), 0);
    g.add(ring);
  }
  return g;
}

/** id: eşya, ya da 'id#kademe' (ikon varyantları) */
function gearModel(id, size, plus = 0) {
  if (id.includes('#')) { const [base, t] = id.split('#'); id = base; plus = [0, 4, 7, 9][+t]; }
  const g = GEAR[id], tier = gearTier(plus);
  if (g?.staff) {
    const grp = new THREE.Group(), st = makeStaff(g, plus);
    st.scale.setScalar(size / 1.4); st.position.y = 0.6 * size / 1.4;
    grp.add(st);
    return grp;
  }
  if (g?.robe) {
    return makeRobeModel(g.robe, size, tier);
  }
  const def = itemDef(id);
  const root = instantiate(def.model, size, { tint: def.tint }).root;
  return g ? tierHalo(root, tier, RARITY[rarity(plus)].color) : root;
}
import { Player, Monster, Pickup, dist2D } from './entities.js';
import { Inventory, itemDef, isGear, rarity, RARITY } from './inventory.js';
import { Input } from './input.js';
import { UI, icon, SKILL_ICON } from './ui.js';
import { Base } from './base.js';
import { Quests } from './quests.js';
import { Smith } from './smith.js';
import { Camp } from './camp.js';
import { Hunt } from './hunt.js';
import { Dungeon, DAILY_RUNS } from './dungeon.js';
import { Progress } from './progress.js';
import { gearBonus, dropExtra, upgradeCost, RISKY_FROM, dismantleYield, rollBonus, rollBonuses, MAX_BONUS, GEMS, socketCount, itemName } from './items.js';
import { Skills } from './skills.js';
import { Guide, questTarget } from './guide.js';
import { INV_SLOTS } from './inventory.js';

const SAVE_KEY = 'ruhavcisi.save.v1';
export function readSave() {
  try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); return d && d.v === 1 ? d : null; } catch { return null; }
}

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
    this.camYaw = Math.PI; this.camPitch = 0.55; this.camDist = 16.5;
    this.camPos = new THREE.Vector3();

    this.monsters = []; // düşman + dost
    this.minions = []; // diriltilen iskeletler
    this.giants = [];  // Kemik Devi
    this.pickups = [];
    this.projectiles = [];
    this.zoneState = [];
    this.kills = 0;
    this.mapId = null;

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
    Object.values(NPCS).forEach((n) => { paths.add(n.quest.model); paths.add(n.smith.model); });
    Object.values(MONSTERS).forEach((m) => m.weapon && paths.add(m.weapon));
    Object.values(MAPS).forEach((mp) => mp.nature.forEach((n) => paths.add(n.model)));
    await loadAll([...paths], (p) => {
      $('loadFill').style.width = (p * 100) + '%';
      $('loadTxt').textContent = `Modeller yükleniyor… %${Math.round(p * 100)}`;
    });
    $('loadTxt').textContent = 'Hazırlanıyor…';
    await new Promise((r) => setTimeout(r, 30));

    // kademeli ikon varyantları: 'id#1' (+4), 'id#2' (+7), 'id#3' (+9)
    const variants = {};
    for (const id of Object.keys(GEAR)) for (const t of [1, 2, 3]) variants[`${id}#${t}`] = GEAR[id];
    this.icons = makeIcons({ ...ITEMS, ...GEAR, ...variants }, (id) => { const m = gearModel(id, 1); m.traverse((o) => { if (o.isSprite) o.visible = false; }); return m; });
    this.portraits = makePortraits(MONSTERS);
    this.input = new Input();
    this.ui = new UI(this.camera, this.icons, this.portraits);
    this.ui.game = this;
    this.input.onHoldTip = (a, el) => this.ui.showTip(a, el);
    this.input.onHoldEnd = () => this.ui.hideTip();
    this.inventory = new Inventory();
    this.inventory.onChange = () => { this.ui.renderInventory(this); this.smith?.render(); if (this.ui.baseOpen) this.base.renderPanel(this, this.ui.baseFocus); };
    this.base = new Base();
    this.quests = new Quests(this);
    this.smith = new Smith(this);
    this.camp = new Camp(this);
    this.mount = new Mount(this);
    this.hunt = new Hunt(this);
    this.dungeon = new Dungeon(this);
    this.progress = new Progress(this);
    $('portrait').addEventListener('click', () => this.progress.toggle());
    this.skills = new Skills(this);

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

  /** Tek bir yardımcı renderer ile model portresi çeker (yüz / tam boy) */
  snapshot(root, W, H, camPos, look, fov = 30) {
    if (!this.snapR) {
      this.snapR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      this.snapR.setPixelRatio(1); this.snapR.outputColorSpace = THREE.SRGBColorSpace;
      const sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight(0xe8dcff, 0x2a2030, 2.2));
      const key = new THREE.DirectionalLight(0xfff0d8, 1.7); key.position.set(2, 3, 4); sc.add(key);
      const rim = new THREE.DirectionalLight(0x7dffb0, 2.5); rim.position.set(-3, 2, -3); sc.add(rim);
      this.snapScene = sc;
    }
    const r = this.snapR, sc = this.snapScene;
    r.setSize(W, H);
    const parent = root.parent;
    sc.add(root);
    root.updateMatrixWorld(true);
    const cam = new THREE.PerspectiveCamera(fov, W / H, 0.05, 50);
    cam.position.copy(camPos); cam.lookAt(look);
    r.render(sc, cam);
    const url = r.domElement.toDataURL();
    sc.remove(root); if (parent) parent.add(root);
    return url;
  }

  /** Modeli kutusuna göre kadrajlar. part: 'face' (baş) | 'body' (tam boy) */
  framePortrait(root, W, H, part, side = 0.12, fov = 30) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root), h = box.max.y - box.min.y;
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
    const span = part === 'face' ? h * 0.5 : h * 1.2;
    const lookY = part === 'face' ? box.min.y + h * 0.7 : box.min.y + h * 0.5;
    const dist = span / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2)) + (part === 'face' ? 0.4 : 0.3);
    return this.snapshot(root, W, H, new THREE.Vector3(cx + dist * side, lookY + h * (part === 'face' ? 0.03 : 0.08), cz + dist), new THREE.Vector3(cx, lookY, cz), fov);
  }

  /** Oyuncu portreleri: başlangıç kartı, HUD madalyonu, envanter bebeği */
  heroPortrait(kind = 'card') {
    const p = this.player;
    const rot = p.root.rotation.y, pos = p.pos.clone();
    p.root.rotation.y = kind === 'face' ? 0.3 : 0.45; p.root.position.set(0, 0, 0);
    p.play('idle', 0); p.mixer.update(0.3);
    const url = kind === 'face' ? this.framePortrait(p.root, 128, 128, 'face') : kind === 'body' ? this.framePortrait(p.root, 220, 300, 'body') : this.framePortrait(p.root, 300, 360, 'body');
    p.root.rotation.y = rot; p.root.position.copy(pos);
    return url;
  }

  npcPortrait(def = NPCS.vadi.quest) {
    this.npcPics ??= {};
    if (this.npcPics[def.model]) return this.npcPics[def.model];
    const { root, model, clips } = instantiate(def.model, 1.85, { measure: 'height', tint: def.tint ?? null });
    root.rotation.y = -0.35;
    const idle = clips.find((c) => /idle/i.test(c.name));
    if (idle) { const mx = new THREE.AnimationMixer(model); mx.clipAction(idle).play(); mx.update(0.3); }
    return (this.npcPics[def.model] = this.framePortrait(root, 160, 160, 'face', -0.12));
  }

  refreshPortraits() {
    this.ui.setPortraits({ face: this.heroPortrait('face'), body: this.heroPortrait('body') });
  }

  /** save: kayıtlı oyun ya da null (yeni oyun) */
  start(save = null) {
    this.scene.add(this.player.root);
    if (save) this.loadSave(save);
    else {
      localStorage.removeItem(SAVE_KEY);
      this.inventory.add('potion', 3);
      this.inventory.add('stone', 1);
      this.inventory.add('bone', 2);
    }
    this.applyBase();
    this.player.hp = this.player.maxHp;
    this.started = true;
    this.enterMap(save?.map && MAPS[save.map] && !MAPS[save.map].dungeon ? save.map : 'vadi');
    $('loading').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('btnFull').addEventListener('click', () => this.fullscreen());
    // Tam ekranı desteklemeyen tarayıcılarda (ör. iPhone Safari) tuşu gizle
    if (!document.fullscreenEnabled && !document.documentElement.requestFullscreen) $('btnFull').classList.add('hidden');
    this.guide = new Guide(this.scene);
    $('baseClose').addEventListener('click', () => this.closeBase());
    this.ui.refreshSkills(true);
    this.ui.setPortraits({ npc: this.npcPortrait() });
    this.refreshPortraits();
    this.ui.log(save ? 'Hoş geldin, nekromant. Kaldığın yerden devam.' : 'Nekromant uyandı. Kamp ateşinin yanındaki Yaşlı Bekçi ile konuş.', 'loot');
    this.clock = new THREE.Clock();
    this.saveTimer = 20;
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    addEventListener('pagehide', () => this.save());
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /* ---------------- Kayıt ---------------- */
  save() {
    if (!this.started) return;
    const p = this.player;
    const data = {
      v: 1, map: this.mapId, lvl: p.level, xp: p.xp, equip: p.equip,
      inv: { slots: this.inventory.slots, gold: this.inventory.gold },
      base: this.base.levels, quest: this.quests.serialize(), daily: this.camp.serialize(), prog: this.progress.serialize(), mount: this.mount.serialize(), kills: this.kills, t: Date.now(),
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* depolama kapalı olabilir */ }
  }

  loadSave(d) {
    const p = this.player;
    p.level = Math.min(MAX_LEVEL, Math.max(1, d.lvl | 0)); p.xp = p.level >= MAX_LEVEL ? 0 : d.xp || 0;
    const ok = (it) => it && (GEAR[it.id] || ITEMS[it.id]);
    for (const slot of ['weapon', 'armor', 'accessory']) p.equip[slot] = ok(d.equip?.[slot]) ? d.equip[slot] : null;
    if (!p.equip.weapon) p.equip.weapon = { id: CLASSES.necro.weapon, plus: 0 };
    const slots = (d.inv?.slots || []).slice(0, INV_SLOTS).map((s) => (ok(s) ? s : null));
    while (slots.length < INV_SLOTS) slots.push(null);
    this.inventory.slots = slots;
    this.inventory.gold = d.inv?.gold || 0;
    for (const k of Object.keys(this.base.levels)) this.base.levels[k] = Math.min(3, d.base?.[k] | 0);
    this.quests.load(d.quest);
    this.camp.load(d.daily);
    this.progress.load(d.prog);
    this.mount.load(d.mount);
    this.kills = d.kills || 0;
    this.applyProgress();
    p.refreshVisuals();
  }

  /** Üs bonuslarını oyuncuya uygula */
  applyBase() {
    const p = this.player;
    p.baseHp = this.base.hpBonus;
    p.spellMul = this.base.spellMul;
    this.applyProgress();
  }

  /** Stat puanları, biyolog ve eşya bonuslarını oyuncuya uygula */
  applyProgress() {
    const p = this.player, b = this.progress.bonus();
    const gb = gearBonus(p.equip);
    for (const [k, v] of Object.entries(gb)) b[k] = (b[k] || 0) + v;
    p.extra = b;
    p.recalc();
    this.progress.render();
  }
  /** İskelet gücü çarpanı: üs × Ruh statı/biyolog × Ölü Dirilt ustalığı */
  minionMul(skill = 'summon') { return this.base.minionMul * (1 + (this.player.extra?.minion || 0)) * this.progress.skillMul(skill); }
  onSkillRank() { this.ui.refreshSkills(); this.applyProgress(); }

  onBaseChanged() {
    this.applyBase();
    this.quests.check();
    this.save();
  }

  onSkillUnlock(id) {
    this.ui.refreshSkills(false, id);
  }

  onLevelUp(lvl) {
    const sk = Object.values(SKILLS).find((k) => k.lvl === lvl);
    this.progress.render();
    const tierUp = lvl % 5 === 0 ? `İskeletlerin daha görkemli (${lvl / 5}. kademe)` : null;
    const sub = lvl >= MAX_LEVEL ? 'En üst seviyeye ulaştın!' : sk ? `Yeni yetenek: ${sk.name}` : tierUp ?? '+3 stat ve +1 yetenek puanı · portreye dokun';
    this.ui.banner(`Seviye ${lvl}`, sub, '', 'lvl');
    this.ui.floatText(this.player.pos, 'SEVİYE ATLADI!', 'heal', 2.4);
    navigator.vibrate?.([30, 30, 60]);
  }

  /* ---------------- Haritalar ---------------- */
  respawnPoint() {
    const sp = this.world.map.spawn;
    return new THREE.Vector3(sp.x, 0, sp.z);
  }

  /** Haritayı kurar. arrive: hedef haritadaki geçit indeksi (yoksa başlangıç noktası) */
  enterMap(id, arrive = null) {
    const map = MAPS[id];
    for (const m of this.monsters) if (!m.def.summon || m.dead) this.scene.remove(m.root);
    this.monsters = this.monsters.filter((m) => m.def.summon && !m.dead);
    for (const pk of this.pickups) this.scene.remove(pk.root);
    this.pickups = [];
    for (const pr of this.projectiles) this.scene.remove(pr.obj);
    this.projectiles = [];
    this.skills.reset();
    this.closeBase(); this.quests.close(); this.smith.close(); this.camp.close();
    if (map.dungeon) this.mount.ride(false);
    if (this.world) this.world.dispose();
    this.mapId = id;
    this.world = new World(this.scene, map);
    this.quests.npc = null;
    if (map.base) this.base.build(this.world); else this.base.world = null;
    // her adanın kampında görevci ve demirci (zindanda yok)
    if (NPCS[id]) {
      this.quests.spawnNpc(this.world, id);
      this.smith.spawn(this.world, id);
      this.camp.spawn(this.world, id);
      this.mount.spawn(this.world, id);
    } else { this.smith.npc = null; this.camp.way = this.camp.board = null; this.mount.stable = null; }
    this.hunt.enter();
    this.zoneState = map.zones.map((z) => ({ ...z, members: [], timers: [] }));
    for (const zs of this.zoneState) for (let i = 0; i < zs.count; i++) this.spawnMonster(zs);
    this.scatterLoot(map);
    // Oyuncunun konumu
    const p = this.player;
    if (arrive != null && this.world.portals[arrive]) {
      const pt = this.world.portals[arrive];
      p.pos.copy(pt.exit);
      p.root.rotation.y = Math.atan2(pt.fwd.x, pt.fwd.z);
    } else {
      p.pos.copy(this.respawnPoint());
      p.root.rotation.y = Math.PI;
    }
    // geçitten çıkışta kamera çapraz arkada (geçit görüşü kapatmasın)
    this.camYaw = p.root.rotation.y + Math.PI;
    p.target = null; p.autoMove = null;
    for (const a of this.followers()) {
      a.pos.set(p.pos.x + (Math.random() - 0.5) * 3, 0, p.pos.z + (Math.random() - 0.5) * 3);
      a.target = null; a.forced = null;
    }
    this.quests.onMap(id);
    this.pin = null; this.moveYaw = null;
    this.updateCamera(0, true);
    this.ui.setMap(map);
    if (map.dungeon) this.dungeon.enter(); else if (this.dungeon.active) this.dungeon.leave();
    if (this.started && this.lastBannerMap !== id && !map.dungeon) this.ui.banner(map.name, map.base ? 'Üs · Güvenli bölge' : `Yaratıklar Sv.${Math.min(...map.zones.filter((z) => !z.boss).map((z) => MONSTERS[z.type].level))}–${Math.max(...map.zones.filter((z) => !z.boss).map((z) => MONSTERS[z.type].level))}`, 'soul');
    this.lastBannerMap = id;
    this.save();
  }

  /** Ekranı karartıp işlemi yap */
  fadeOut(fn) {
    if (this.traveling) return;
    this.traveling = true;
    $('fade').classList.add('on');
    setTimeout(() => { fn(); setTimeout(() => { $('fade').classList.remove('on'); this.traveling = false; }, 120); }, 380);
  }

  /** Bugün kalan kule giriş hakkı */
  get kuleRuns() { const d = this.camp.ensureDaily(); return DAILY_RUNS - (d.kule || 0); }

  /** Işınlanma taşı: başka adanın kampına geç */
  teleport(id) {
    if (this.traveling) return;
    if (MAPS[id].dungeon) {
      if (this.kuleRuns <= 0) { this.ui.log('Bugünlük kule giriş hakkın bitti.', 'bad'); return; }
      const d = this.camp.ensureDaily(); d.kule = (d.kule || 0) + 1;
    }
    this.traveling = true;
    $('fade').classList.add('on');
    setTimeout(() => {
      this.enterMap(id, null);
      setTimeout(() => { $('fade').classList.remove('on'); this.traveling = false; }, 120);
    }, 380);
  }

  travel(portal) {
    const p = this.player;
    if (p.level < portal.req) { this.ui.log(`${MAPS[portal.to].name} için Sv.${portal.req} gerekli`, 'bad'); return; }
    if (this.traveling) return;
    this.traveling = true;
    $('fade').classList.add('on');
    setTimeout(() => {
      this.enterMap(portal.to, portal.arrive);
      setTimeout(() => { $('fade').classList.remove('on'); this.traveling = false; }, 120);
    }, 380);
  }

  /* ---------------- Etkileşim (NPC / bina / geçit) ---------------- */
  findInteract() {
    const pos = this.player.pos;
    if (this.player.dead) return null;
    if (this.quests.near(pos)) {
      const mine = this.quests.hereMap === this.mapId;
      return { kind: 'npc', label: mine && this.quests.status === 'ready' ? 'Teslim et' : 'Konuş' };
    }
    if (this.smith.near(pos)) return { kind: 'smith', label: 'Demirci' };
    if (this.camp.nearWay(pos)) return { kind: 'way', label: 'Işınlan' };
    if (this.dungeon.nearGate(pos)) return { kind: 'gate', label: this.dungeon.gateLabel };
    if (this.mount.nearStable(pos)) return { kind: 'stable', label: this.mount.label };
    if (this.camp.nearBoard(pos)) return { kind: 'board', label: this.camp.readyCount ? 'Günlük · Ödül!' : 'Günlük' };
    const b = this.world.map.base ? this.base.nearest(pos) : null;
    if (b) return { kind: 'build', key: b, label: BUILDINGS[b].name };
    for (const pt of this.world.portals) {
      if (Math.hypot(pos.x - pt.x, pos.z - pt.z) < 6.2) return { kind: 'portal', pt, label: `${MAPS[pt.to].name}${this.player.level < pt.req ? ` · Sv.${pt.req}` : ''}` };
    }
    return null;
  }

  interact() {
    const it = this.interactTarget;
    if (!it) return;
    if (it.kind === 'npc') this.quests.open();
    else if (it.kind === 'smith') this.smith.show();
    else if (it.kind === 'way') this.camp.show('travel');
    else if (it.kind === 'gate') this.dungeon.useGate();
    else if (it.kind === 'board') this.camp.show('daily');
    else if (it.kind === 'stable') this.camp.show('mount');
    else if (it.kind === 'build') this.openBase(it.key);
    else if (it.kind === 'portal') this.travel(it.pt);
  }

  openBase(focus) {
    this.ui.baseOpen = true; this.ui.baseFocus = focus;
    $('basePanel').classList.remove('hidden');
    this.base.renderPanel(this, focus);
  }
  closeBase() { this.ui.baseOpen = false; $('basePanel').classList.add('hidden'); }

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
    this.hunt.maybeElite(m);
    this.monsters.push(m);
    zs.members.push(m);
    return m;
  }

  scatterLoot(map) {
    const r = rng(99 + map.seed);
    // Haritaya dağılmış eşyalar
    const table = [['stone', 6], ['potion', 6], ['ore', 8], ['bone', 6], ['coin', 12]];
    const span = map.size * 0.85, hub = map.hub;
    for (const [id, n] of table) {
      for (let i = 0; i < n; i++) {
        let x, z;
        do { x = (r() - 0.5) * span; z = (r() - 0.5) * span; } while (Math.hypot(x - hub.x, z - hub.z) < hub.r + 2);
        const p = { x, z };
        this.world.resolve(p, 0.6);
        this.dropItem(id, id === 'coin' ? 5 + Math.floor(r() * 10) : 1, new THREE.Vector3(p.x, 0, p.z));
      }
    }
  }

  dropItem(id, qty, pos, plus = 0, extra = null) {
    const gear = isGear(id);
    const root = gearModel(id, id === 'coin' ? 0.45 : GEAR[id]?.staff ? 1.1 : GEAR[id]?.robe ? 0.8 : gear ? 0.7 : 0.55, plus);
    const g = new THREE.Group();
    g.add(root);
    g.position.copy(pos);
    g.position.y = 0;
    this.scene.add(g);
    const pk = new Pickup(id, qty, g, gear ? RARITY[rarity(plus)].color : null);
    pk.plus = plus; pk.extra = extra;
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
      this.giants = this.giants.filter((a) => a !== m);
      if (!m.expired) this.ui.log(m.def.giant ? 'Kemik Devi yıkıldı!' : 'Bir iskeletin parçalandı.', 'bad');
      return;
    }
    this.kills++;
    this.quests.onKill(m.type);
    this.camp.on('kill', m.type);
    this.player.gainXp(m.xpVal ?? m.def.xp, this);
    this.hunt.onKill(m);
    this.mount.onKill(m);
    // biyolog parçası ve ruh kitabı
    const bio = this.progress.bioDrop(m.type);
    if (bio) this.dropItem(bio, 1, m.pos.clone().add(new THREE.Vector3(0.5, 0, -0.5)));
    const bookCh = m.def.boss ? 0.5 : m.def.static ? 0.3 : m.affix ? 0.05 : this.dungeon.active ? 0.015 : 0.002;
    if (!m.def.static && !m.def.boss && m.def.level >= 4 && Math.random() < 0.012) this.dropItem('enchant', 1, m.pos.clone().add(new THREE.Vector3(0.4, 0, 0.6)));
    if (this.player.level >= 8 && Math.random() < bookCh) this.dropItem('book', 1, m.pos.clone().add(new THREE.Vector3(-0.5, 0, 0.5)));
    if (this.player.target === m) this.player.target = null;
    // Ganimet
    for (const [id, min, max, chance] of m.def.drops) {
      if (Math.random() < chance) {
        const q = min + Math.floor(Math.random() * (max - min + 1));
        const off = new THREE.Vector3((Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 1.6);
        this.dropItem(id, q, m.pos.clone().add(off));
      }
    }
    if (Math.random() < (m.gearChance ?? m.def.gear ?? 0)) this.dropGear(m);
    this.scheduleRespawn(m);
  }

  /** Yaratığın seviyesine uygun rastgele ekipman */
  dropGear(m) {
    const lvl = m.def.level + 1;
    let pool = Object.entries(GEAR).filter(([, g]) => g.lvl <= lvl && g.lvl >= lvl - 5);
    if (!pool.length) return;
    const [id] = pool[Math.floor(Math.random() * pool.length)];
    const plus = Math.random() < 0.25 ? 1 + Math.floor(Math.random() * Math.min(3, m.def.level / 2 + 1)) : 0;
    this.dropItem(id, 1, m.pos.clone().add(new THREE.Vector3((Math.random() - 0.5), 0, (Math.random() - 0.5))), plus, dropExtra(id, m.affix || m.def.boss ? 1 : 0));
  }

  /** Belirli seviyede rastgele bir eşya düşür (maxPlus: en yüksek +) */
  dropGearAt(lvl, pos, maxPlus = 2) {
    const pool = Object.entries(GEAR).filter(([, g]) => g.lvl <= lvl && g.lvl >= lvl - 6);
    if (!pool.length) return;
    const [id] = pool[Math.floor(Math.random() * pool.length)];
    this.dropItem(id, 1, pos, Math.floor(Math.random() * (maxPlus + 1)), dropExtra(id, maxPlus >= 4 ? 1 : 0));
  }

  scheduleRespawn(m) {
    const zs = m.zone;
    if (!zs) return;
    zs.members = zs.members.filter((x) => x !== m);
    zs.timers.push(zs.respawn);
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
    const old = this.player.equip[slot];
    inv.slots[i] = old ? { ...old, qty: 1 } : null;
    const { qty, ...it } = s;
    this.player.equip[slot] = { ...it, plus: s.plus || 0 };
    this.onGearChanged();
    this.ui.log(`${this.gearName(this.player.equip[slot])} kuşanıldı`, 'good');
  }

  /** Kuşanılı eşyayı çantanın belirli slotuna bırak (orada uygun eşya varsa yer değiştirir) */
  unequipTo(slot, i) {
    const inv = this.inventory, t = inv.slots[i];
    if (t) {
      if (isGear(t.id) && GEAR[t.id].slot === slot) this.equipFromSlot(i);
      else this.ui.log('Bu slot dolu.', 'bad');
      return;
    }
    const it = this.player.equip[slot];
    if (!it) return;
    if (slot === 'weapon') { this.ui.log('Silahsız kalamazsın.', 'bad'); return; }
    this.player.equip[slot] = null;
    inv.slots[i] = { ...it, qty: 1 };
    this.onGearChanged();
  }

  unequip(slot) {
    const it = this.player.equip[slot];
    if (!it) return;
    if (slot === 'weapon') { this.ui.log('Silahsız kalamazsın.', 'bad'); return; }
    if (!this.inventory.hasSpace()) { this.ui.log('Envanter dolu!', 'bad'); return; }
    this.player.equip[slot] = null;
    const { id, plus, ...extra } = it;
    this.inventory.add(id, 1, plus, extra);
    this.onGearChanged();
  }

  onGearChanged() {
    this.applyProgress();
    this.player.refreshVisuals();
    if (this.started) this.refreshPortraits();
    this.inventory.onChange();
  }

  gearName(it) { return GEAR[it.id].name + (it.plus ? ` +${it.plus}` : ''); }

  /** ref: {where:'inv', i} | {where:'eq', slot} */
  gearRef(ref) { return ref.where === 'eq' ? this.player.equip[ref.slot] : this.inventory.slots[ref.i]; }

  upgradeInfo(it) {
    if (it.plus >= UPGRADE.max) return null;
    const plus = it.plus || 0;
    return { cost: upgradeCost(plus), chance: Math.min(1, UPGRADE.chance[plus] + this.base.upgradeBonus), risky: plus >= RISKY_FROM };
  }

  /** Bedeli karşılanıyor mu? */
  canPay(c) { return Object.entries(c).every(([id, n]) => this.inventory.count(id) >= n); }

  upgrade(ref, useBless = false) {
    const it = this.gearRef(ref);
    if (!it) return;
    const info = this.upgradeInfo(it);
    if (!info) { this.ui.log('Zaten en üst seviyede (+9).', 'bad'); return; }
    const inv = this.inventory, c = info.cost;
    if (!this.canPay(c)) { this.ui.log('Malzeme yetersiz!', 'bad'); return; }
    if (useBless && info.risky && !inv.count('bless')) useBless = false;
    for (const [id, n] of Object.entries(c)) inv.remove(id, n);
    if (useBless && info.risky) inv.remove('bless', 1);
    const ok = Math.random() < info.chance;
    if (ok) {
      it.plus = (it.plus || 0) + 1;
      this.ui.floatText(this.player.pos, `+${it.plus}!`, 'heal', 2.4);
      const t = gearTier(it.plus);
      if (t > gearTier(it.plus - 1)) this.ui.banner(this.gearName(it), `${RARITY[t].name} görünüm kazandı!`, 'soul');
      else this.ui.log(`Güçlendirme başarılı! ${this.gearName(it)}`, 'good');
      this.quests.onUpgrade();
      this.camp.on('upgrade');
      this.world.emit(this.player.pos.clone().setY(1), { color: RARITY[rarity(it.plus)].color, count: 30, speed: 3, up: 3, gravity: -3, life: 0.9, size: 0.25, spread: 0.6 });
    } else if (info.risky && !useBless) {
      it.plus = Math.max(0, (it.plus || 0) - 1);
      this.ui.banner('Güçlendirme Başarısız', `${this.gearName(it)} bir seviye düştü`, '', 'up');
    } else this.ui.log(useBless && info.risky ? 'Başarısız, ama kutsama eşyayı korudu.' : 'Güçlendirme başarısız, malzemeler gitti.', 'bad');
    navigator.vibrate?.(ok ? [20, 40, 60] : 80);
    if (ref.where === 'eq') { this.onGearChanged(); } else inv.onChange();
    this.save();
    return ok;
  }

  /** Parçala: eşyayı malzemeye çevir */
  dismantle(i) {
    const s = this.inventory.slots[i];
    if (!s || !isGear(s.id)) return;
    const y = dismantleYield(s);
    this.inventory.takeSlot(i);
    for (const [id, n] of Object.entries(y)) this.inventory.add(id, n);
    this.ui.log(`${this.gearName(s)} parçalandı: ${Object.entries(y).map(([id, n]) => `${n} ${itemName(id)}`).join(', ')}`, 'loot');
    this.save();
  }

  /** Efsun: ekle (3'e kadar) ya da hepsini yeniden belirle. 1 Efsun Parşömeni. */
  enchant(ref, mode) {
    const it = this.gearRef(ref);
    if (!it || !this.inventory.count('enchant')) return false;
    const bon = it.bon || [];
    if (mode === 'add' && bon.length >= MAX_BONUS) return false;
    this.inventory.remove('enchant', 1);
    if (mode === 'add') it.bon = [...bon, rollBonus(it.id, bon.map((b) => b[0]))];
    else it.bon = rollBonuses(it.id, Math.max(1, bon.length));
    if (ref.where === 'eq') this.onGearChanged(); else this.inventory.onChange();
    this.save();
    return true;
  }

  /** Ruh taşı yuvaya tak (yuva doluysa üstüne yazılır) */
  socket(ref, k, gem) {
    const it = this.gearRef(ref);
    if (!it || !GEMS[gem] || k >= socketCount(it) || !this.inventory.remove(gem, 1)) return false;
    it.gems = [...(it.gems || [])]; it.gems[k] = gem;
    if (ref.where === 'eq') this.onGearChanged(); else this.inventory.onChange();
    this.save();
    return true;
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

  /** Oyuncuyu takip eden herkes: diriltilen iskeletler + Kemik Devi */
  followers() { return this.giants.length ? this.minions.concat(this.giants) : this.minions; }

  summonLimit() { return SUMMON.max(this.player.level) + (this.player.summonBonus || 0) + this.base.summonExtra; }
  summonCd() { return Math.max(2, SUMMON.cd - this.base.summonCdCut) * (1 - (this.player.cdr || 0)); }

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
    p.summonCd = this.summonCd();
    p.castSummon();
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
    const mul = this.minionMul();
    m.level = L;
    m.adornSummon(SUMMON.tier(L), this.player.auraColor ?? 0x7dffb0);
    m.maxHp = m.hp = Math.round(SUMMON.hp(L) * mul);
    m.pos.copy(pos);
    m.root.rotation.y = this.player.root.rotation.y;
    this.scene.add(m.root);
    m.becomeAlly(this);
    m.dmg = Math.round(SUMMON.dmg(L) * mul);
    m.hp = m.maxHp;
    m.rise = m.riseTotal = SUMMON.rise;
    m.life = SUMMON.life + this.base.lifeBonus;
    m.root.position.y = -m.def.size;
    if (target && !target.dead) m.command('attack', target);
    this.monsters.push(m);
    this.minions.push(m);
    this.summonFx(pos);
    this.quests.onSummon();
    this.camp.on('summon');
  }

  /** Kemik Devi: büyük, güçlü, kısa ömürlü (sınırdan sayılmaz) */
  raiseGiant() {
    const p = this.player, L = p.level, mul = this.minionMul('giant');
    for (const g of this.giants) { g.expired = true; g.die(this, null); }
    p.castSummon();
    const fwd = new THREE.Vector3(Math.sin(p.root.rotation.y), 0, Math.cos(p.root.rotation.y));
    const pos = p.pos.clone().addScaledVector(fwd, 3);
    this.world.resolve(pos, 0.8);
    const m = new Monster('giant', null);
    m.level = L;
    m.adornSummon(SUMMON.tier(L), this.player.auraColor ?? 0x7dffb0);
    m.root.rotation.y = p.root.rotation.y;
    this.scene.add(m.root);
    m.becomeAlly(this);
    m.maxHp = m.hp = Math.round(SUMMON.hp(L) * 4 * mul);
    m.dmg = Math.round(SUMMON.dmg(L) * 2.5 * mul);
    m.pos.copy(pos);
    m.rise = m.riseTotal = 1.6;
    m.life = SKILLS.giant.life + this.base.lifeBonus;
    m.root.position.y = -m.def.size;
    const t = p.target && !p.target.dead && p.target.team === 'enemy' ? p.target : null;
    if (t) m.command('attack', t);
    this.monsters.push(m);
    this.giants.push(m);
    this.summonFx(pos); this.summonFx(pos.clone().add(new THREE.Vector3(0.8, 0, 0.5)));
    this.burstFx(pos.clone().setY(0.5), 2.5, p.auraColor ?? 0x7dffb0);
    this.ui.log('Kemik Devi topraktan yükseliyor!', 'good');
    return true;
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
    if (!all.length) { this.ui.log('Önce ☠ ile iskelet dirilt.', 'bad'); return; }
    if (type === 'attack') {
      const p = this.player;
      let t = p.target && !p.target.dead && p.target.team === 'enemy' ? p.target : this.nearestEnemy(p.pos, 18);
      if (!t) { this.ui.log('Saldırılacak düşman yok.', 'bad'); return; }
      p.target = t;
      all.forEach((a) => a.command('attack', t));
      this.ui.log(`İskeletler ${t.def.name} hedefine saldırıyor!`, 'good');
    } else {
      all.forEach((a) => a.command('recall'));
      this.ui.log('İskeletler yanına dönüyor.', 'good');
    }
  }

  /** Ordu şu an saldırıda mı? (tek tuş: saldır ⇄ geri çağır) */
  armyEngaged() { return this.followers().some((a) => a.forced || (a.target && !a.target.dead && !a.recallTimer)); }
  allyToggle() { this.allyCommand(this.armyEngaged() ? 'recall' : 'attack'); }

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
    if (this.dungeon.active) {
      this.ui.log('Kulede düştün; kampa geri döndün.', 'bad');
      this.dungeon.leave();
      this.enterMap('vadi');
      return;
    }
    for (const m of this.monsters) if (m.team === 'enemy' && m.state === 'chase') { m.state = 'return'; m.target = null; }
    const sp = this.respawnPoint();
    for (const a of this.followers()) a.pos.set(sp.x + (Math.random() - 0.5) * 3, 0, sp.z + (Math.random() - 0.5) * 3 - 2);
  }

  /** Otomatik yürüme: işarete ya da görev hedefine (gerekirse geçitlerden geçerek) */
  setAutoWalk(on) {
    if (on && !this.guideTarget) { this.ui.log('Gidilecek hedef yok. Haritaya işaret koy ya da görev al.', 'bad'); on = false; }
    this.autoWalk = on;
    this.awStuck = 0; this.awDetour = 0; this.awLast = null;
    if (on) this.ui.log(`Otomatik yürüyüş: ${this.guideTarget.label}`, 'good');
  }

  /** Bu karede yürünecek dünya yönü (null: dur) */
  autoWalkStep(dt) {
    const p = this.player, t = this.guideTarget;
    if (!t || p.dead || this.traveling) { if (!t) this.setAutoWalk(false); return null; }
    const dx = t.x - p.pos.x, dz = t.z - p.pos.z, d = Math.hypot(dx, dz);
    const arrive = t.portal != null ? 2.2 : Math.max(2.2, (t.r || 3) * (t.zone ? 0.6 : 0.8));
    if (d < arrive) {
      if (t.portal != null && this.world.portals[t.portal]) { this.travel(this.world.portals[t.portal]); return null; }
      this.setAutoWalk(false);
      this.ui.log('Hedefe vardın.', 'good');
      return null;
    }
    // takılma tespiti: ilerleme yoksa bir süre yana sap
    this.awT = (this.awT || 0) + dt;
    if (this.awT > 0.5) {
      if (this.awLast && Math.hypot(p.pos.x - this.awLast.x, p.pos.z - this.awLast.z) < 0.5) { this.awDetour = 0.9; this.awSide = -(this.awSide || 1); }
      this.awLast = { x: p.pos.x, z: p.pos.z }; this.awT = 0;
    }
    let a = Math.atan2(dx, dz);
    if (this.awDetour > 0) { this.awDetour -= dt; a += this.awSide * 1.2; }
    return { x: Math.sin(a), z: Math.cos(a) };
  }

  /** Haritaya konan işaret (null: kaldır) */
  setPin(pin) {
    this.pin = pin;
    if (pin) this.ui.log('İşaret konuldu — zemindeki okları takip et', 'loot');
  }

  /**
   * Kamera: sağ tarafta sürükleyerek serbestçe döndürülür. Joystick her zaman EKRANA göredir
   * (yukarı = ekranın içine). Kamera yalnızca karakter ileriye doğru koşarken yavaşça arkasına
   * geçer ve eğim varsayılana döner; yana ya da geriye koşarken dönmez (daire çizme olmaz).
   */
  autoCamera(dt, mv, dragging) {
    const p = this.player;
    this.moveYaw = this.camYaw;
    const len = Math.hypot(mv.x, mv.y);
    if (dragging) { this.camFree = 0.6; return; }
    this.camFree = Math.max(0, (this.camFree || 0) - dt);
    if (p.dead || len < 0.3 || this.camFree > 0) return;
    this.camPitch += (0.55 - this.camPitch) * Math.min(1, dt * 1.5);
    const ang = Math.abs(Math.atan2(mv.x, mv.y)); // 0 = ileri
    if (ang > 0.75) return;
    const want = p.root.rotation.y + Math.PI;
    const d = ((want - this.camYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.camYaw += d * Math.min(1, dt * 2.2 * (1 - ang / 0.75));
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
    const cd = inp.consumeCam(), sens = inp.isTouch ? 0.0065 : 0.005;
    this.camYaw -= cd.x * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + cd.y * sens * 0.7, 0.22, 1.1);
    const mvIn = inp.getMove();
    if (this.autoWalk && (Math.hypot(mvIn.x, mvIn.y) > 0.15 || inp.pressed.has('autowalk'))) { this.setAutoWalk(false); inp.pressed.delete('autowalk'); }
    if (inp.pressed.has('autowalk')) this.setAutoWalk(true);
    const autoDir = this.autoWalk ? this.autoWalkStep(dt) : null;
    this.autoCamera(dt, autoDir ? { x: 0, y: 1 } : mvIn, inp.cam.id !== null);

    // Aksiyonlar
    let mv = mvIn;
    if (autoDir) {
      // dünya yönünü joystick girdisine çevir (Player.update'in tersi)
      const sn = Math.sin(this.moveYaw), cs = Math.cos(this.moveYaw);
      mv = { x: autoDir.x * cs - autoDir.z * sn, y: -(autoDir.x * sn + autoDir.z * cs) };
    }
    if (inp.pressed.has('bag')) this.ui.toggleInventory();
    if (inp.pressed.has('map')) this.ui.toggleMap();
    if (inp.pressed.has('char')) this.progress.toggle();
    if (inp.pressed.has('mount')) this.mount.toggle();
    if (inp.pressed.has('attack') || inp.held.has('attack')) p.tryAttack(this);
    if (inp.pressed.has('summon')) this.trySummon();
    for (const id of ['shield', 'nova', 'drain', 'giant']) if (inp.pressed.has(id)) this.skills.cast(id);
    if (inp.pressed.has('interact')) this.interact();
    if (inp.pressed.has('potion')) this.useItem('potion');
    if (inp.pressed.has('ally')) this.allyToggle();
    inp.endFrame();

    p.update(dt, mv, this.moveYaw, this);
    this.mount.update(dt);
    // yumuşak hedef: hedef yoksa yakındaki düşmanı göster
    if (!p.target || p.target.dead || p.target.team !== 'enemy' || dist2D(p.pos, p.target.pos) > 12) p.target = this.nearestEnemy(p.pos, 6);

    for (const m of this.monsters) m.update(dt, this);
    this.skills.update(dt);
    this.hunt.update(dt);
    this.dungeon.update(dt);
    this.updateProjectiles(dt);
    this.quests.update(dt, p);
    this.smith.update(dt, p);
    // Yön gösterici: işaret öncelikli, yoksa görev hedefi
    this.questGoal = questTarget(this);
    if (this.pin && dist2D(p.pos, this.pin) < 4) { this.setPin(null); this.ui.log('İşarete ulaştın.', 'good'); }
    this.guideTarget = this.pin ? { ...this.pin, r: 3, kind: 'pin', label: 'İşaret' } : this.questGoal ? { ...this.questGoal, kind: 'quest' } : null;
    this.guide.update(dt, p, this.guideTarget);
    if (this.world.map.base) this.base.update(dt);
    // Yakındaki etkileşim (NPC / bina / geçit)
    this.interactTarget = this.findInteract();
    if (this.ui.baseOpen && this.interactTarget?.kind !== 'build') this.closeBase();
    if (this.ui.dialogOpen && this.interactTarget?.kind !== 'npc') this.quests.close();
    if (this.smith.open && this.interactTarget?.kind !== 'smith') this.smith.close();
    if (this.camp.open && !(this.interactTarget?.kind === 'way' && this.camp.open === 'travel') && !(this.interactTarget?.kind === 'board' && this.camp.open === 'daily') && !(this.interactTarget?.kind === 'stable' && this.camp.open === 'mount')) this.camp.close();
    this.saveTimer -= dt;
    if (this.saveTimer <= 0) { this.saveTimer = 20; this.save(); }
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
        const left = this.inventory.add(pk.id, pk.qty, pk.plus, pk.extra);
        if (left > 0) { pk.qty = left; this.ui.log('Envanter dolu!', 'bad'); continue; }
        this.ui.loot(pk.id, pk.qty, pk.plus);
        if (pk.id === 'bone') this.camp.on('bone', pk.qty);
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
    const look = new THREE.Vector3(p.x, p.y + 3.4, p.z); // görüş biraz yukarıda: önü daha çok görünür
    const cp = Math.cos(this.camPitch);
    const desired = new THREE.Vector3(
      target.x + Math.sin(this.camYaw) * cp * this.camDist,
      target.y + Math.sin(this.camPitch) * this.camDist,
      target.z + Math.cos(this.camYaw) * cp * this.camDist,
    );
    // Engellerde kamera yaklaşmaz: sabit mesafe, sarsıntısız takip
    if (snap) this.camPos.copy(desired);
    else this.camPos.lerp(desired, 1 - Math.exp(-dt * 14));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(look);
  }
}

const game = new Game();
window.__game = game; // hata ayıklama için
game.load().then(() => {
  // Nekromant tanıtım kartı
  const c = CLASSES.necro;
  const save = readSave();
  const skills = Object.entries(SKILLS).map(([id, k]) => `<div class="cSkill" title="${k.name}">${icon(SKILL_ICON[id])}<span>${k.name}</span>${k.lvl > 1 ? `<i>Sv.${k.lvl}</i>` : ''}</div>`).join('');
  $('classCards').innerHTML = `
    <div class="heroCard">
      <img src="${game.heroPortrait()}" alt="">
      <div>
        <div class="cName">${icon('i-skull')} ${c.name}</div>
        <div class="cDesc">${c.desc}</div>
        <div class="cSkills">${skills}</div>
        <div class="startBtns">
          ${save ? `<button id="btnStart">Devam Et · Sv.${save.lvl} ${MAPS[save.map]?.name ?? ''}</button><button id="btnNew">Yeni Oyun</button>` : '<button id="btnStart">Başla</button>'}
        </div>
      </div>
    </div>`;
  const go = (sv) => {
    if (matchMedia('(pointer: coarse)').matches) game.fullscreen();
    game.start(sv);
  };
  $('btnStart').addEventListener('click', () => go(save));
  $('btnNew')?.addEventListener('click', () => { if (confirm('Kayıtlı oyun silinsin ve yeni oyun başlasın mı?')) go(null); });
  const q = new URLSearchParams(location.search);
  if (q.has('autostart')) game.start(q.has('fresh') ? null : save);
}).catch((e) => {
  console.error(e);
  $('loadTxt').textContent = 'Yükleme hatası: ' + e.message;
});
