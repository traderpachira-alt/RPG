// Oyun verileri: yaratık türleri, spawn bölgeleri, eşyalar.
// Model dosyaları Kenney (CC0) paketlerinden gelir, bkz. CREDITS.md

export const WORLD_SIZE = 220; // kare harita kenarı (metre)

export const ITEMS = {
  coin:   { name: 'Altın',       model: 'k/mini-dungeon/coin.glb',          stack: 9999, desc: 'Para birimi.', currency: true },
  potion: { name: 'Can İksiri',  model: 'k/platformer/heart.glb',           stack: 20,   desc: '40 can yeniler. (Q)', usable: true },
  stone:  { name: 'Ruh Taşı',    model: 'k/tower-defense/detail-crystal.glb', stack: 20, desc: 'Canı %30 altına düşmüş bir yaratığı yakalamak için gerekir. Can ne kadar düşükse şans o kadar yüksek. (E)' },
  bone:   { name: 'Kemik',       model: 'k/food/fish-bones.glb',            stack: 99,   desc: 'Ekipman güçlendirmede kullanılır.' },
  ore:    { name: 'Maden',       model: 'k/survival/resource-stone.glb',    stack: 99,   desc: 'Ekipman güçlendirmede kullanılır.' },
};

// Kenney mini karakter animasyonları (insansılar)
const HUMANOID = { idle: 'idle', walk: 'walk', run: 'sprint', attack: 'attack-melee-right', death: 'die' };
// Kenney Cube Pets animasyonları (ölüm animasyonu yok: devrilir)
const PET = { idle: 'idle', walk: 'walk', run: 'run', attack: 'eat', death: null };

// size: hedef boy (metre), anims: model içindeki klip isimleri
export const MONSTERS = {
  bee: {
    name: 'Arı', model: 'k/cube-pets/animal-bee.glb', size: 1.1, level: 1, fly: 0.9,
    hp: 40, dmg: 4, speed: 3.6, atkRange: 1.3, atkCd: 1.2, xp: 10, anims: PET,
    gear: 0.06, drops: [['coin', 1, 3, 0.9], ['bone', 1, 1, 0.4], ['stone', 1, 1, 0.12], ['potion', 1, 1, 0.12]],
  },
  crab: {
    name: 'Yengeç', model: 'k/cube-pets/animal-crab.glb', size: 1.3, level: 2,
    hp: 60, dmg: 6, speed: 3.0, atkRange: 1.5, atkCd: 1.4, xp: 16, anims: PET,
    gear: 0.08, drops: [['coin', 2, 5, 0.9], ['bone', 1, 1, 0.4], ['potion', 1, 1, 0.2], ['stone', 1, 1, 0.15]],
  },
  hog: {
    name: 'Yaban Domuzu', model: 'k/cube-pets/animal-hog.glb', size: 1.5, level: 3,
    hp: 85, dmg: 8, speed: 4.0, atkRange: 1.6, atkCd: 1.3, xp: 24, anims: PET,
    gear: 0.1, drops: [['coin', 3, 7, 0.9], ['bone', 1, 1, 0.45], ['ore', 1, 1, 0.3], ['stone', 1, 1, 0.18]],
  },
  skeleton: {
    name: 'İskelet', model: 'k/graveyard/character-skeleton.glb', size: 1.8, level: 4, measure: 'height',
    hp: 95, dmg: 10, speed: 3.4, atkRange: 1.6, atkCd: 1.2, xp: 32, anims: HUMANOID,
    gear: 0.12, drops: [['coin', 4, 9, 0.9], ['bone', 1, 3, 0.7], ['potion', 1, 1, 0.25], ['stone', 1, 1, 0.2]],
  },
  zombie: {
    name: 'Zombi', model: 'k/graveyard/character-zombie.glb', size: 1.8, level: 5, measure: 'height',
    hp: 140, dmg: 11, speed: 2.6, atkRange: 1.6, atkCd: 1.5, xp: 42, anims: HUMANOID,
    gear: 0.14, drops: [['coin', 5, 11, 0.95], ['bone', 1, 2, 0.5], ['ore', 1, 2, 0.4], ['stone', 1, 2, 0.25]],
  },
  orc: {
    name: 'Ork', model: 'k/mini-dungeon/character-orc.glb', size: 2.0, level: 6, measure: 'height',
    hp: 175, dmg: 14, speed: 3.8, atkRange: 1.8, atkCd: 1.3, xp: 58, anims: HUMANOID,
    gear: 0.18, drops: [['coin', 8, 16, 1], ['bone', 1, 2, 0.5], ['ore', 1, 2, 0.55], ['potion', 1, 1, 0.3], ['stone', 1, 2, 0.28]],
  },
  ghost: {
    name: 'Hayalet', model: 'k/graveyard/character-ghost.glb', size: 1.9, level: 7, measure: 'height', fly: 0.35, ghost: true,
    hp: 150, dmg: 17, speed: 4.4, atkRange: 1.8, atkCd: 1.1, xp: 70, anims: HUMANOID,
    gear: 0.2, drops: [['coin', 10, 20, 1], ['ore', 1, 2, 0.5], ['potion', 1, 2, 0.4], ['stone', 1, 2, 0.35]],
  },
  vampire: {
    name: 'Vampir', model: 'k/graveyard/character-vampire.glb', size: 2.3, level: 9, measure: 'height',
    hp: 280, dmg: 20, speed: 4.6, atkRange: 2.0, atkCd: 1.2, xp: 120, anims: HUMANOID,
    gear: 0.3, drops: [['coin', 18, 35, 1], ['bone', 2, 3, 0.6], ['ore', 2, 3, 0.6], ['potion', 1, 2, 0.5], ['stone', 1, 2, 0.4]],
  },
};

