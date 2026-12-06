import { MOUNT } from './mount.js';
import * as THREE from 'three';
import { instantiate, findClip } from './assets.js';
import { MONSTERS, PLAYER, CLASSES, GEAR, UPGRADE, SKILLS, MAX_LEVEL } from './config.js';
import { dressHead, dressBody, setRobe, makeStaff, bone, skullMesh, glowTex } from './necro.js';

const tmp = new THREE.Vector3();
// Silahların eldeki duruşu: elin ucuna göre ek konum (metre) ve dönüş (radyan).
export const WEAPON_POSE = {
  staff: { rot: [0, 0, 0], pos: [0, 0.02, 0.05] },
  sword: { rot: [Math.PI / 2, 0, 0], pos: [0, 0.04, 0.02] },
};

const _v = new THREE.Vector3();
/**
 * Bir uzuv (kol/gövde) için takma çerçevesi bulur.
 * Kenney skinned modellerde kemik uzayı görünen mesh'ten farklı ölçekte olduğundan
 * kemiğin altına (boneInverse · bindMatrix) çerçevesi eklenir: çerçeve koordinatları = mesh koordinatları.
 * @returns {{frame: THREE.Object3D, box: THREE.Box3}} box: uzvun çerçevedeki sınır kutusu
 */
export function limbFrame(model, name) {
  const node = model.getObjectByName(name);
  if (!node) return null;
  let sm = null, idx = -1;
  model.traverse((o) => {
    if (sm || !o.isSkinnedMesh) return;
    const i = o.skeleton.bones.indexOf(node);
    if (i >= 0) { sm = o; idx = i; }
  });
  const box = new THREE.Box3();
  if (sm) {
    const frame = new THREE.Group();
    frame.matrixAutoUpdate = false;
    frame.matrix.copy(sm.skeleton.boneInverses[idx]).multiply(sm.bindMatrix);
    node.add(frame);
    // uzva bağlı köşelerin kutusu (mesh/geometri uzayında)
    const pos = sm.geometry.attributes.position, si = sm.geometry.attributes.skinIndex, sw = sm.geometry.attributes.skinWeight;
    for (let i = 0; i < pos.count; i++) {
      for (let k = 0; k < 4; k++) {
        if (si.getComponent(i, k) === idx && sw.getComponent(i, k) > 0.5) { box.expandByPoint(_v.fromBufferAttribute(pos, i)); break; }
      }
    }
    return { frame, box };
  }
  // Skinned değil: düğüm doğrudan mesh (graveyard karakterleri)
  if (node.isMesh) { node.geometry.computeBoundingBox(); box.copy(node.geometry.boundingBox); }
  return { frame: node, box };
}

/** Nesneyi uzva takar. pose.at: 'tip' = uzvun alt ucu (el), 'mid' = orta; pos metre cinsinden ek kayma */
export function attachScaled(actor, limb, obj, pose) {
  actor.root.updateMatrixWorld(true);
  const ws = limb.frame.getWorldScale(new THREE.Vector3());
  const b = limb.box, c = b.getCenter(new THREE.Vector3());
  const anchor = pose.at === 'mid' ? c : new THREE.Vector3(c.x, b.min.y + (b.max.y - b.min.y) * 0.12, c.z);
  obj.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z);
  obj.rotation.set(...pose.rot);
  obj.position.set(anchor.x + pose.pos[0] / ws.x, anchor.y + pose.pos[1] / ws.y, anchor.z + pose.pos[2] / ws.z);
  limb.frame.add(obj);
}

/** Modeli uzun ekseni +Y olacak, tutma noktası (alt uç ya da orta) orijinde olacak şekilde sarar */
function alignY(root, { center = false, grip = 0.15 } = {}) {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const inner = new THREE.Group();
  inner.add(root);
  if (size.x >= size.y && size.x >= size.z) inner.rotation.z = Math.PI / 2;
  else if (size.z >= size.y) inner.rotation.x = -Math.PI / 2;
  const wrap = new THREE.Group();
  wrap.add(inner);
  wrap.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(inner);
  const c = b2.getCenter(new THREE.Vector3());
  const h = b2.max.y - b2.min.y;
  inner.position.set(-c.x, center ? -c.y : -(b2.min.y + h * grip), -c.z);
  return wrap;
}

/** Silah modeli: asa (nekromant) ya da Kenney silah modeli (yaratıklar) */
export function makeWeaponModel(g, plus = 0) {
  if (g.staff) return makeStaff(g, plus);
  const grp = new THREE.Group();
  const { root } = instantiate(g.model, g.size || 0.95, { tint: g.tint });
  grp.add(alignY(root));
  return grp;
}

function angleTo(from, to) { return Math.atan2(to.x - from.x, to.z - from.z); }
function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, t);
}
export function dist2D(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }

/** Ortak: model + animasyon karıştırıcı + can */
class Actor {
  constructor(modelPath, size, animMap, measure, opts = {}) {
    const { root, model, clips } = instantiate(modelPath, size, { measure, ...opts });
    this.root = root;
    this.model = model;
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = {};
    for (const [key, name] of Object.entries(animMap)) {
      const clip = findClip(clips, name);
      if (clip) this.actions[key] = this.mixer.clipAction(clip);
    }
    for (const k of ['attack', 'death', 'roll', 'hit']) {
      const a = this.actions[k];
      if (a) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    }
    this.current = null;
    this.radius = 0.5;
    this.dead = false;
  }
  get pos() { return this.root.position; }

