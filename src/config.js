// Oyun verileri: yaratık türleri, spawn bölgeleri, eşyalar.
// Model dosyaları Quaternius (CC0) paketlerinden gelir, bkz. CREDITS.md

export const WORLD_SIZE = 220; // kare harita kenarı (metre)

export const ITEMS = {
  coin:   { name: 'Altın',       model: 'items/Coin.glb',           stack: 9999, desc: 'Para birimi.', currency: true },
  potion: { name: 'Can İksiri',  model: 'items/Potion1_Filled.glb', stack: 20,   desc: '40 can yeniler. (Q)', usable: true },
  stone:  { name: 'Ruh Taşı',    model: 'items/Crystal2.glb',       stack: 20,   desc: 'Canı %30 altına düşmüş bir yaratığı yakalamak için gerekir. Can ne kadar düşükse şans o kadar yüksek. (E)' },
  bone:   { name: 'Kemik',       model: 'items/Bone.glb',           stack: 99,   desc: 'Yaratıklardan düşen malzeme.' },
  ore:    { name: 'Maden',       model: 'items/Mineral.glb',        stack: 99,   desc: 'Değerli bir maden parçası.' },
};

// size: hedef boy/uzunluk (metre), anim: model içindeki klip isimlerinin son ekleri
export const MONSTERS = {
  rat: {
    name: 'Fare', model: 'monsters/Rat.glb', size: 1.5, level: 1,
    hp: 40, dmg: 4, speed: 3.4, atkRange: 1.3, atkCd: 1.2, xp: 10,
    anims: { idle: 'Rat_Idle', walk: 'Rat_Walk', run: 'Rat_Run', attack: 'Rat_Attack', death: 'Rat_Death' },
    drops: [['coin', 1, 3, 0.9], ['bone', 1, 1, 0.4], ['stone', 1, 1, 0.12], ['potion', 1, 1, 0.12]],
  },
  frog: {
    name: 'Kurbağa', model: 'monsters/Frog.glb', size: 1.3, level: 2,
    hp: 60, dmg: 6, speed: 3.0, atkRange: 1.5, atkCd: 1.4, xp: 16,
    anims: { idle: 'Frog_Idle', walk: 'Frog_Jump', run: 'Frog_Jump', attack: 'Frog_Attack', death: 'Frog_Death' },
    drops: [['coin', 2, 5, 0.9], ['potion', 1, 1, 0.2], ['stone', 1, 1, 0.15]],
  },
  snake: {
    name: 'Yılan', model: 'monsters/Snake.glb', size: 2.4, level: 3,
    hp: 80, dmg: 8, speed: 3.2, atkRange: 1.7, atkCd: 1.3, xp: 24,
    anims: { idle: 'Snake_Idle', walk: 'Snake_Walk', run: 'Snake_Walk', attack: 'Snake_Attack', death: null },
    drops: [['coin', 3, 7, 0.9], ['ore', 1, 1, 0.3], ['stone', 1, 1, 0.18]],
  },
  wasp: {
    name: 'Eşekarısı', model: 'monsters/Wasp.glb', size: 1.5, level: 4, fly: 1.3,
    hp: 70, dmg: 10, speed: 4.4, atkRange: 1.8, atkCd: 1.1, xp: 30,
    anims: { idle: 'Wasp_Flying', walk: 'Wasp_Flying', run: 'Wasp_Flying', attack: 'Wasp_Attack', death: 'Wasp_Death' },
    drops: [['coin', 4, 9, 0.9], ['potion', 1, 1, 0.25], ['stone', 1, 1, 0.2]],
  },
  spider: {
    name: 'Örümcek', model: 'monsters/Spider.glb', size: 2.5, level: 5,
    hp: 130, dmg: 12, speed: 3.6, atkRange: 2.0, atkCd: 1.5, xp: 45,
    anims: { idle: 'Spider_Idle', walk: 'Spider_Walk', run: 'Spider_Walk', attack: 'Spider_Attack', death: 'Spider_Death' },
    drops: [['coin', 6, 12, 0.95], ['ore', 1, 2, 0.4], ['stone', 1, 2, 0.25]],
  },
  wolf: {
    name: 'Kurt', model: 'monsters/Wolf.glb', size: 2.8, level: 7,
    hp: 200, dmg: 16, speed: 5.0, atkRange: 2.2, atkCd: 1.4, xp: 80,
    anims: { idle: 'Idle', walk: 'Walk', run: 'Gallop', attack: 'Attack', death: 'Death' },
    drops: [['coin', 12, 25, 1], ['potion', 1, 2, 0.4], ['stone', 1, 2, 0.35]],
  },
};

// Metin2 tarzı spawn bölgeleri: yaratıklar bölgede bekler, oyuncu girince saldırır.
// x,z merkez; r yarıçap; count yaratık sayısı; respawn saniye
export const ZONES = [
  { type: 'rat',    x: 22,  z: -14, r: 9,  count: 4, respawn: 12 },
  { type: 'rat',    x: -20, z: 20,  r: 9,  count: 4, respawn: 12 },
  { type: 'frog',   x: -34, z: -26, r: 10, count: 4, respawn: 15 },
  { type: 'snake',  x: 44,  z: 30,  r: 11, count: 4, respawn: 18 },
  { type: 'wasp',   x: -58, z: 44,  r: 11, count: 4, respawn: 20 },
  { type: 'spider', x: 66,  z: -50, r: 12, count: 3, respawn: 25 },
  { type: 'wolf',   x: -70, z: -68, r: 13, count: 3, respawn: 35 },
];

export const PLAYER = {
  maxHp: 120, dmg: [14, 20], atkRange: 2.4, atkArc: Math.PI * 0.7, atkCd: 0.55,
  speed: 5.2, rollSpeed: 12, rollTime: 0.42, rollCd: 2.5, potionHeal: 40, potionCd: 3,
  captureRange: 5, captureCd: 1.5, maxAllies: 3,
};

// Yakalama: can %30 altına düşünce aktif. Şans = 25% (eşikte) → 90% (neredeyse ölü)
export const CAPTURE = { threshold: 0.3, minChance: 0.25, maxChance: 0.9 };

export const NATURE = [
  { model: 'nature/CommonTree_1.glb', size: 7, count: 40, collide: 0.6 },
  { model: 'nature/CommonTree_2.glb', size: 7.5, count: 35, collide: 0.6 },
  { model: 'nature/CommonTree_3.glb', size: 6.5, count: 30, collide: 0.6 },
  { model: 'nature/PineTree_1.glb', size: 9, count: 30, collide: 0.6 },
  { model: 'nature/PineTree_2.glb', size: 8, count: 25, collide: 0.6 },
  { model: 'nature/Rock_1.glb', size: 1.4, count: 25, collide: 0.8 },
  { model: 'nature/Rock_2.glb', size: 1.8, count: 20, collide: 1.0 },
  { model: 'nature/Rock_Moss_1.glb', size: 1.6, count: 20, collide: 0.9 },
  { model: 'nature/Bush_1.glb', size: 1.2, count: 50 },
  { model: 'nature/BushBerries_1.glb', size: 1.2, count: 30 },
  { model: 'nature/Grass.glb', size: 0.6, count: 260 },
  { model: 'nature/Flowers.glb', size: 0.5, count: 120 },
];