// Metin2 tarzı spawn bölgeleri: yaratıklar bölgede bekler, oyuncu girince saldırır.
// x,z merkez; r yarıçap; count yaratık sayısı; respawn saniye; biome: bölgenin süsü
export const ZONES = [
  { type: 'bee',      x: 22,  z: -14, r: 9,  count: 4, respawn: 12, biome: 'meadow' },
  { type: 'crab',     x: -20, z: 22,  r: 9,  count: 4, respawn: 12, biome: 'pond' },
  { type: 'hog',      x: -36, z: -26, r: 10, count: 4, respawn: 15, biome: 'forest' },
  { type: 'skeleton', x: 46,  z: 30,  r: 11, count: 4, respawn: 18, biome: 'graveyard' },
  { type: 'zombie',   x: 64,  z: 62,  r: 11, count: 4, respawn: 20, biome: 'graveyard' },
  { type: 'orc',      x: 66,  z: -50, r: 12, count: 4, respawn: 25, biome: 'orc' },
  { type: 'ghost',    x: -60, z: 46,  r: 11, count: 3, respawn: 28, biome: 'haunted' },
  { type: 'vampire',  x: -70, z: -68, r: 13, count: 3, respawn: 40, biome: 'crypt' },
];

export const PLAYER = {
  atkArc: Math.PI * 0.7,
  speed: 5.2, rollSpeed: 12, rollTime: 0.42, rollCd: 2.5, potionHeal: 40, potionCd: 3,
  captureRange: 5, captureCd: 1.5, maxAllies: 3,
};

// Yakalama: can %30 altına düşünce aktif. Şans = 25% (eşikte) → 90% (neredeyse ölü)
export const CAPTURE = { threshold: 0.3, minChance: 0.25, maxChance: 0.9 };

// Doğa (Kenney Nature Kit). collide: çarpışma yarıçapı. Çarpışmasızlar instanced çizilir.
const N = 'k/nature/';
export const NATURE = [
  // size: ölçek çarpanı (Kenney birimi), canopy: kamera engel yarıçapı
  { model: N + 'tree_oak.glb', size: 4.4, count: 34, collide: 0.6, canopy: 2.2 },
  { model: N + 'tree_default.glb', size: 3.8, count: 34, collide: 0.6, canopy: 2 },
  { model: N + 'tree_detailed.glb', size: 4.4, count: 26, collide: 0.6, canopy: 2.4 },
  { model: N + 'tree_fat.glb', size: 4.6, count: 20, collide: 0.7, canopy: 2.4 },
  { model: N + 'tree_pineRoundA.glb', size: 5, count: 26, collide: 0.6, canopy: 2 },
  { model: N + 'tree_pineRoundC.glb', size: 5.2, count: 22, collide: 0.6, canopy: 1.8 },
  { model: N + 'tree_pineTallA.glb', size: 5.2, count: 20, collide: 0.5, canopy: 1.3 },
  { model: N + 'rock_largeA.glb', size: 2.6, count: 22, collide: 1.1, canopy: 1.4 },
  { model: N + 'rock_largeB.glb', size: 2.4, count: 18, collide: 1.0, canopy: 1.3 },
  { model: N + 'stone_tallA.glb', size: 2.4, count: 12, collide: 0.9, canopy: 1.2 },
  { model: N + 'log.glb', size: 3, count: 12, collide: 0.6 },
  { model: N + 'stump_round.glb', size: 2.6, count: 14, collide: 0.4 },
  { model: N + 'plant_bush.glb', size: 3, count: 70 },
  { model: N + 'plant_bushLarge.glb', size: 4, count: 40 },
  { model: N + 'plant_bushDetailed.glb', size: 2.6, count: 40 },
  { model: N + 'grass.glb', size: 1.7, count: 700 },
  { model: N + 'grass_large.glb', size: 2, count: 450 },
  { model: N + 'grass_leafs.glb', size: 2.4, count: 250 },
  { model: N + 'flower_redA.glb', size: 2, count: 140 },
  { model: N + 'flower_yellowA.glb', size: 2.2, count: 140 },
  { model: N + 'flower_purpleA.glb', size: 2, count: 120 },
  { model: N + 'mushroom_redGroup.glb', size: 2, count: 50 },
  { model: N + 'mushroom_tanGroup.glb', size: 2, count: 40 },
];