  play(name, fade = 0.18, restart = false) {
    const next = this.actions[name] || (name === 'run' ? this.actions.walk : null);
    if (!next) return;
    if (this.current === next && !restart) return;
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (this.current && this.current !== next) this.current.fadeOut(fade);
    this.current = next;
  }
  clipLen(name) { return this.actions[name]?.getClip().duration ?? 0.6; }
  faceTowards(angle, dt, speed = 12) { this.root.rotation.y = lerpAngle(this.root.rotation.y, angle, dt * speed); }
}

/* ======================= OYUNCU ======================= */
export class Player extends Actor {
  constructor(clsId) {
    const cls = CLASSES[clsId];
    super(cls.model, 1.8, {
      idle: 'idle', run: 'sprint', walk: 'walk', attack: 'holding-right-shoot',
      roll: 'jump', death: 'die', summon: 'interact-right', ride: 'sit',
    }, 'height', { recolor: 'robe_novice' });
    this.actions.summon?.setLoop(THREE.LoopOnce, 1);
    this.actions.attack2?.setLoop(THREE.LoopOnce, 1);
    this.clsId = clsId;
    this.cls = CLASSES[clsId];
    this.team = 'player';
    this.radius = 0.45;
    this.level = 1; this.xp = 0;
    this.atkTimer = 0; this.atkLock = 0; this.hitPending = null; this.combo = 0;
    this.rollTimer = 0; this.rollCd = 0; this.rollDir = new THREE.Vector3();
    this.potionCd = 0;
    this.baseHp = 0; this.spellMul = 1; // üs (Nekromant Kulesi) bonusları
    this.target = null;
    this.regenTimer = 0;
    this.equip = { weapon: null, armor: null, accessory: null };
    this.hand = limbFrame(this.model, 'arm-right');
    const head = limbFrame(this.model, 'head');
    if (head) this.dress = dressHead(head);
    this.bones = dressBody(limbFrame(this.model, 'torso'), [[limbFrame(this.model, 'arm-left'), 1], [limbFrame(this.model, 'arm-right'), -1]]);
    this.summonCd = 0;
    this.auraT = 0;
    this.#stateRun();
    this.recalc();
    this.hp = this.maxHp;
    this.play('idle', 0);
  }

  /** Seviye + ekipmandan statları hesaplar */
  recalc() {
    const c = this.cls, L = this.level - 1;
    const x = this.extra || {};
    let atk = 0, hp = x.hp || 0, def = x.def || 0, crit = 0.05 + (x.crit || 0), cdr = x.cdr || 0, summon = 0;
    for (const it of Object.values(this.equip)) {
      if (!it) continue;
      const g = GEAR[it.id], p = it.plus || 0;
      if (g.slot === 'weapon') atk += (g.atk || 0) + p * UPGRADE.atk;
      else hp += p * UPGRADE.hp;
      hp += g.hp || 0;
      def += (g.def || 0) + (g.slot === 'armor' ? p * UPGRADE.def : 0);
      crit += g.crit || 0; cdr += g.cdr || 0; summon += g.summon || 0;
    }
    this.maxHp = Math.round((c.hp + L * 15 + hp + this.baseHp) * (1 + (x.hpPct || 0)));
    if (this.hp !== undefined) this.hp = Math.min(this.hp, this.maxHp);
    this.atkBonus = atk + (x.atk || 0); this.def = def; this.crit = crit; this.cdr = Math.min(0.5, cdr); this.summonBonus = summon;
    this.dmgMul = (1 + 0.12 * L) * this.spellMul * (1 + (x.spell || 0));
  }
  get dmgRange() {
    const [a, b] = this.cls.dmg;
    return [Math.round(a * this.dmgMul + this.atkBonus), Math.round(b * this.dmgMul + this.atkBonus)];
  }
  rollDmg() {
    const [a, b] = this.dmgRange;
    const crit = Math.random() < this.crit;
    return { n: Math.round((a + Math.random() * (b - a)) * (crit ? 1.8 : 1)), crit };
  }
  get range() { return this.cls.range; }

  /** Asa ve cübbe görünümünü günceller */
  refreshVisuals() {
    if (this.weaponObj) { this.weaponObj.removeFromParent(); this.weaponObj = null; }
    const w = this.equip.weapon && GEAR[this.equip.weapon.id];
    if (w && this.hand) {
      const obj = makeWeaponModel(w, this.equip.weapon.plus || 0);
      attachScaled(this, this.hand, obj, WEAPON_POSE.staff);
      this.weaponObj = obj;
    }
    const a = this.equip.armor && GEAR[this.equip.armor.id];
    setRobe(this, a?.robe || 'novice', this.equip.armor?.plus || 0);
  }

  /** Asa ucunun dünya konumu (büyü buradan çıkar) */
  staffTip(out = new THREE.Vector3()) {
    const tip = this.weaponObj?.userData.tip;
    if (tip) return tip.getWorldPosition(out);
    return out.copy(this.pos).setY(1.4);
  }

  get xpNext() { return 40 + (this.level - 1) * 35; }

  get maxed() { return this.level >= MAX_LEVEL; }

