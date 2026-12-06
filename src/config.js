// Oyun verileri: yaratık türleri, spawn bölgeleri, eşyalar.
// Model dosyaları Kenney (CC0) paketlerinden gelir, bkz. CREDITS.md


export const ITEMS = {
  coin:   { name: 'Altın',       model: 'k/mini-dungeon/coin.glb',          stack: 9999, desc: 'Para birimi.', currency: true },
  potion: { name: 'Can İksiri',  model: 'k/platformer/heart.glb',           stack: 20,   desc: '40 can yeniler. (Q)', usable: true },
  stone:  { name: 'Ruh Taşı',    model: 'k/tower-defense/detail-crystal.glb', stack: 20, desc: 'Nadir ruh kristali. Base binalarını geliştirmek için gerekir.' },
  bone:   { name: 'Kemik',       model: 'k/food/fish-bones.glb',            stack: 99,   desc: 'Güçlendirme ve base inşasında kullanılır.' },
  horsebone: { name: 'Küheylan Kemiği', model: 'k/food/fish-bones.glb', tint: 0xbfe8d0, stack: 20, desc: 'Ölü bir savaş atının kemiği. Lanetli Mezarlık yaratıklarından düşer.' },
  mane:   { name: 'Gölge Yelesi', model: 'k/tower-defense/detail-crystal.glb', tint: 0x4dff9a, stack: 5, desc: 'Ruh alevinden bir yele. Elit, patron ya da Lanetli Dikilitaştan düşer.' },
  ore:    { name: 'Maden',       model: 'k/survival/resource-stone.glb',    stack: 99,   desc: 'Güçlendirme ve base inşasında kullanılır.' },
  book:    { name: 'Ruh Kitabı', model: 'k/platformer/star.glb', tint: 0x7fd6ff, stack: 20, desc: 'Sv.10 olan bir yeteneği ustalaştırır (Karakter paneli › Yetenekler).' },
  bio_bee:   { name: 'Arı İğnesi',    model: 'k/platformer/jewel.glb', tint: 0xffd23a, stack: 50, desc: 'Biyolog araştırması için.' },
  bio_bone:  { name: 'Çürük Kemik',   model: 'k/food/fish-bones.glb',  tint: 0x9aa870, stack: 50, desc: 'Biyolog araştırması için.' },
  bio_ghost: { name: 'Hayalet Özü',   model: 'k/platformer/jewel.glb', tint: 0xbfe8ff, stack: 50, desc: 'Biyolog araştırması için.' },
  bio_orc:   { name: 'Ork Dişi',      model: 'k/food/fish-bones.glb',  tint: 0x8ac060, stack: 50, desc: 'Biyolog araştırması için.' },
  bio_tiger: { name: 'Kaplan Pençesi', model: 'k/platformer/star.glb', tint: 0xff9a3a, stack: 50, desc: 'Biyolog araştırması için.' },
  bio_blood: { name: 'Vampir Dişi',   model: 'k/platformer/jewel.glb', tint: 0xff2a4a, stack: 50, desc: 'Biyolog araştırması için.' },
  enchant: { name: 'Efsun Parşömeni', model: 'k/platformer/star.glb', tint: 0x6fe6ff, stack: 50, desc: 'Demircide bir eşyaya efsun ekler ya da efsunlarını yeniden belirler.' },
  bless:   { name: 'Kutsama Parşömeni', model: 'k/platformer/star.glb', tint: 0xffe7a0, stack: 50, desc: '+7 ve üstü güçlendirmede başarısızlık olursa eşyanın seviyesi düşmez.' },
  gem_ruby:     { name: 'Kan Yakutu',     model: 'k/platformer/jewel.glb', tint: 0xff3a4a, stack: 20, desc: 'Silah ya da cübbe yuvasına: +%6 büyü hasarı.' },
  gem_emerald:  { name: 'Ruh Zümrüdü',    model: 'k/platformer/jewel.glb', tint: 0x3aff8a, stack: 20, desc: 'Silah ya da cübbe yuvasına: +%8 iskelet gücü.' },
  gem_sapphire: { name: 'Zaman Safiri',   model: 'k/platformer/jewel.glb', tint: 0x3a8aff, stack: 20, desc: 'Silah ya da cübbe yuvasına: -%5 bekleme.' },
  gem_onyx:     { name: 'Mezar Oniksi',   model: 'k/platformer/jewel.glb', tint: 0x4a4a5a, stack: 20, desc: 'Silah ya da cübbe yuvasına: +60 can.' },
  essence: { name: 'Lanetli Öz', model: 'k/platformer/jewel.glb', tint: 0xb04aff, stack: 50, desc: 'Dikilitaşlardan ve patronlardan düşer. +7 ve üstü güçlendirmede gerekir.' },
};

// Kenney mini karakter animasyonları (insansılar)
const HUMANOID = { idle: 'idle', walk: 'walk', run: 'sprint', attack: 'attack-melee-right', death: 'die' };
// Kenney Cube Pets animasyonları (ölüm animasyonu yok: devrilir)
const PET = { idle: 'idle', walk: 'walk', run: 'run', attack: 'eat', death: null };

