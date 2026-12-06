// Ada kamplarındaki NPC'ler (görevci + demirci) ve görev zinciri.
// Her görevi kendi adasının görevcisi verir; teslim de o adada (ya da turnIn adasında) yapılır.
import * as THREE from 'three';
import { instantiate, findClip } from './assets.js';
import { QUESTS, NPCS, MONSTERS, BUILDINGS, MAPS, ITEMS, questTurnIn } from './config.js';
import { makeLabel } from './base.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Kampta duran, oyuncuya dönen bir NPC */
export function spawnNpcModel(world, def) {
  const { root, model, clips } = instantiate(def.model, 1.85, { measure: 'height', tint: def.tint ?? null });
  root.position.set(def.x, 0, def.z);
  root.rotation.y = def.rot ?? 0;
  model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  world.group.add(root);
  const mixer = new THREE.AnimationMixer(model);
  const idle = findClip(clips, 'idle');
  if (idle) mixer.clipAction(idle).play();
  world.colliders.push({ x: def.x, z: def.z, r: 0.5, root: null, canopy: 0 });
  return { root, mixer, def, t: Math.random() * 5, home: def.rot ?? 0 };
}

export function updateNpc(n, dt, player) {
  n.mixer.update(dt);
  n.t += dt;
  const d = Math.hypot(player.pos.x - n.root.position.x, player.pos.z - n.root.position.z);
  const want = d < 8 ? Math.atan2(player.pos.x - n.root.position.x, player.pos.z - n.root.position.z) : n.home;
  const df = ((want - n.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  n.root.rotation.y += df * Math.min(1, dt * 4);
  return d;
}

export class Quests {
  constructor(game) {
    this.game = game;
    // i: görev sırası · status: avail (verilebilir) | active | ready (teslim edilebilir) | end (zincir bitti)
    this.i = 0; this.status = 'avail'; this.prog = 0;
    this.npc = null; this.mapId = null;
  }

  get q() { return QUESTS[this.i]; }
  serialize() { return { i: this.i, t: this.q?.title, status: this.status, prog: this.prog }; }
  load(s) {
    if (!s) return;
    const byTitle = s.t ? QUESTS.findIndex((q) => q.title === s.t) : -1;
    this.i = byTitle >= 0 ? byTitle : Math.min(s.i | 0, QUESTS.length);
    this.status = this.i >= QUESTS.length ? 'end' : s.status; this.prog = s.prog | 0;
  }

  /** Görevin şu anki muhatabı olan ada (null: zincir bitti) */
  get hereMap() {
    const q = this.q;
    if (!q || this.status === 'end') return null;
    return this.status === 'ready' ? questTurnIn(q) : q.giver;
  }
  npcName(mapId) { return NPCS[mapId].quest.name; }

  /* ---------- NPC ---------- */
  spawnNpc(world, mapId) {
    this.mapId = mapId;
    const n = spawnNpcModel(world, NPCS[mapId].quest);
    // Başının üstünde ! / ? işareti
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true, fog: false }));
    mark.scale.setScalar(1.1); mark.position.y = 2.7; mark.renderOrder = 6;
    n.root.add(mark);
    const label = makeLabel(n.def.name, '#ffe39a', 0.8);
    label.position.y = 2.15;
    n.root.add(label);
    this.npc = Object.assign(n, { mark, cv, tex, sym: null });
    this.drawMark();
  }

  drawMark() {
    if (!this.npc) return;
    const mine = this.hereMap === this.mapId;
    const sym = !mine ? '' : this.status === 'avail' ? '!' : this.status === 'ready' ? '?' : this.status === 'active' && this.q.giver === this.mapId ? '…' : '';
    if (sym === this.npc.sym) return;
    this.npc.sym = sym;
    const ctx = this.npc.cv.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    if (sym) {
      ctx.font = 'bold 56px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 7; ctx.strokeStyle = '#2a1a05'; ctx.strokeText(sym, 32, 34);
      ctx.fillStyle = sym === '…' ? '#cfc6b0' : '#ffd23a'; ctx.fillText(sym, 32, 34);
    }
    this.npc.tex.needsUpdate = true;
  }

  update(dt, player) {
    const n = this.npc;
    if (!n) return;
    updateNpc(n, dt, player);
    n.mark.position.y = 2.7 + Math.sin(n.t * 3) * 0.1;
  }

  near(pos) { return this.npc && Math.hypot(pos.x - this.npc.root.position.x, pos.z - this.npc.root.position.z) < 3.4; }

  /* ---------- İlerleme olayları ---------- */
  #step(n = 1) {
    if (this.status !== 'active') return;
    this.prog = Math.min(this.q.n || 1, this.prog + n);
    if (this.prog >= (this.q.n || 1)) {
      this.status = 'ready';
      const to = questTurnIn(this.q);
      this.game.ui.banner('Görev Tamamlandı', `${this.q.title} — ödül için ${this.npcName(to)}`, '');
      navigator.vibrate?.(40);
      this.drawMark();
      this.game.save();
    }
  }
  onKill(type) { if (this.q?.kind === 'kill' && this.q.type === type) this.#step(); }
  onSummon() { if (this.q?.kind === 'summon') this.#step(); }
  onUpgrade() { if (this.q?.kind === 'upgrade') this.#step(); }
  onMap(id) { if (this.q?.kind === 'map' && this.q.map === id) this.#step(); this.drawMark(); }
  /** Durum bazlı görevler (inşa) her an kontrol edilir */
  check() {
    const q = this.q;
    if (q && this.status === 'active' && q.kind === 'build' && this.game.base.lv(q.b) >= q.n) this.#step(q.n);
  }

  /* ---------- Metinler ---------- */
  goal(q = this.q) {
    if (q.kind === 'kill') return `${MONSTERS[q.type].name} öldür`;
    if (q.kind === 'summon') return 'Ölü Dirilt ile iskelet çağır';
    if (q.kind === 'build') return `${BUILDINGS[q.b].name} Sv.${q.n} yap (vadideki üs)`;
    if (q.kind === 'map') return `${MAPS[q.map].name} adasına geç`;
    if (q.kind === 'upgrade') return 'Demircide bir eşya güçlendir';
    return '';
  }
  rewardText(r) {
    const parts = [];
    if (r.xp) parts.push(`${r.xp} TP`);
    for (const id of ['coin', 'potion', 'bone', 'ore', 'stone']) if (r[id]) parts.push(`${r[id]} ${ITEMS[id].name}`);
    return parts.join(' · ');
  }
  hudText() {
    if (this.status === 'end') return '<b>Tüm görevler tamam!</b> Üssünü geliştirmeye devam et';
    const q = this.q, where = this.hereMap, name = this.npcName(where);
    const at = where === this.game.mapId ? 'kamptaki' : `${MAPS[where].name} adasındaki`;
    if (this.status === 'avail') return `<b class="ok">!</b> ${at} <b>${name}</b> seni bekliyor`;
    if (this.status === 'ready') return `<b class="ok">✓ ${esc(q.title)}</b><br>Ödül için ${at} ${name}`;
    const n = q.n || 1;
    return `<b>${esc(q.title)}</b><br>${this.goal()}${n > 1 || q.kind === 'kill' ? ` <b class="n">${this.prog}/${n}</b>` : ''}`;
  }

  /* ---------- Diyalog ---------- */
  open() {
    const g = this.game, here = this.mapId;
    const box = $('dialog');
    box.classList.remove('hidden');
    g.ui.dialogOpen = true;
    g.ui.setPortraits({ npc: g.npcPortrait(NPCS[here].quest) });
    const q = this.q;
    let body, btn = '';
    const mine = this.hereMap === here;
    if (this.status === 'end') body = 'Ustanın intikamı alındı. Artık bu adaların efendisi sensin, nekromant.';
    else if (!mine) {
      const w = this.hereMap;
      body = this.status === 'active' && q.giver !== here
        ? `<p>Şu an <b>${esc(q.title)}</b> görevin var: ${this.goal()}. Bitirince ${this.npcName(questTurnIn(q))} ile konuş.</p>`
        : `<p>Sana verecek bir işim yok. ${MAPS[w].name} adasında <b>${this.npcName(w)}</b> seni bekliyor.</p>`;
    } else if (this.status === 'avail') {
      body = `<div class="qTitle">${esc(q.title)}</div><p>${esc(q.text)}</p><div class="qGoal">Hedef: ${this.goal()}${q.n > 1 ? ` (${q.n})` : ''}</div><div class="qRew">Ödül: ${this.rewardText(q.reward)}</div>`;
      btn = '<button class="btn" id="qAccept">Kabul et</button>';
    } else if (this.status === 'active') {
      body = `<div class="qTitle">${esc(q.title)}</div><p>Henüz bitmedi. ${this.goal()}${q.n > 1 ? ` — <b>${this.prog}/${q.n}</b>` : ''}.</p><div class="qRew">Ödül: ${this.rewardText(q.reward)}</div>`;
    } else {
      body = `<div class="qTitle">${esc(q.title)} ✓</div><p>Aferin. Ölüler sana boyun eğmeye başladı. Al bakalım, hak ettin.</p><div class="qRew">Ödül: ${this.rewardText(q.reward)}</div>`;
      btn = '<button class="btn" id="qDone">Ödülü al</button>';
    }
    $('dlgBody').innerHTML = `<div class="npcName">${NPCS[here].quest.name}</div>${body}<div class="row">${btn}<button class="btn sec" id="qClose">Kapat</button></div>`;
    $('qClose').onclick = () => this.close();
    $('qAccept')?.addEventListener('click', () => {
      this.status = 'active'; this.prog = 0;
      g.ui.banner('Yeni Görev', q.title, 'soul');
      this.check();
      if (q.kind === 'map' && g.mapId === q.map) this.#step();
      this.drawMark(); g.save();
      this.open();
    });
    $('qDone')?.addEventListener('click', () => { this.#reward(); this.open(); });
  }

  close() { $('dialog').classList.add('hidden'); this.game.ui.dialogOpen = false; }

  #reward() {
    const g = this.game, r = this.q.reward;
    for (const id of ['coin', 'potion', 'bone', 'ore', 'stone']) if (r[id]) g.inventory.add(id, r[id]);
    if (r.xp) g.player.gainXp(r.xp, g);
    g.ui.log(`Ödül: ${this.rewardText(r)}`, 'loot');
    this.i++;
    this.status = this.i >= QUESTS.length ? 'end' : 'avail';
    this.prog = 0;
    this.drawMark();
    g.save();
  }
}
