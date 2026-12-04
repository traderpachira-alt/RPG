// Oyun verileri: yaratık türleri, spawn bölgeleri, eşyalar.
// Model dosyaları Quaternius (CC0) paketlerinden gelir, bkz. CREDITS.md

export const WORLD_SIZE = 220; // kare harita kenarı (metre)

export const ITEMS = {
  coin:   { name: 'Altın',       model: 'items/Coin.glb',           stack: 9999, desc: 'Para birimi.', currency: true },
  potion: { name: 'Can İksiri',  model: 'items/Potion1_Filled.glb', stack: 20,   desc: '40 can yeniler. (Q)', usable: true },
  stone:  { name: 'Ruh Taşı',    model: 'items/Crystal2.glb',       stack: 20,   desc: 'Canı %30 altına düşmüş bir yaratığı yakalamak için gerekir. Can ne kadar düşükse şans o kadar yüksek. (E)' },
  bone:   { name: 'Kemik',       model: 'items/Bone.glb',           stack: 99,   desc: 'Ekipman güçlendirmede kullanılır.' },
  ore:    { name: 'Maden',       model: 'items/Mineral.glb',        stack: 99,   desc: 'Ekipman güçlendirmede kullanılır.' },
};

// size: hedef boy/uzunluk (metre), anim: model içindeki klip isimlerinin son ekleri
export const MONSTERS = {
  rat: {
    name: 'Fare', model: 'monsters/Rat.glb', size: 1.5, level: 1,
    hp: 40, dmg: 4, speed: 3.4, atkRange: 1.3, atkCd: 1.2, xp: 10,
    anims: { idle: 'Rat_Idle', walk: 'Rat_Walk', run: 'Rat_Run', attack: 'Rat_Attack', death: 'Rat_Death' },
    gear: 0.06, drops: [['coin', 1, 3, 0.9], ['bone', 1, 1, 0.5], ['stone', 1, 1, 0.12], ['potion', 1, 1, 0.12]],
  },
  frog: {
    name: 'Kurbağa', model: 'monsters/Frog.glb', size: 1.3, level: 2,
    hp: 60, dmg: 6, speed: 3.0, atkRange: 1.5, atkCd: 1.4, xp: 16,
    anims: { idle: 'Frog_Idle', walk: 'Frog_Jump', run: 'Frog_Jump', attack: 'Frog_Attack', death: 'Frog_Death' },
    gear: 0.08, drops: [['coin', 2, 5, 0.9], ['bone', 1, 1, 0.4], ['potion', 1, 1, 0.2], ['stone', 1, 1, 0.15]],
  },
  snake: {
    name: 'Yılan', model: 'monsters/Snake.glb', size: 2.4, level: 3,
    hp: 80, dmg: 8, speed: 3.2, atkRange: 1.7, atkCd: 1.3, xp: 24,
    anims: { idle: 'Snake_Idle', walk: 'Snake_Walk', run: 'Snake_Walk', attack: 'Snake_Attack', death: null },
    gear: 0.1, drops: [['coin', 3, 7, 0.9], ['bone', 1, 1, 0.4], ['ore', 1, 1, 0.35], ['stone', 1, 1, 0.18]],
  },
  wasp: {
    name: 'Eşekarısı', model: 'monsters/Wasp.glb', size: 1.5, level: 4, fly: 1.3,
    hp: 70, dmg: 10, speed: 4.4, atkRange: 1.8, atkCd: 1.1, xp: 30,
    anims: { idle: 'Wasp_Flying', walk: 'Wasp_Flying', run: 'Wasp_Flying', attack: 'Wasp_Attack', death: 'Wasp_Death' },
    gear: 0.12, drops: [['coin', 4, 9, 0.9], ['bone', 1, 2, 0.4], ['potion', 1, 1, 0.25], ['stone', 1, 1, 0.2]],
  },
  spider: {
    name: 'Örümcek', model: 'monsters/Spider.glb', size: 2.5, level: 5,
    hp: 130, dmg: 12, speed: 3.6, atkRange: 2.0, atkCd: 1.5, xp: 45,
    anims: { idle: 'Spider_Idle', walk: 'Spider_Walk', run: 'Spider_Walk', attack: 'Spider_Attack', death: 'Spider_Death' },
    gear: 0.15, drops: [['coin', 6, 12, 0.95], ['bone', 1, 2, 0.5], ['ore', 1, 2, 0.45], ['stone', 1, 2, 0.25]],
  },
  wolf: {
    name: 'Kurt', model: 'monsters/Wolf.glb', size: 2.8, level: 7,
    hp: 200, dmg: 16, speed: 5.0, atkRange: 2.2, atkCd: 1.4, xp: 80,
    anims: { idle: 'Idle', walk: 'Walk', run: 'Gallop', attack: 'Attack', death: 'Death' },
    gear: 0.25, drops: [['coin', 12, 25, 1], ['bone', 2, 3, 0.6], ['ore', 1, 2, 0.5], ['potion', 1, 2, 0.4], ['stone', 1, 2, 0.35]],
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
  atkArc: Math.PI * 0.7,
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

/* ======================= SINIFLAR ======================= */
// kind: melee (yakın, yay şeklinde alan), arrow (tek hedef ok), orb (alan hasarlı büyü)
export const CLASSES = {
  warrior: {
    name: 'Savaşçı', icon: '⚔', kind: 'melee', hp: 150, dmg: [14, 20], range: 2.4, cd: 0.55,
    desc: 'Yakın dövüş ustası. Yüksek can, önündeki tüm düşmanlara vurur.',
    color: 0x8d939e, weapon: 'sword_iron', armor: 'armor_leather',
  },
  archer: {
    name: 'Okçu', icon: '➶', kind: 'arrow', hp: 110, dmg: [12, 17], range: 13, cd: 0.6, projSpeed: 30,
    desc: 'Uzaktan hızlı oklar atar. Düşmanlar yanına gelmeden onları zayıflatır.',
    color: 0x5d7a3a, weapon: 'bow_wood', armor: 'armor_leather',
  },
  mage: {
    name: 'Büyücü', icon: '✦', kind: 'orb', hp: 95, dmg: [16, 23], range: 12, cd: 0.9, projSpeed: 17, aoe: 2.4,
    desc: 'Patlayan büyü küreleri fırlatır, gruplara alan hasarı verir. Canı düşüktür.',
    color: 0x5b3f94, weapon: 'staff_apprentice', armor: 'armor_leather',
  },
};

/* ======================= EKİPMAN ======================= */
// slot: weapon | armor | accessory · cls: yalnızca o sınıf kullanabilir · lvl: gereken seviye
// atk: eklenen hasar · hp: eklenen can · def: gelen hasardan düşülen · crit: kritik şansı · cap: yakalama şansı bonusu
export const GEAR = {
  sword_iron:       { name: 'Demir Kılıç',    slot: 'weapon', cls: 'warrior', lvl: 1, atk: 0,  model: 'items/Sword.glb',        price: 10 },
  sword_big:        { name: 'Büyük Kılıç',    slot: 'weapon', cls: 'warrior', lvl: 3, atk: 7,  model: 'items/Sword_big.glb',    price: 40 },
  sword_gold:       { name: 'Altın Kılıç',    slot: 'weapon', cls: 'warrior', lvl: 6, atk: 15, model: 'items/Sword_Golden.glb', price: 120 },
  bow_wood:         { name: 'Tahta Yay',      slot: 'weapon', cls: 'archer',  lvl: 1, atk: 0,  model: 'items/Bow_Wooden.glb',   price: 10 },
  bow_gold:         { name: 'Altın Yay',      slot: 'weapon', cls: 'archer',  lvl: 5, atk: 12, model: 'items/Bow_Golden.glb',   price: 100 },
  staff_apprentice: { name: 'Çırak Asası',    slot: 'weapon', cls: 'mage',    lvl: 1, atk: 0,  model: 'items/Crystal1.glb', staff: 0x7fd6ff, price: 10 },
  staff_crystal:    { name: 'Kristal Asa',    slot: 'weapon', cls: 'mage',    lvl: 5, atk: 13, model: 'items/Crystal3.glb', staff: 0xff7ad9, price: 100 },
  armor_leather:    { name: 'Deri Zırh',      slot: 'armor', lvl: 1, hp: 15, def: 1, model: 'items/Armor_Leather.glb', price: 10 },
  armor_metal:      { name: 'Demir Zırh',     slot: 'armor', lvl: 3, hp: 40, def: 3, model: 'items/Armor_Metal.glb', helmet: 'items/Helmet1.glb', price: 50 },
  armor_gold:       { name: 'Altın Zırh',     slot: 'armor', lvl: 6, hp: 75, def: 5, model: 'items/Armor_Golden.glb', helmet: 'items/Helmet3.glb', tint: 0xd9a933, price: 140 },
  ring_silver:      { name: 'Gümüş Yüzük',    slot: 'accessory', lvl: 2, hp: 10, crit: 0.08, model: 'items/Ring1.glb', price: 35 },
  necklace_soul:    { name: 'Ruh Kolyesi',    slot: 'accessory', lvl: 3, hp: 15, cap: 0.12, model: 'items/Necklace1.glb', price: 60 },
};
export const SLOT_NAMES = { weapon: 'Silah', armor: 'Zırh', accessory: 'Takı' };

// Güçlendirme (Metin2 tarzı +0 → +9). Başarısızlıkta malzeme gider, eşya korunur.
export const UPGRADE = {
  max: 9,
  chance: [1, 0.95, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3], // +n → +n+1
  cost: (plus) => ({ coin: 15 * (plus + 1) * (plus + 1), bone: plus + 1, ore: Math.ceil((plus + 1) / 2) }),
  // + başına bonus
  atk: 3, hp: 8, def: 0.5,
};