// size: hedef boy (metre), anims: model içindeki klip isimleri
export const MONSTERS = {
  // Nekromantın dirilttiği iskelet (statları SUMMON ile seviyeye göre ayarlanır)
  minion: {
    name: 'İskelet', model: 'k/graveyard/character-skeleton.glb', size: 1.6, level: 1, measure: 'height', summon: true,
    weapon: 'k/mini-dungeon/weapon-sword.glb', tint: 0xcfffe0,
    hp: 55, dmg: 7, speed: 4.4, atkRange: 1.6, atkCd: 1.05, xp: 0, anims: HUMANOID, gear: 0, drops: [],
  },
  // Kemik Devi yeteneği: dev iskelet
  giant: {
    name: 'Kemik Devi', model: 'k/graveyard/character-skeleton.glb', size: 3.0, level: 1, measure: 'height', summon: true, giant: true,
    weapon: 'k/mini-dungeon/weapon-sword.glb', tint: 0xffe6b8,
    hp: 220, dmg: 18, speed: 4.6, atkRange: 2.4, atkCd: 1.4, xp: 0, anims: HUMANOID, gear: 0, drops: [],
  },
  // Lanetli Dikilitaş: hareket etmez, vuruldukça etrafına yaratık dalgası çağırır (seviye/can adaya göre ayarlanır)
  dikilitas: {
    name: 'Lanetli Dikilitaş', model: 'k/graveyard/pillar-obelisk.glb', size: 3.6, level: 1, measure: 'height', static: true, tint: 0x5a4a78,
    hp: 600, dmg: 0, speed: 0, atkRange: 0, atkCd: 99, xp: 0, anims: {}, gear: 0, drops: [],
  },
  // Karanlık Kule'nin efendisi
  lich: {
    name: 'Ölümsüz Lich', model: 'k/graveyard/character-skeleton.glb', size: 4.2, level: 20, measure: 'height', boss: true, tint: 0xb79aff,
    weapon: 'k/mini-dungeon/weapon-sword.glb',
    hp: 16000, dmg: 52, speed: 3.6, atkRange: 3.0, atkCd: 1.3, xp: 6000, anims: HUMANOID,
    gear: 1, drops: [['coin', 800, 1400, 1], ['stone', 6, 9, 1], ['essence', 5, 8, 1]],
  },
  // Bölge patronları
  queen: {
    name: 'Kovan Kraliçesi', model: 'k/cube-pets/animal-bee.glb', size: 2.8, level: 6, fly: 1.2, boss: true, tint: 0xffc23a,
    hp: 1500, dmg: 15, speed: 3.6, atkRange: 2.4, atkCd: 1.3, xp: 420, anims: PET,
    gear: 1, drops: [['coin', 60, 120, 1], ['stone', 2, 3, 1], ['essence', 1, 2, 1], ['potion', 2, 3, 1]],
  },
  bonelord: {
    name: 'Kemik Lordu', model: 'k/graveyard/character-skeleton.glb', size: 3.6, level: 10, measure: 'height', boss: true, tint: 0xd9c27a,
    weapon: 'k/mini-dungeon/weapon-sword.glb',
    hp: 3600, dmg: 27, speed: 3.4, atkRange: 2.6, atkCd: 1.4, xp: 1200, anims: HUMANOID,
    gear: 1, drops: [['coin', 140, 260, 1], ['stone', 3, 4, 1], ['essence', 2, 3, 1], ['bone', 6, 10, 1]],
  },
  bloodlord: {
    name: 'Kan Lordu', model: 'k/graveyard/character-vampire.glb', size: 3.8, level: 13, measure: 'height', boss: true, tint: 0xff8a8a,
    hp: 6000, dmg: 38, speed: 4.2, atkRange: 2.8, atkCd: 1.3, xp: 2400, anims: HUMANOID,
    gear: 1, drops: [['coin', 260, 480, 1], ['stone', 4, 6, 1], ['essence', 3, 4, 1], ['ore', 6, 10, 1]],
  },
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
    name: 'İskelet', model: 'k/graveyard/character-skeleton.glb', size: 1.8, level: 4, measure: 'height', weapon: 'k/mini-dungeon/weapon-sword.glb',
    hp: 95, dmg: 10, speed: 3.4, atkRange: 1.6, atkCd: 1.2, xp: 32, anims: HUMANOID,
    gear: 0.12, drops: [['coin', 4, 9, 0.9], ['bone', 1, 3, 0.7], ['potion', 1, 1, 0.25], ['stone', 1, 1, 0.2]],
  },
  zombie: {
    name: 'Zombi', model: 'k/graveyard/character-zombie.glb', size: 1.8, level: 5, measure: 'height',
    hp: 140, dmg: 11, speed: 2.6, atkRange: 1.6, atkCd: 1.5, xp: 42, anims: HUMANOID,
    gear: 0.14, drops: [['coin', 5, 11, 0.95], ['bone', 1, 2, 0.5], ['ore', 1, 2, 0.4], ['stone', 1, 2, 0.25]],
  },
  orc: {
    name: 'Ork', model: 'k/mini-dungeon/character-orc.glb', size: 2.0, level: 6, measure: 'height', weapon: 'k/mini-arena/weapon-spear.glb',
    hp: 175, dmg: 14, speed: 3.8, atkRange: 1.8, atkCd: 1.3, xp: 58, anims: HUMANOID,
    gear: 0.18, drops: [['coin', 8, 16, 1], ['bone', 1, 2, 0.5], ['ore', 1, 2, 0.55], ['potion', 1, 1, 0.3], ['stone', 1, 2, 0.28]],
  },
  tiger: {
    name: 'Kaplan', model: 'k/cube-pets/animal-tiger.glb', size: 1.8, level: 8,
    hp: 240, dmg: 19, speed: 5.2, atkRange: 1.8, atkCd: 1.1, xp: 95, anims: PET,
    gear: 0.25, drops: [['coin', 12, 24, 1], ['bone', 1, 3, 0.6], ['ore', 1, 2, 0.5], ['potion', 1, 1, 0.35], ['stone', 1, 2, 0.35]],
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


export const PLAYER = {
  atkArc: Math.PI * 0.7,
  speed: 5.2, rollSpeed: 12, rollTime: 0.42, rollCd: 2.5, potionHeal: 40, potionCd: 3,
};

// Doğa (Kenney Nature Kit). collide: çarpışma yarıçapı. Çarpışmasızlar instanced çizilir.
const N = 'k/nature/';
const NATURE_GREEN = [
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

const NATURE_GRAVE = [
  { model: N + 'tree_tall_dark.glb', size: 3.8, count: 34, collide: 0.6, canopy: 1.8 },
  { model: N + 'tree_default_dark.glb', size: 3.6, count: 30, collide: 0.6, canopy: 2 },
  { model: N + 'tree_oak_dark.glb', size: 4.2, count: 26, collide: 0.6, canopy: 2.2 },
  { model: N + 'tree_thin_dark.glb', size: 4.4, count: 26, collide: 0.4, canopy: 1.2 },
  { model: 'k/graveyard/pine-crooked.glb', size: 3, count: 22, collide: 0.6, canopy: 1.6 },
  { model: 'k/graveyard/pine-fall-crooked.glb', size: 3, count: 16, collide: 0.6, canopy: 1.6 },
  { model: N + 'rock_largeA.glb', size: 2.6, count: 20, collide: 1.1, canopy: 1.4 },
  { model: N + 'rock_tallB.glb', size: 2.6, count: 16, collide: 0.9, canopy: 1.2 },
  { model: N + 'stone_tallA.glb', size: 2.4, count: 14, collide: 0.9, canopy: 1.2 },
  { model: 'k/graveyard/gravestone-broken.glb', size: 2.15, count: 40, collide: 0.35 },
  { model: 'k/graveyard/gravestone-round.glb', size: 2.15, count: 30, collide: 0.3 },
  { model: N + 'stump_round.glb', size: 2.6, count: 16, collide: 0.4 },
  { model: N + 'grass.glb', tint: 0x9a9ab8, size: 1.7, count: 380 },
  { model: N + 'grass_large.glb', tint: 0x9a9ab8, size: 2, count: 240 },
  { model: N + 'mushroom_tanGroup.glb', size: 2, count: 70 },
  { model: N + 'mushroom_redGroup.glb', size: 2, count: 30 },
  { model: 'k/graveyard/pumpkin-carved.glb', size: 2.15, count: 26 },
  { model: 'k/graveyard/candle-multiple.glb', size: 2.15, count: 24 },
];

const NATURE_AUTUMN = [
  { model: N + 'tree_oak_fall.glb', size: 4.4, count: 34, collide: 0.6, canopy: 2.2 },
  { model: N + 'tree_default_fall.glb', size: 3.8, count: 30, collide: 0.6, canopy: 2 },
  { model: N + 'tree_detailed_fall.glb', size: 4.4, count: 26, collide: 0.6, canopy: 2.4 },
  { model: N + 'tree_fat_fall.glb', size: 4.6, count: 20, collide: 0.7, canopy: 2.4 },
  { model: N + 'tree_simple_fall.glb', size: 4.4, count: 20, collide: 0.5, canopy: 1.4 },
  { model: N + 'tree_oak_fall.glb', size: 3.4, count: 18, collide: 0.5, canopy: 1.8 },
  { model: N + 'rock_largeA.glb', size: 2.6, count: 18, collide: 1.1, canopy: 1.4 },
  { model: N + 'rock_largeD.glb', size: 2.6, count: 14, collide: 1.1, canopy: 1.4 },
  { model: N + 'rock_tallD.glb', size: 2.8, count: 12, collide: 0.7, canopy: 1.2 },
  { model: N + 'log.glb', size: 3, count: 14, collide: 0.6 },
  { model: N + 'log_stack.glb', size: 3, count: 8, collide: 0.8 },
  { model: N + 'stump_round.glb', size: 2.6, count: 16, collide: 0.4 },
  { model: N + 'plant_bush.glb', tint: 0xe0a050, size: 3, count: 50 },
  { model: N + 'plant_bushDetailed.glb', tint: 0xe0a050, size: 2.6, count: 40 },
  { model: N + 'grass.glb', tint: 0xe8c070, size: 1.7, count: 500 },
  { model: N + 'grass_large.glb', tint: 0xe8c070, size: 2, count: 300 },
  { model: N + 'grass_leafs.glb', tint: 0xe8c070, size: 2.4, count: 260 },
  { model: N + 'flower_yellowA.glb', size: 2.2, count: 100 },
  { model: N + 'mushroom_redGroup.glb', size: 2, count: 70 },
  { model: N + 'mushroom_tanGroup.glb', size: 2, count: 50 },
];

/* ======================= HARİTALAR ======================= */
// Her harita: boyut, tema (gök/sis/zemin/ışık), doğa seti, Metin2 tarzı spawn bölgeleri ve geçitler.
// Bölge: x,z merkez; r yarıçap; count yaratık; respawn sn; biome: bölge süsü
// Geçit: x,z konum; to: hedef harita; req: gereken seviye; arrive: hedef haritada çıkılacak geçidin indeksi
export const MAPS = {
  vadi: {
    name: 'Başlangıç Vadisi', size: 190, seed: 1, hub: { x: 0, z: 0, r: 18 }, spawn: { x: 0, z: 5 },
    base: true, npc: { x: 4.5, z: 6.5 },
    theme: {
      horizon: 0xcfe3ee, top: 0x4f97d9, mid: 0x9cc9ea, fog: [55, 130],
      hemi: [0xdff0ff, 0x5a6b3a, 1.15], sun: [0xffe9c4, 2.3], ground: { base: '#7f9c5a', hue: 80, sat: 28 },
      dirt: 0xb59a6a, wisps: null, sand: 0xe3d29c,
      water: { shallow: 0x6fd8d2, deep: 0x2479ad, foam: 0xf6fdff },
    },
    nature: NATURE_GREEN,
    zones: [
      { type: 'queen', x: 5, z: 55, r: 12, count: 1, respawn: 240, boss: true },
      { type: 'bee',  x: 28,  z: -20, r: 9,  count: 5, respawn: 12, biome: 'meadow' },
      { type: 'bee',  x: -24, z: -38, r: 8,  count: 4, respawn: 12, biome: 'meadow' },
      { type: 'crab', x: -30, z: 26,  r: 9,  count: 4, respawn: 12, biome: 'pond' },
      { type: 'hog',  x: 38,  z: 34,  r: 10, count: 4, respawn: 15, biome: 'forest' },
      { type: 'hog',  x: -50, z: -6,  r: 10, count: 4, respawn: 15, biome: 'forest' },
    ],
    portals: [{ x: 0, z: -84, to: 'mezar', arrive: 0, req: 3, color: 0xb07aff }],
  },
  mezar: {
    name: 'Lanetli Mezarlık', size: 200, seed: 2, hub: { x: 0, z: 78, r: 10 }, spawn: { x: 0, z: 76 },
    theme: {
      horizon: 0x6d6a88, top: 0x23203f, mid: 0x55527a, fog: [32, 100],
      hemi: [0xa6a4d8, 0x2e2b33, 1.0], sun: [0xcfc4ff, 1.35], ground: { base: '#59664a', hue: 95, sat: 14 },
      dirt: 0x6a5d4a, wisps: 0xb07aff, sand: 0x8a8576,
      water: { shallow: 0x4f7c86, deep: 0x1a2742, foam: 0xc9d3ea },
    },
    nature: NATURE_GRAVE,
    zones: [
      { type: 'bonelord', x: 50, z: 20, r: 12, count: 1, respawn: 240, boss: true },
      { type: 'skeleton', x: -32, z: 42,  r: 11, count: 5, respawn: 18, biome: 'graveyard' },
      { type: 'skeleton', x: 34,  z: 46,  r: 10, count: 4, respawn: 18, biome: 'graveyard' },
      { type: 'zombie',   x: -42, z: -18, r: 11, count: 4, respawn: 20, biome: 'graveyard' },
      { type: 'zombie',   x: 42,  z: -8,  r: 11, count: 4, respawn: 20, biome: 'graveyard' },
      { type: 'ghost',    x: 0,   z: -42, r: 12, count: 4, respawn: 26, biome: 'haunted' },
    ],
    portals: [
      { x: 0, z: 90, to: 'vadi', arrive: 0, req: 1, color: 0x7dffb0 },
      { x: 0, z: -88, to: 'kizil', arrive: 0, req: 6, color: 0xff7a3a },
    ],
  },
  kizil: {
    name: 'Kızıl Orman', size: 200, seed: 3, hub: { x: 0, z: 78, r: 10 }, spawn: { x: 0, z: 76 },
    theme: {
      horizon: 0xf1d2b0, top: 0x5b86c9, mid: 0xe8c39c, fog: [45, 118],
      hemi: [0xffe6cc, 0x6a4a2a, 1.1], sun: [0xffc58a, 2.3], ground: { base: '#93884e', hue: 48, sat: 34 },
      dirt: 0xa5764a, wisps: 0xffb04a, sand: 0xdcb886,
      water: { shallow: 0x62c8c0, deep: 0x23688f, foam: 0xfff6e8 },
    },
    nature: NATURE_AUTUMN,
    zones: [
      { type: 'bloodlord', x: 0, z: -18, r: 12, count: 1, respawn: 240, boss: true },
      { type: 'orc',     x: -36, z: 40,  r: 12, count: 5, respawn: 22, biome: 'orc' },
      { type: 'orc',     x: 40,  z: 30,  r: 12, count: 4, respawn: 22, biome: 'orc' },
      { type: 'tiger',   x: -42, z: -24, r: 11, count: 4, respawn: 26, biome: 'forest' },
      { type: 'tiger',   x: 40,  z: -30, r: 11, count: 3, respawn: 26, biome: 'forest' },
      { type: 'vampire', x: 0,   z: -62, r: 13, count: 3, respawn: 40, biome: 'crypt' },
    ],
    portals: [{ x: 0, z: 90, to: 'mezar', arrive: 1, req: 1, color: 0xb07aff }],
  },
};

// Karanlık Kule: boşlukta asılı kule tepesi. Kat kat dalgalar, 5. katta patron. Işınlanma taşından girilir.
MAPS.kule = {
  name: 'Karanlık Kule', size: 70, seed: 9, hub: { x: 0, z: 17, r: 3 }, spawn: { x: 0, z: 16 }, dungeon: true, req: 10,
  theme: {
    horizon: 0x2a1838, top: 0x0a0612, mid: 0x2a1a3a, fog: [26, 70],
    hemi: [0x9a86d8, 0x1a1420, 0.9], sun: [0xc9b0ff, 1.1], ground: { base: '#4a4458', hue: 265, sat: 10 },
    dirt: 0x3a3346, wisps: 0xb04aff, sand: 0x2a2433,
    water: { shallow: 0x2a1446, deep: 0x07040f, foam: 0x8a5ad0 },
  },
  nature: [],
  zones: [{ type: 'skeleton', x: 0, z: 0, r: 20, count: 0, respawn: 1e9, arena: true }],
  portals: [],
};

for (const [id, m] of Object.entries(MAPS)) m.id = id;

/* ======================= YETENEKLER ======================= */
// Seviye atladıkça açılır. key: klavye kısayolu
export const SKILLS = {
  summon: { name: 'Ölü Dirilt',    icon: '☠', lvl: 1, key: 'R', desc: 'Yerden iskelet diriltir. İskeletler her 5 seviyede bir daha görkemli görünür.' },
  shield: { name: 'Kemik Kalkanı', icon: '⛨', lvl: 2, key: '1', cd: 18, dur: 10, absorb: (l) => 30 + l * 10, desc: 'Etrafında dönen kemikler hasarı emer.' },
  nova:   { name: 'Ruh Patlaması', icon: '✸', lvl: 4, key: '2', cd: 10, radius: 5.5, mul: 1.5, desc: 'Çevrendeki tüm düşmanları patlayan ruh dalgasıyla vurur ve iter.' },
  drain:  { name: 'Hayat Emme',    icon: '❦', lvl: 6, key: '3', cd: 12, range: 13, time: 1.6, ticks: 6, mul: 0.55, heal: 0.6, desc: 'Hedefin canını emer, verdiğin hasarın %60\'ı kadar iyileşirsin.' },
  giant:  { name: 'Kemik Devi',    icon: '♜', lvl: 8, key: '4', cd: 50, life: 30, desc: 'Dev bir iskelet savaşçı diriltir (sınırdan sayılmaz).' },
};

/* ======================= BASE ======================= */
// Başlangıç vadisindeki nekromant üssü. Her bina 0-3 seviye.
// cost(n): n. seviyeye çıkma bedeli · req: gereken oyuncu seviyesi
export const BUILDINGS = {
  tower:  { name: 'Nekromant Kulesi', icon: '♜', x: 0,  z: -9,  r: 2.2,
    effect: (n) => n ? `Can +${n * 20} · Büyü hasarı +%${n * 5}` : 'Etkisiz (yıkık)' },
  altar:  { name: 'Ruh Sunağı',       icon: '⛧', x: -9, z: -1,  r: 1.6,
    effect: (n) => n ? `İskelet hasar/can +%${n * 15}${n >= 3 ? ' · İskelet sınırı +1' : ''}` : 'Etkisiz (yıkık)' },
  garden: { name: 'Mezar Bahçesi',    icon: '✝', x: -7, z: 9,   r: 2.4,
    effect: (n) => n ? `İskelet ömrü +${n * 10} sn · Dirilt bekleme -${n} sn` : 'Etkisiz (boş arsa)' },
  forge:  { name: 'Kemik Demircisi',  icon: '⚒', x: 9,  z: -1,  r: 1.8,
    effect: (n) => n ? `Güçlendirme şansı +%${n * 5}` : 'Etkisiz (yıkık)' },
};
export const BUILD_MAX = 3;
export const BUILD_COST = (n) => [null,
  { coin: 40, bone: 4, ore: 2, stone: 1, req: 1 },
  { coin: 150, bone: 12, ore: 8, stone: 3, req: 4 },
  { coin: 380, bone: 25, ore: 16, stone: 6, req: 7 },
][n];

/* ======================= ADA KAMPLARI: NPC'LER ======================= */
// Her adada bir kamp: görev veren NPC + demirci. Görevler o adanın NPC'sinden alınır ve ona teslim edilir.
const KC = 'k/graveyard/';
export const NPCS = {
  vadi: {
    quest: { name: 'Yaşlı Bekçi', model: KC + 'character-keeper.glb', x: 4.5, z: 6.5, rot: Math.PI * 0.85 },
    smith: { name: 'Usta Doran', title: 'Demirci', model: 'k/mini-arena/character-soldier.glb', x: 5.5, z: -6, rot: -2.4, anvil: [6.9, -7.6, 0.6] },
    way: { x: -6.5, z: -7.5 }, board: { x: 7.5, z: 5, rot: -1.2 },
  },
  mezar: {
    quest: { name: 'Fısıldayan Elva', model: KC + 'character-ghost.glb', x: -3.6, z: 77.5, rot: 0.6 },
    smith: { name: 'Kemikçi Mort', title: 'Demirci', model: KC + 'character-skeleton.glb', tint: 0xc9b59a, x: 3.8, z: 77.5, rot: -0.6, anvil: [5.8, 77.8, -1.3] },
    way: { x: -7, z: 84 }, board: { x: 7, z: 83, rot: -2.4 },
  },
  kizil: {
    quest: { name: 'Avcı Lera', model: 'k/mini-forest/character-archer.glb', x: -3.6, z: 77.5, rot: 0.6 },
    smith: { name: 'Demirci Grul', title: 'Demirci', model: 'k/mini-dungeon/character-orc.glb', x: 3.8, z: 77.5, rot: -0.6, anvil: [5.8, 77.8, -1.3] },
    way: { x: -7, z: 84 }, board: { x: 7, z: 83, rot: -2.4 },
  },
};
export const NPC = NPCS.vadi.quest; // geriye dönük

/** Bir adaya girmek için gereken seviye (oraya açılan geçitlerin en düşüğü) */
export function mapReq(id) {
  if (MAPS[id].req) return MAPS[id].req;
  let r = Infinity;
  for (const m of Object.values(MAPS)) for (const pt of m.portals) if (pt.to === id) r = Math.min(r, pt.req);
  return r === Infinity ? 1 : r;
}

/* ======================= GÖREVLER ======================= */
// giver: görevi veren ada NPC'si · turnIn: teslim edilen ada (yoksa giver)
// kind: kill (type), summon, build (b, n), map, upgrade (n kez demircide güçlendir)
export const QUESTS = [
  { giver: 'vadi', title: 'Uyanış', kind: 'summon', n: 2, text: 'Demek sonunda uyandın, genç nekromant. Gücün henüz zayıf. Önce ölüleri çağırmayı hatırla: topraktan iki iskelet dirilt.', reward: { coin: 20, xp: 15 } },
  { giver: 'vadi', title: 'Vızıltılı Bela', kind: 'kill', type: 'bee', n: 5, text: 'Kovanlar vadinin doğusunu sardı. Arıları temizle, iskeletlerin de sana yardım etsin.', reward: { coin: 30, potion: 2, xp: 30 } },
  { giver: 'vadi', title: 'İlk Taş', kind: 'build', b: 'altar', n: 1, text: "Bu üs bir zamanlar ustamındı. Ruh Sunağı'nı yeniden kur; ölüler sana daha sadık olur. Kemik, maden ve bir Ruh Taşı gerekir.", reward: { coin: 40, stone: 1, xp: 40 } },
  { giver: 'vadi', title: 'Demirin Sesi', kind: 'upgrade', n: 1, text: "Kamptaki Usta Doran eşyalarını güçlendirir. Ona kemik, maden ve altın götür; asanı ya da cübbeni bir kez güçlendirt.", reward: { coin: 30, ore: 3, xp: 40 } },
  { giver: 'vadi', title: 'Gölet Muhafızları', kind: 'kill', type: 'crab', n: 4, text: 'Batıdaki gölette yengeçler azgınlaştı. Kabuklarını kır.', reward: { coin: 40, bone: 4, xp: 45 } },
  { giver: 'vadi', title: 'Vahşi Orman', kind: 'kill', type: 'hog', n: 6, text: 'Yaban domuzları kampa saldırıyor. Onları durdur ve bana kemiklerini getir.', reward: { coin: 60, ore: 3, xp: 70 } },
  { giver: 'vadi', title: 'Bahçıvan', kind: 'build', b: 'garden', n: 1, text: "Mezar Bahçesi'ni kur. Toprak ne kadar kutsalsa iskeletlerin o kadar uzun yaşar.", reward: { coin: 60, bone: 6, xp: 90 } },
  { giver: 'vadi', turnIn: 'mezar', title: 'Mezarın Kapısı', kind: 'map', map: 'mezar', text: "Kuzeydeki geçit Lanetli Mezarlık'a açılır (Sv.3). Oradaki kampta Fısıldayan Elva seni bekliyor; artık görevlerini o verecek.", reward: { coin: 50, potion: 2, xp: 60 } },
  { giver: 'mezar', title: 'Kemik Yığını', kind: 'kill', type: 'skeleton', n: 8, text: 'Ben bu mezarlığın son tanığıyım. İskeletler başka bir efendiye hizmet ediyor; onları parçala, nekromant.', reward: { coin: 90, stone: 2, xp: 120 } },
  { giver: 'mezar', title: 'Çürüyen Lejyon', kind: 'kill', type: 'zombie', n: 6, text: 'Zombiler mezarlığın iki yanını tuttu. Yavaşlar ama dayanıklılar.', reward: { coin: 120, ore: 4, xp: 160 } },
  { giver: 'mezar', title: 'Fısıltılar', kind: 'kill', type: 'ghost', n: 4, text: 'Mezarlığın kalbindeki hayaletler bir zamanlar benim kardeşlerimdi. Ruhlarını dağıt ki huzur bulsunlar.', reward: { coin: 150, stone: 2, xp: 200 } },
  { giver: 'mezar', turnIn: 'kizil', title: 'Kızıl Orman', kind: 'map', map: 'kizil', text: "Mezarlığın kuzeyindeki geçit Kızıl Orman'a çıkar (Sv.6). Avcı Lera oradaki kampta; ustanı öldürenlerin izini o sürüyor.", reward: { coin: 100, xp: 150 } },
  { giver: 'kizil', title: 'Ork Kampları', kind: 'kill', type: 'orc', n: 8, text: 'Orklar ormanı yağmalıyor. Kamplarını dağıt, ben de ok atarım arkadan.', reward: { coin: 200, ore: 6, xp: 300 } },
  { giver: 'kizil', title: 'Avcının Avı', kind: 'kill', type: 'tiger', n: 5, text: 'Kaplanlar ormanın güneyini sardı. Dikkat et, hızlılar.', reward: { coin: 240, stone: 3, xp: 360 } },
  { giver: 'kizil', title: 'Kan Lordları', kind: 'kill', type: 'vampire', n: 3, text: 'Ustanı öldürenler kriptin vampirleri. Bitir onları, nekromant.', reward: { coin: 400, stone: 4, xp: 500 } },
];
export const questTurnIn = (q) => q.turnIn || q.giver;

/* ======================= DEMİRCİ ======================= */
// Her demirci kendi adasının eşyalarını satar (en fazla oyuncunun seviyesi + 1).
export const SHOP = {
  vadi:  ['staff_soul', 'robe_shadow', 'ring_silver', 'necklace_soul', 'amulet_bone'],
  mezar: ['staff_soul', 'staff_grave', 'robe_shadow', 'robe_blood', 'necklace_soul', 'amulet_bone'],
  kizil: ['staff_grave', 'staff_lich', 'robe_blood', 'ring_silver', 'necklace_soul', 'amulet_bone', 'staff_abyss', 'robe_abyss', 'ring_void'],
  potion: 15, // can iksiri fiyatı
  buyMul: 3,  // alış = eşya değeri × 3
};

/* ======================= KARAKTER ======================= */
// Tek karakter: Nekromant. Uzaktan ruh büyüsü atar (alan hasarı), yerden iskelet diriltir.
export const CLASSES = {
  necro: {
    name: 'Nekromant', icon: '☠', kind: 'orb', hp: 120, dmg: [15, 21], range: 12, cd: 0.75, projSpeed: 19, aoe: 2.2,
    desc: 'Ölülerin efendisi. Ruh büyüsüyle uzaktan saldırır, yerden iskeletler diriltir; güçlendikçe karanlık sanatların yeni sırlarını öğrenir.',
    model: 'k/graveyard/character-vampire.glb', weapon: 'staff_bone', armor: 'robe_novice',
  },
};

// Ölü Dirilt: yerden iskelet çağırma
export const SUMMON = {
  cd: 7,            // bekleme (sn)
  life: 45,         // iskeletin ömrü (sn)
  rise: 1.1,        // topraktan çıkış süresi (sn)
  max: (lvl) => Math.min(5, 2 + Math.floor((lvl - 1) / 3)), // aynı anda en fazla
  perCast: (lvl) => (lvl >= 5 ? 2 : 1),
  hp: (lvl) => 55 + (lvl - 1) * 16,
  dmg: (lvl) => 7 + Math.round((lvl - 1) * 2.2),
  tier: (lvl) => Math.min(4, Math.floor(lvl / 5)), // görünüm kademesi: Sv.5/10/15/20
};

export const MAX_LEVEL = 20;

/* ======================= EKİPMAN ======================= */
// slot: weapon | armor | accessory · lvl: gereken seviye
// atk: eklenen hasar · hp: eklenen can · def: gelen hasardan düşülen · crit: kritik şansı · cdr: yetenek bekleme süresi azaltma
// summon: aynı anda diriltilebilecek ek iskelet · staff: büyü rengi · robe: cübbe renk şeması (necro.js)
export const GEAR = {
  staff_bone:   { name: 'Kemik Asa',      slot: 'weapon', lvl: 1, atk: 0,  staff: 0x6dff9a, price: 10 },
  staff_soul:   { name: 'Ruh Asası',      slot: 'weapon', lvl: 3, atk: 6,  staff: 0x6fe6ff, wood: 0x2c2a3a, price: 45 },
  staff_grave:  { name: 'Mezar Asası',    slot: 'weapon', lvl: 5, atk: 12, staff: 0xb388ff, wood: 0x241a2e, crystal: true, price: 100 },
  staff_lich:   { name: 'Lich Asası',     slot: 'weapon', lvl: 8, atk: 20, staff: 0xff5a6a, wood: 0x1a1012, skull: 0xffd36a, crystal: true, price: 200 },
  robe_novice:  { name: 'Çırak Cübbesi',  slot: 'armor', lvl: 1, hp: 15, def: 1, robe: 'novice', price: 10 },
  robe_shadow:  { name: 'Gölge Cübbesi',  slot: 'armor', lvl: 4, hp: 45, def: 3, robe: 'shadow', price: 70 },
  robe_blood:   { name: 'Kan Cübbesi',    slot: 'armor', lvl: 7, hp: 80, def: 5, robe: 'blood', price: 160 },
  staff_abyss:  { name: 'Uçurum Asası',   slot: 'weapon', lvl: 11, atk: 30, staff: 0x5a7aff, wood: 0x14142a, skull: 0xc9d4ff, crystal: true, price: 360 },
  staff_doom:   { name: 'Kıyamet Asası',  slot: 'weapon', lvl: 15, atk: 42, staff: 0xff8a2a, wood: 0x2a1008, skull: 0x8a8a8a, crystal: true, price: 560 },
  staff_king:   { name: 'Ölüler Kralı Asası', slot: 'weapon', lvl: 19, atk: 58, staff: 0xd99bff, wood: 0x1a1024, skull: 0xffe7a0, crystal: true, price: 820 },
  robe_abyss:   { name: 'Uçurum Cübbesi', slot: 'armor', lvl: 11, hp: 130, def: 8, robe: 'abyss', price: 340 },
  robe_king:    { name: 'Kral Cübbesi',   slot: 'armor', lvl: 17, hp: 210, def: 12, robe: 'king', price: 700 },
  ring_void:    { name: 'Boşluk Yüzüğü',  slot: 'accessory', lvl: 12, hp: 30, crit: 0.1, model: 'k/platformer/star.glb', tint: 0x8a5aff, price: 320 },
  amulet_king:  { name: 'Kral Muskası',   slot: 'accessory', lvl: 16, hp: 40, summon: 1, cdr: 0.08, model: 'k/platformer/jewel.glb', tint: 0xffd36a, price: 600 },
  ring_silver:  { name: 'Şans Yıldızı',   slot: 'accessory', lvl: 2, hp: 10, crit: 0.08, model: 'k/platformer/star.glb', tint: 0xdfe8f0, price: 35 },
  necklace_soul:{ name: 'Ruh Mücevheri',  slot: 'accessory', lvl: 3, hp: 15, cdr: 0.15, model: 'k/platformer/jewel.glb', tint: 0xd59bff, price: 60 },
  amulet_bone:  { name: 'Kemik Muska',    slot: 'accessory', lvl: 4, hp: 10, summon: 1, model: 'k/food/fish-bones.glb', tint: 0xfff4d6, price: 80 },
};
export const SLOT_NAMES = { weapon: 'Silah', armor: 'Cübbe', accessory: 'Takı' };

// Güçlendirme +0 → +9, yalnızca demircilerde. Başarısızlıkta malzeme gider, eşya korunur.
// +4, +7 ve +9'da eşyanın görünümü bir kademe daha görkemli olur (gearTier).
export const UPGRADE = {
  max: 9,
  chance: [1, 0.95, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3], // +n → +n+1
  cost: (plus) => ({ coin: 15 * (plus + 1) * (plus + 1), bone: plus + 1, ore: Math.ceil((plus + 1) / 2) }),
  // + başına bonus
  atk: 3, hp: 8, def: 0.5,
};
export const gearTier = (plus = 0) => (plus >= 9 ? 3 : plus >= 7 ? 2 : plus >= 4 ? 1 : 0);