  gainXp(n, game) {
    if (this.maxed) { this.xp = 0; return; }
    this.xp += n;
    while (this.xp >= this.xpNext && !this.maxed) {
      this.xp -= this.xpNext; this.level++;
      this.recalc(); this.hp = this.maxHp;
      game.onLevelUp?.(this.level);
      game.world.emit(tmp.set(this.pos.x, 0.3, this.pos.z), { color: 0xffd24a, count: 50, speed: 3, up: 5, gravity: -4, life: 1.2, size: 0.3, spread: 0.8 });
      for (const [id, sk] of Object.entries(SKILLS)) if (sk.lvl === this.level) game.onSkillUnlock(id);
    }
    if (this.maxed) this.xp = 0;
  }

  takeDamage(n, game) {
    if (this.dead || this.rollTimer > 0) return; // yuvarlanırken hasar alınmaz
    n = Math.max(1, Math.round(n - this.def));
    const left = game.skills ? game.skills.absorb(n) : n;
    if (left <= 0) { game.ui.floatText(this.pos, 'emildi', 'info'); return; }
    n = left;
    this.hp = Math.max(0, this.hp - n);
    game.ui.floatText(this.pos, '-' + n, 'player');
    game.ui.hurt?.();
    game.world.emit(tmp.set(this.pos.x, 1.0, this.pos.z), { color: 0xff5a4a, count: 7, speed: 2.5, up: 2, life: 0.35, size: 0.22, spread: 0.3 });
    this.regenTimer = 5;
    if (this.hp <= 0) this.die(game);
  }

  die(game) {
    this.dead = true;
    this.play('death', 0.1);
    game.skills?.reset();
    game.ui.showDeath?.(3.5);
    setTimeout(() => {
      this.dead = false; this.hp = this.maxHp; this.pos.copy(game.respawnPoint());
      this.play('idle', 0.1, true);
      game.ui.hideDeath?.();
      game.onPlayerRespawn();
    }, 3500);
  }

  /**
   * @param {{x:number,y:number}} mv joystick
   * @param {number} camYaw kamera yönü
   */
  update(dt, mv, camYaw, game) {
    this.mixer.update(dt);
    if (this.dead) return;
    this.atkTimer -= dt; this.atkLock -= dt; this.rollCd -= dt; this.potionCd -= dt; this.summonCd -= dt;
    this.#aura(dt, game);

    // Can yenilenmesi (savaş dışında)
    this.regenTimer -= dt;
    if (this.regenTimer <= 0 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + dt * (3 + this.maxHp * 0.02));

    if (this.hitPending) {
      this.hitPending.t -= dt;
      if (this.hitPending.t <= 0) { game.playerHit(this, this.hitPending.target); this.hitPending = null; }
    }

    // Yuvarlanma
    if (this.rollTimer > 0) {
      this.rollTimer -= dt;
      this.pos.addScaledVector(this.rollDir, PLAYER.rollSpeed * dt * Math.min(1, this.rollTimer * 4 + 0.3));
      if (Math.random() < 0.6) game.world.emit(tmp.set(this.pos.x, 0.15, this.pos.z), { color: 0x8a7a5e, count: 1, speed: 0.8, up: 0.8, gravity: -1, life: 0.6, size: 0.45, spread: 0.3 });
      game.world.resolve(this.pos, this.radius);
      if (this.rollTimer <= 0) this.play('idle', 0.15);
      return;
    }

    // Kamera göreli hareket
    const len = Math.hypot(mv.x, mv.y);
    let moving = false;
    if (len > 0.05) {
      const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
      // ileri = kameranın baktığı yön
      const dx = -mv.y * sin + mv.x * cos;
      const dz = -mv.y * cos - mv.x * sin;
      tmp.set(dx, 0, dz).normalize();
      this.autoMove = null;
      if (this.atkLock <= 0) {
        const speed = PLAYER.speed * (this.mounted ? MOUNT.speed : 1) * Math.min(1, len * 1.2);
        this.pos.addScaledVector(tmp, speed * dt);
        this.faceTowards(Math.atan2(tmp.x, tmp.z), dt);
        moving = true;
      } else {
        // saldırırken hafif yön değiştirme
        this.faceTowards(Math.atan2(tmp.x, tmp.z), dt, 4);
      }
    } else if (this.autoMove && this.atkLock <= 0) {
      // Saldırı tuşuyla hedefe otomatik yürüme (Diablo tarzı)
      const t = this.autoMove;
      if (t.dead || t.team !== 'enemy') this.autoMove = null;
      else {
        const d = dist2D(this.pos, t.pos);
        if (d > this.range + t.radius - 0.4) {
          tmp.set(t.pos.x - this.pos.x, 0, t.pos.z - this.pos.z).normalize();
          this.pos.addScaledVector(tmp, PLAYER.speed * (this.mounted ? MOUNT.speed : 1) * dt);
          this.faceTowards(Math.atan2(tmp.x, tmp.z), dt);
          moving = true;
        } else this.autoMove = null;
      }
    }
    game.world.resolve(this.pos, this.radius);

    this.moving = moving;
    if (this.atkLock <= 0) this.play(this.mounted ? 'ride' : moving ? 'run' : 'idle');
  }