/* ======================= SINIFLAR ======================= */
// kind: melee (yakın, yay şeklinde alan), arrow (tek hedef ok), orb (alan hasarlı büyü)
export const CLASSES = {
  warrior: {
    name: 'Savaşçı', icon: '⚔', kind: 'melee', hp: 150, dmg: [14, 20], range: 2.4, cd: 0.55,
    desc: 'Yakın dövüş ustası. Yüksek can, önündeki tüm düşmanlara vurur.',
    model: 'k/mini-arena/character-soldier.glb', weapon: 'sword_iron', armor: 'armor_leather',
  },
  archer: {
    name: 'Okçu', icon: '➶', kind: 'arrow', hp: 110, dmg: [12, 17], range: 13, cd: 0.6, projSpeed: 30,
    desc: 'Uzaktan hızlı oklar atar. Düşmanlar yanına gelmeden onları zayıflatır.',
    model: 'k/mini-forest/character-archer.glb', weapon: 'bow_wood', armor: 'armor_leather',
  },
  mage: {
    name: 'Büyücü', icon: '✦', kind: 'orb', hp: 95, dmg: [16, 23], range: 12, cd: 0.9, projSpeed: 17, aoe: 2.4,
    desc: 'Patlayan büyü küreleri fırlatır, gruplara alan hasarı verir. Canı düşüktür.',
    model: 'k/graveyard/character-keeper.glb', recolor: 'mage', weapon: 'staff_apprentice', armor: 'armor_leather',
  },
};

/* ======================= EKİPMAN ======================= */
// slot: weapon | armor | accessory · cls: yalnızca o sınıf kullanabilir · lvl: gereken seviye
// atk: eklenen hasar · hp: eklenen can · def: gelen hasardan düşülen · crit: kritik şansı · cap: yakalama şansı bonusu
export const GEAR = {
  sword_iron:       { name: 'Demir Kılıç',    slot: 'weapon', cls: 'warrior', lvl: 1, atk: 0,  model: 'k/mini-dungeon/weapon-sword.glb', price: 10 },
  sword_big:        { name: 'Savaş Kılıcı',   slot: 'weapon', cls: 'warrior', lvl: 3, atk: 7,  model: 'k/mini-arena/weapon-sword.glb', big: true, price: 40 },
  sword_gold:       { name: 'Altın Kılıç',    slot: 'weapon', cls: 'warrior', lvl: 6, atk: 15, model: 'k/mini-arena/weapon-sword.glb', big: true, tint: 0xffc93c, price: 120 },
  bow_wood:         { name: 'Tahta Yay',      slot: 'weapon', cls: 'archer',  lvl: 1, atk: 0,  model: 'k/mini-forest/weapon-bow.glb', price: 10 },
  bow_gold:         { name: 'Altın Yay',      slot: 'weapon', cls: 'archer',  lvl: 5, atk: 12, model: 'k/mini-forest/weapon-bow.glb', tint: 0xffc93c, price: 100 },
  staff_apprentice: { name: 'Çırak Asası',    slot: 'weapon', cls: 'mage',    lvl: 1, atk: 0,  model: 'k/tower-defense/detail-crystal.glb', staff: 0x7fd6ff, price: 10 },
  staff_crystal:    { name: 'Kristal Asa',    slot: 'weapon', cls: 'mage',    lvl: 5, atk: 13, model: 'k/tower-defense/detail-crystal.glb', staff: 0xff7ad9, price: 100 },
  armor_leather:    { name: 'Tahta Kalkan',   slot: 'armor', lvl: 1, hp: 15, def: 1, model: 'k/mini-dungeon/shield-round.glb', price: 10 },
  armor_metal:      { name: 'Demir Kalkan',   slot: 'armor', lvl: 3, hp: 40, def: 3, model: 'k/mini-dungeon/shield-rectangle.glb', price: 50 },
  armor_gold:       { name: 'Altın Kalkan',   slot: 'armor', lvl: 6, hp: 75, def: 5, model: 'k/mini-dungeon/shield-rectangle.glb', tint: 0xffc93c, price: 140 },
  ring_silver:      { name: 'Şans Yıldızı',   slot: 'accessory', lvl: 2, hp: 10, crit: 0.08, model: 'k/platformer/star.glb', tint: 0xdfe8f0, price: 35 },
  necklace_soul:    { name: 'Ruh Mücevheri',  slot: 'accessory', lvl: 3, hp: 15, cap: 0.12, model: 'k/platformer/jewel.glb', tint: 0xd59bff, price: 60 },
};
export const SLOT_NAMES = { weapon: 'Silah', armor: 'Kalkan', accessory: 'Takı' };

// Güçlendirme (Metin2 tarzı +0 → +9). Başarısızlıkta malzeme gider, eşya korunur.
export const UPGRADE = {
  max: 9,
  chance: [1, 0.95, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3], // +n → +n+1
  cost: (plus) => ({ coin: 15 * (plus + 1) * (plus + 1), bone: plus + 1, ore: Math.ceil((plus + 1) / 2) }),
  // + başına bonus
  atk: 3, hp: 8, def: 0.5,
};