  /**
   * Hazır 'sprint' klibi sekerek, neşeli bir koşu. Ondan ağır başlı bir yürüyüş türetilir:
   * zıplama (gövde yükselip alçalması) büyük ölçüde bastırılır, kollar gövdeye yakın tutulur,
   * gövde hafif öne eğilir, baş sabit kalır ve adımlar biraz yavaşlar.
   */
  #stateRun() {
    const src = this.actions.run?.getClip(), idle = this.actions.idle?.getClip();
    if (!src) return;
    const restQ = (node) => {
      const tr = idle?.tracks.find((t) => t.name === node + '.quaternion');
      return tr ? new THREE.Quaternion().fromArray(tr.values, 0) : new THREE.Quaternion();
    };
    const lean = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.16);
    const q = new THREE.Quaternion(), r = new THREE.Quaternion();
    // düğüm başına: dinlenme pozuna doğru ne kadar çekilsin (1 = tamamen sabit)
    const calm = { 'arm-left': 0.62, 'arm-right': 0.7, head: 0.75, torso: 0.55, 'leg-left': 0.2, 'leg-right': 0.2 };
    const tracks = src.tracks.map((t0) => {
      const t = t0.clone();
      const [node, prop] = t.name.split('.');
      if (prop === 'position') {
        // dikey sekmeyi %80 azalt
        const v = t.values; let mean = 0, n = v.length / 3;
        for (let i = 0; i < n; i++) mean += v[i * 3 + 1];
        mean /= n;
        for (let i = 0; i < n; i++) v[i * 3 + 1] = mean + (v[i * 3 + 1] - mean) * 0.2;
      } else if (prop === 'quaternion' && calm[node] != null) {
        const rest = restQ(node), v = t.values;
        for (let i = 0; i < v.length; i += 4) {
          q.fromArray(v, i).slerp(rest, calm[node]);
          if (node === 'torso') q.premultiply(lean);
          if (node === 'head') q.premultiply(r.copy(lean).invert()); // bakış yine ileride
          q.toArray(v, i);
        }
      }
      return t;
    });
    const clip = new THREE.AnimationClip('stately-run', src.duration, tracks);
    this.actions.run = this.mixer.clipAction(clip);
    this.actions.run.timeScale = 0.8;
  }

  /** Nekromant aurası: asa ucunda büyü kıvılcımları, ayak dibinde süzülen ruh zerreleri */
  #aura(dt, game) {
    this.auraT += dt;
    const w = this.weaponObj;
    if (w) {
      const tip = w.userData.tip;
      tip.material.opacity = 0.65 + Math.sin(this.auraT * 6) * 0.15;
      if (w.userData.spin) w.userData.spin.rotation.y += dt * 2;
      if (w.userData.orbit) w.userData.orbit.rotation.y += dt * 2.6;
    }
    if (this.bones?.halo?.visible) this.bones.halo.rotation.z += dt * 0.8;
    if (this.auraT % 0.09 < dt) {
      const c = this.auraColor ?? 0x7dffb0;
      const st = w?.userData.tier || 0;
      game.world.emit(this.staffTip(tmp), { color: w?.userData.color ?? c, count: 1 + st, speed: 0.3 + st * 0.15, up: 0.8 + st * 0.3, gravity: 0.4, life: 0.7, size: 0.14 + st * 0.03, spread: 0.12 + st * 0.05 });
      if (Math.random() < 0.5) {
        const a = Math.random() * Math.PI * 2;
        game.world.emit(tmp.set(this.pos.x + Math.cos(a) * 0.5, 0.1, this.pos.z + Math.sin(a) * 0.5), { color: c, count: 1, speed: 0.1, up: 0.9, gravity: 0.3, life: 1.1, size: 0.16, spread: 0.1 });
      }
      // koşarken cübbe eteğinden süzülen ruh izi
      if (this.current === this.actions.run) {
        const ry = this.root.rotation.y;
        game.world.emit(tmp.set(this.pos.x - Math.sin(ry) * 0.45, 0.25, this.pos.z - Math.cos(ry) * 0.45), { color: c, count: 2, speed: 0.15, up: 0.35, gravity: 0.1, life: 0.9, size: 0.22, spread: 0.3 });
      }
    }
  }

  /** Ölü Dirilt animasyonu */
  castSummon() {
    this.play('summon', 0.08, true);
    const a = this.actions.summon;
    if (a) a.timeScale = Math.max(1, this.clipLen('summon') / 0.7);
    this.atkLock = 0.55; this.autoMove = null;
  }

  tryAttack(game) {
    if (this.dead || this.rollTimer > 0 || this.atkTimer > 0) return;
    const ranged = this.cls.kind !== 'melee';
    const seek = ranged ? this.range + 6 : 9;
    // Hedef seçimi: mevcut hedef veya en yakın düşman
    let t = this.target;
    if (!t || t.dead || t.team !== 'enemy' || dist2D(t.pos, this.pos) > seek) t = game.nearestEnemy(this.pos, seek);
    this.target = t;
    if (t) {
      const d = dist2D(this.pos, t.pos);
      if (d > this.range + t.radius - 0.2) { this.autoMove = t; return; }
      this.root.rotation.y = angleTo(this.pos, t.pos);
    }
    this.autoMove = null;
    this.combo = (this.combo + 1) % 3;
    const anim = !ranged && this.combo === 2 && this.actions.attack2 ? 'attack2' : 'attack';
    this.play(anim, 0.08, true);
    const a = this.actions[anim];
    const len = this.clipLen(anim);
    a.timeScale = len > 0.8 ? len / 0.6 : 1; // animasyonu ~0.6 sn'ye sıkıştır
    this.atkTimer = this.cls.cd;
    this.atkLock = ranged ? 0.32 : 0.42;
    this.hitPending = { t: ranged ? 0.18 : 0.22, target: t };
  }

  tryRoll(game, mvDir) {
    if (this.dead || this.rollCd > 0 || this.rollTimer > 0) return false;
    const fwd = new THREE.Vector3(Math.sin(this.root.rotation.y), 0, Math.cos(this.root.rotation.y));
    this.rollDir.copy(mvDir && mvDir.lengthSq() > 0.01 ? mvDir : fwd).normalize();
    this.root.rotation.y = Math.atan2(this.rollDir.x, this.rollDir.z);
    this.rollTimer = PLAYER.rollTime; this.rollCd = PLAYER.rollCd;
    this.atkLock = 0; this.hitPending = null; this.autoMove = null;
    this.play('roll', 0.05, true);
    const a = this.actions.roll;
    if (a) a.timeScale = this.clipLen('roll') / PLAYER.rollTime;
    return true;
  }
}

/* ======================= YARATIK ======================= */
export class Monster extends Actor {
  constructor(type, zone) {
    const def = MONSTERS[type];
    super(def.model, def.size, def.anims, def.measure, { tint: def.tint });
    if (def.weapon) {
      const hand = limbFrame(this.model, 'arm-right');
      if (hand) attachScaled(this, hand, this.weaponObj = makeWeaponModel({ model: def.weapon, size: 0.9 }), WEAPON_POSE.sword);
    }
    if (def.ghost) this.model.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.75; o.castShadow = false; } });
    this.type = type; this.def = def; this.zone = zone;
    this.team = 'enemy';
    this.radius = def.size * (def.measure === 'height' ? 0.22 : 0.35);
    this.maxHp = def.hp; this.hp = def.hp;
    this.dmg = def.dmg; this.level = def.level;
    this.state = 'idle';
    this.target = null;
    this.wanderTimer = Math.random() * 3; this.wanderPt = null;
    this.atkTimer = 0; this.hitPending = null; this.lockTimer = 0;
    this.deathTimer = 0;
    this.home = new THREE.Vector3(zone?.x ?? 0, 0, zone?.z ?? 0);
    this.flyBase = def.fly || 0;
    this.model.position.y += this.flyBase;
    this.baseY = this.model.position.y;
    this.bob = Math.random() * 10;
    this.play('idle', 0);
    this.mixer.setTime(Math.random() * 2);
    this.ring = null;
  }
  get name() { return this.title ?? this.def.name; }
  get spd() { return this.def.speed * (this.speedMul || 1); }
  get displayName() { return (this.team === 'ally' ? '★ ' : '') + `${this.name} Sv.${this.level}`; }

  /**
   * Diriltilen iskeletin seviye görünümü (her 5 seviyede bir kademe):
   * 1 (Sv.5) parlayan gözler + kemik omuzluk · 2 (Sv.10) boynuzlu kemik miğfer + kafatası kalkan
   * 3 (Sv.15) yırtık pelerin + parlayan kılıç · 4 (Sv.20) kemik taç, ruh alevi, daha iri gövde
   */
  adornSummon(tier, color = 0x7dffb0) {
    if (tier <= 0) return;
    const M = this.model, bm = new THREE.MeshLambertMaterial({ color: 0xe9e2cf });
    const glowM = new THREE.MeshBasicMaterial({ color });
    const head = limbFrame(M, 'head'), torso = limbFrame(M, 'torso');
    const add = (limb, obj) => { obj.traverse((o) => { if (o.isMesh) o.castShadow = true; }); limb.frame.add(obj); };
    if (head) {
      const b = head.box, W = b.max.x - b.min.x, H = b.max.y - b.min.y, c = b.getCenter(new THREE.Vector3()), t = W * 0.08;
      const g = new THREE.Group();
      // 1: göz çukurlarında ruh ateşi
      for (const sx of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.BoxGeometry(W * 0.17, H * 0.12, t * 0.5), glowM);
        e.position.set(c.x + sx * W * 0.2, b.min.y + H * 0.45, b.max.z + t * 0.05);
        const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
        h.scale.setScalar(W * 0.5); h.position.copy(e.position).z += t;
        g.add(e, h);
      }
      if (tier >= 2) {
        // 2: kemik miğfer bandı + iki kıvrık boynuz
        const hm = new THREE.MeshLambertMaterial({ color: 0x3a3f3a });
        const cap = new THREE.Mesh(new THREE.BoxGeometry(W * 1.08, t * 2.2, (b.max.z - b.min.z) * 1.08), hm);
        cap.position.set(c.x, b.max.y - t * 0.3, c.z); g.add(cap);
        const nose = new THREE.Mesh(new THREE.BoxGeometry(t * 1.2, H * 0.32, t), hm);
        nose.position.set(c.x, b.max.y - H * 0.16, b.max.z + t * 0.3); g.add(nose);
        for (const sx of [-1, 1]) {
          const h1 = bone(W * 0.42, t * 1.1, bm); h1.position.set(c.x + sx * W * 0.5, b.max.y - t, c.z); h1.rotation.z = -sx * 1.05; g.add(h1);
          const h2 = bone(W * 0.3, t * 0.9, bm); h2.position.set(c.x + sx * W * 0.82, b.max.y + W * 0.18, c.z); h2.rotation.z = -sx * 0.2; g.add(h2);
        }
      }
      if (tier >= 4) {
        // 4: miğferin üstünde kemik taç
        for (let i = 0; i < 5; i++) {
          const sp = bone(W * (i === 2 ? 0.5 : 0.34), t * 0.8, bm);
          sp.position.set(c.x + (i - 2) * W * 0.2, b.max.y + t, c.z + (b.max.z - c.z) * 0.6);
          sp.rotation.z = -(i - 2) * 0.22;
          g.add(sp);
        }
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(W * 0.09), glowM);
        gem.position.set(c.x, b.max.y + t * 0.2, b.max.z + t * 0.6); g.add(gem);
      }
      add(head, g);
    }
    // omuzluklar (1) ve kalkan (2)
    for (const [name, side] of [['arm-left', 1], ['arm-right', -1]]) {
      const arm = limbFrame(M, name);
      if (!arm) continue;
      const b = arm.box, AW = b.max.x - b.min.x, c = b.getCenter(new THREE.Vector3()), g = new THREE.Group();
      const sk = skullMesh(AW * 0.75);
      sk.position.set(c.x, b.max.y - AW * 0.15, c.z); sk.rotation.y = side * Math.PI / 2;
      g.add(sk);
      const sp = bone(AW * 0.5, AW * 0.14, bm); sp.position.set(c.x + side * AW * 0.2, b.max.y + AW * 0.3, c.z); sp.rotation.z = -side * 0.4; g.add(sp);
      if (tier >= 2 && name === 'arm-left') {
        const sh = new THREE.Group();
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(AW * 0.95, AW * 0.95, AW * 0.2, 12), new THREE.MeshLambertMaterial({ color: 0x4a3a2a }));
        disc.rotation.z = Math.PI / 2; sh.add(disc);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(AW * 0.93, AW * 0.08, 5, 16), bm);
        rim.rotation.y = Math.PI / 2; sh.add(rim);
        const boss = skullMesh(AW * 0.55); boss.rotation.y = Math.PI / 2; boss.position.set(AW * 0.12, -AW * 0.35, 0); sh.add(boss);
        sh.position.set(b.max.x + AW * 0.25, b.min.y + (b.max.y - b.min.y) * 0.4, c.z);
        g.add(sh);
      }
      add(arm, g);
    }
    if (torso && tier >= 3) {
      // 3: sırtta yırtık pelerin şeritleri
      const b = torso.box, TW = b.max.x - b.min.x, TH = b.max.y - b.min.y, c = b.getCenter(new THREE.Vector3());
      const cm = new THREE.MeshLambertMaterial({ color: tier >= 4 ? 0x2a1640 : 0x1e3326, side: THREE.DoubleSide });
      const g = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const len = TH * (1.5 + ((i * 7) % 3) * 0.18);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(TW * 0.28, len, TW * 0.04), cm);
        strip.position.set(c.x + (i - 1.5) * TW * 0.27, b.max.y - len / 2, b.min.z - TW * 0.08 - i % 2 * TW * 0.02);
        strip.rotation.x = 0.12; strip.rotation.z = (i - 1.5) * 0.06;
        g.add(strip);
      }
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(TW * 1.15, TW * 0.12, TW * 0.12), glowM);
      clasp.position.set(c.x, b.max.y, b.min.z - TW * 0.05); g.add(clasp);
      add(torso, g);
      // parlayan kılıç
      this.weaponObj?.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive?.setHex(color).multiplyScalar(0.45); } });
    }
    if (tier >= 4) {
      // 4: ayaklarda ruh alevi + iri gövde + kemiklerde hafif ışıltı
      const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
      aura.scale.set(this.def.size * 1.1, this.def.size * 0.7, 1); aura.position.y = this.def.size * 0.25;
      this.root.add(aura); this.aura = aura;
      this.model.scale.multiplyScalar(1.1);
      M.traverse((o) => { if (o.isMesh && !o.material.userData.adorned) { o.material = o.material.clone(); o.material.userData.adorned = true; o.material.emissive?.setHex(color).multiplyScalar(0.12); } });
    }
    this.summonTier = tier;
  }
  get hpRatio() { return this.hp / this.maxHp; }

  /** Saldırıya uğradığında: hasar uygula ve saldırgana kilitlen */
  takeDamage(n, attacker, game, crit = false) {
    if (this.dead) return;
    if (this.affix === 'armor') n = Math.max(1, Math.round(n * 0.6));
    if (this.dmgTakenMul) n = Math.max(1, Math.round(n * this.dmgTakenMul));
    this.hp = Math.max(0, this.hp - n);
    game.ui.floatText(this.pos, crit ? n + '!' : String(n), this.team === 'ally' ? 'player' : crit ? 'crit' : 'enemy', this.def.size + (this.flyBase || 0));
    game.world.emit(tmp.set(this.pos.x, this.flyBase + this.def.size * 0.5, this.pos.z), { color: crit ? 0xffd24a : 0xfff4d8, count: crit ? 16 : 8, speed: crit ? 4 : 3, up: 2.5, life: 0.35, size: crit ? 0.32 : 0.24, spread: 0.3 });
    // geri tepme
    if (attacker && !this.def.static && !this.def.boss) {
      tmp.set(this.pos.x - attacker.pos.x, 0, this.pos.z - attacker.pos.z).normalize();
      this.pos.addScaledVector(tmp, 0.25);
    }
    if (this.hp <= 0) { this.die(game, attacker); return; }
    if (this.team === 'enemy') {
      // Saldırgana yönel; dost yaratık vurduysa bazen ona döner
      if (attacker && (!this.target || this.state !== 'chase' || (attacker.team === 'ally' && Math.random() < 0.35))) { this.target = attacker; this.state = 'chase'; }
      game.aggroZone(this.zone, attacker);
    } else if (attacker && !this.target) this.target = attacker;
  }

  die(game, killer) {
    this.dead = true; this.state = 'dead'; this.deathTimer = 2.5;
    game.world.emit(tmp.set(this.pos.x, 0.4 + this.flyBase, this.pos.z), { color: 0x9a9184, count: 18, speed: 2.2, up: 1.2, gravity: -1, life: 0.9, size: 0.5, spread: this.def.size * 0.5 });
    this.hitPending = null;
    if (this.actions.death) this.play('death', 0.1);
    else if (this.def.static) { this.deathTimer = 1.6; }
    else { this.current?.fadeOut(0.2); this.dieSpin = true; }
    game.onMonsterDeath(this, killer);
  }

  becomeAlly(game) {
    this.team = 'ally';
    this.state = 'follow';
    this.target = null;
    this.hp = Math.max(this.hp, this.maxHp * 0.6);
    this.dmg = Math.round(this.def.dmg * 1.25);
    this.hitPending = null;
    // dost olduğunu belli eden yeşil halka
    const g = new THREE.RingGeometry(this.def.size * 0.38, this.def.size * 0.48, 32);
    const m = new THREE.MeshBasicMaterial({ color: 0x5fff8a, transparent: true, opacity: 0.7, depthWrite: false });
    this.ring = new THREE.Mesh(g, m);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.04;
    this.root.add(this.ring);
  }

  update(dt, game) {
    this.mixer.update(dt);
    this.atkTimer -= dt; this.lockTimer -= dt;
    // Diriltilen iskelet: topraktan yükselir, ömrü bitince dağılır
    if (this.rise > 0) {
      this.rise -= dt;
      const k = Math.max(0, this.rise / this.riseTotal);
      this.root.position.y = -this.def.size * 1.05 * k * k;
      if (Math.random() < 0.7) game.world.emit(tmp.set(this.pos.x, 0.1, this.pos.z), { color: Math.random() < 0.5 ? 0x7a6347 : 0x7dffb0, count: 2, speed: 1.6, up: 2.4, gravity: -6, life: 0.6, size: 0.22, spread: 0.6 });
      if (this.rise <= 0) this.root.position.y = 0;
      return;
    }
    if (this.life != null && !this.dead) {
      this.life -= dt;
      if (this.life <= 0) { this.expired = true; this.die(game, null); return; }
    }
    if (this.flyBase) { this.bob += dt * 3; this.model.position.y = this.baseY + Math.sin(this.bob) * 0.15; }

    if (this.dead) {
      this.deathTimer -= dt;
      if (this.dieSpin) this.root.rotation.z = Math.min(Math.PI / 2, this.root.rotation.z + dt * 6);
      if (this.deathTimer < 1) this.root.position.y -= dt * 0.8; // toprağa gömül
      return;
    }

    if (this.hitPending) {
      this.hitPending.t -= dt;
      if (this.hitPending.t <= 0) {
        const t = this.hitPending.target; this.hitPending = null;
        if (t && !t.dead && dist2D(this.pos, t.pos) < this.def.atkRange + t.radius + 0.8) {
          const n = Math.round(this.dmg * (0.85 + Math.random() * 0.3));
          t.takeDamage(n, game.isPlayer(t) ? game : this, game);
          if (this.affix === 'vamp') this.hp = Math.min(this.maxHp, this.hp + n * 0.6);
        }
      }
    }
    if (this.def.static) return; // dikilitaş: hareket etmez, saldırmaz
    if (this.lockTimer > 0) return; // saldırı animasyonu sürerken dur

    if (this.team === 'ally') this.#allyAI(dt, game);
    else this.#enemyAI(dt, game);
  }

  #moveTo(p, speed, dt, game, stopAt = 0.1) {
    const d = dist2D(this.pos, p);
    if (d <= stopAt) return true;
    tmp.set(p.x - this.pos.x, 0, p.z - this.pos.z).normalize();
    this.pos.addScaledVector(tmp, Math.min(d - stopAt, speed * dt));
    this.faceTowards(Math.atan2(tmp.x, tmp.z), dt, 8);
    game.world.resolve(this.pos, this.radius * 0.6);
    return false;
  }

  #attack(t) {
    this.faceTowards(angleTo(this.pos, t.pos), 1, 1);
    this.play('attack', 0.08, true);
    const len = this.clipLen('attack');
    this.lockTimer = Math.min(0.9, len);
    this.atkTimer = this.def.atkCd;
    this.hitPending = { t: Math.min(0.4, len * 0.45), target: t };
  }

  #fight(t, dt, game) {
    const d = dist2D(this.pos, t.pos);
    const reach = this.def.atkRange + t.radius;
    if (d > reach) { this.#moveTo(t.pos, this.spd, dt, game, reach * 0.85); this.play('run'); }
    else if (this.atkTimer <= 0) this.#attack(t);
    else { this.faceTowards(angleTo(this.pos, t.pos), dt, 8); this.play('idle'); }
  }

  #enemyAI(dt, game) {
    const zone = this.zone;
    if (this.state === 'idle') {
      // Bölgede gezin
      this.wanderTimer -= dt;
      if (this.wanderPt) {
        if (this.#moveTo(this.wanderPt, this.spd * 0.35, dt, game, 0.2)) { this.wanderPt = null; this.play('idle'); }
        else this.play('walk');
      } else if (this.wanderTimer <= 0) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * zone.r * 0.7;
        this.wanderPt = new THREE.Vector3(zone.x + Math.cos(a) * r, 0, zone.z + Math.sin(a) * r);
        this.wanderTimer = 3 + Math.random() * 5;
      } else this.play('idle');
      // Bölgeye giren olursa saldır
      const intruder = game.intruderIn(zone);
      if (intruder) { this.target = intruder; this.state = 'chase'; game.aggroZone(zone, intruder); }
      return;
    }
    if (this.state === 'chase') {
      const t = this.target;
      const leash = zone.r * 1.9 + 4;
      if (!t || t.dead || t.team === 'enemy' || dist2D(this.home, t.pos) > leash || dist2D(this.home, this.pos) > leash + 2) {
        // Yeni hedef bölgede mi?
        const other = game.intruderIn(zone, leash * 0.7);
        if (other) { this.target = other; return; }
        this.state = 'return'; this.target = null; return;
      }
      this.#fight(t, dt, game);
      return;
    }
    if (this.state === 'return') {
      if (this.#moveTo(this.home, this.spd * 1.2, dt, game, zone.r * 0.5)) { this.state = 'idle'; this.hp = this.maxHp; }
      else { this.play('run'); this.hp = Math.min(this.maxHp, this.hp + this.maxHp * dt * 0.3); }
    }
  }

  /** Dost komutları: 'attack' = belirtilen düşmana saldır, 'recall' = her şeyi bırakıp yanıma gel */
  command(type, target) {
    if (type === 'recall') { this.target = null; this.recallTimer = 4; this.forced = null; }
    else if (type === 'attack' && target) { this.target = target; this.forced = target; this.recallTimer = 0; }
  }

  #allyAI(dt, game) {
    const p = game.player;
    this.recallTimer = Math.max(0, (this.recallTimer || 0) - dt);
    // Savaşta değilse yavaşça iyileş
    if (!this.target) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.03 * dt);
    if (this.forced && (this.forced.dead || this.forced.team !== 'enemy')) this.forced = null;
    if (this.forced) this.target = this.forced; // saldır komutu: hedefi bırakma
    const leash = this.forced ? 35 : 18;
    if (this.target && (this.target.dead || this.target.team !== 'enemy' || dist2D(p.pos, this.target.pos) > leash)) this.target = null;
    if (this.recallTimer > 0) this.target = null; // geri gel komutu: düşmanları yok say
    else if (!this.target) {
      // Oyuncunun hedefine ya da oyuncuya saldıran düşmana yardım et
      const pt = p.target;
      if (pt && !pt.dead && pt.team === 'enemy' && pt.state === 'chase' && dist2D(p.pos, pt.pos) < 14) this.target = pt;
      else this.target = game.enemyAttacking(p.pos, 12);
    }
    const dp = dist2D(this.pos, p.pos);
    if (this.target && (dp < 22 || this.forced)) { this.#fight(this.target, dt, game); return; }
    // Takip: oyuncunun arkasında yarım daire
    const fl = game.followers();
    const idx = fl.indexOf(this);
    // Arkada yarım daire; kalabalıksa ikinci sıra
    const row = idx < 4 ? 0 : 1, inRow = row ? fl.length - 4 : Math.min(4, fl.length), k = row ? idx - 4 : idx;
    const ang = p.root.rotation.y + Math.PI + (k - (inRow - 1) / 2) * (row ? 0.55 : 0.75);
    const rad = row ? 4 : 2.4;
    const slot = tmp.set(p.pos.x + Math.sin(ang) * rad, 0, p.pos.z + Math.cos(ang) * rad).clone();
    if (dp > 30) { this.pos.copy(slot); return; } // çok geride kaldıysa ışınlan
    const d = dist2D(this.pos, slot);
    if (d > 0.6) {
      const speed = d > 6 ? Math.max(this.def.speed, PLAYER.speed) * 1.25 : PLAYER.speed;
      this.#moveTo(slot, speed, dt, game, 0.3);
      this.play(d > 3 ? 'run' : 'walk');
    } else { this.play('idle'); this.faceTowards(p.root.rotation.y, dt, 3); }
  }
}

/* ======================= YERDEKİ EŞYA ======================= */
export class Pickup {
  constructor(id, qty, model, beamColor = null) {
    this.id = id; this.qty = qty;
    this.root = model;
    this.t = Math.random() * 6;
    this.age = 0;
    this.taken = false;
    // Parlak işaret
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(0.35, 20),
      new THREE.MeshBasicMaterial({ color: beamColor ?? (id === 'stone' ? 0x6fd8ff : 0xffe28a), transparent: true, opacity: 0.45, depthWrite: false }),
    );
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03;
    this.root.add(glow);
    // Ekipman: nadirlik renginde ışık sütunu
    if (beamColor != null) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.22, 4.5, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: beamColor, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      beam.position.y = 2.25; beam.renderOrder = 5;
      this.root.add(beam); this.beam = beam;
    }
    this.inner = this.root.children[0];
  }
  get pos() { return this.root.position; }
  update(dt) {
    this.t += dt; this.age += dt;
    this.inner.rotation.y += dt * 2;
    this.inner.position.y = 0.25 + Math.sin(this.t * 3) * 0.08;
    if (this.beam) this.beam.material.opacity = 0.25 + Math.sin(this.t * 4) * 0.1;
  }
}
