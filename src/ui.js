import * as THREE from 'three';
import { ITEMS, ZONES, MONSTERS, CAPTURE, PLAYER, WORLD_SIZE } from './config.js';
import { INV_SLOTS } from './inventory.js';

const $ = (id) => document.getElementById(id);
const v = new THREE.Vector3();

export class UI {
  constructor(camera, icons, portraits) {
    this.camera = camera;
    this.icons = icons;
    this.portraits = portraits;
    this.overlay = $('overlays');
    this.bars = new Map(); // entity -> element
    this.sel = -1;
    this.mm = $('minimap').getContext('2d');
    this.allyKey = '';
    $('invClose').addEventListener('click', () => this.toggleInventory(false));
  }

  log(text, cls = '') {
    const el = document.createElement('div');
    el.textContent = text; el.className = cls;
    const log = $('log');
    log.prepend(el);
    while (log.children.length > 4) log.lastChild.remove();
    setTimeout(() => el.remove(), 3000);
  }

  floatText(pos, text, cls, height = 2) {
    v.set(pos.x, pos.y + height, pos.z).project(this.camera);
    if (v.z > 1) return;
    const el = document.createElement('div');
    el.className = 'dmg ' + cls;
    el.textContent = text;
    el.style.left = ((v.x * 0.5 + 0.5) * innerWidth + (Math.random() - 0.5) * 30) + 'px';
    el.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
    this.overlay.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  /** Yaratıkların üstündeki can barları */
  updateBars(monsters, player) {
    const seen = new Set();
    for (const m of monsters) {
      if (m.dead) continue;
      const d = m.pos.distanceTo(player.pos);
      const show = d < 22 && (m.team === 'ally' || m.state !== 'idle' || m.hp < m.maxHp || m === player.target || d < 9);
      if (!show) continue;
      v.set(m.pos.x, m.pos.y + m.def.size * 0.9 + (m.def.fly || 0) + 0.4, m.pos.z).project(this.camera);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) continue;
      let el = this.bars.get(m);
      if (!el) {
        el = document.createElement('div');
        el.className = 'mbar';
        el.innerHTML = '<div class="lbl"></div><div class="bar hp enemy"><div></div></div>';
        this.overlay.appendChild(el);
        this.bars.set(m, el);
        el._fill = el.querySelector('.bar > div');
        el._lbl = el.querySelector('.lbl');
        el._bar = el.querySelector('.bar');
      }
      seen.add(m);
      el.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px';
      el.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
      el._fill.style.width = (m.hpRatio * 100) + '%';
      const ally = m.team === 'ally';
      if (el._ally !== ally) {
        el._ally = ally;
        el.classList.toggle('ally', ally);
        el._bar.className = 'bar ' + (ally ? 'ally-hp' : 'hp enemy');
      }
      el._lbl.textContent = m.displayName;
      el.classList.toggle('capturable', !ally && m.hpRatio <= CAPTURE.threshold);
    }
    for (const [m, el] of this.bars) if (!seen.has(m)) { el.remove(); this.bars.delete(m); }
  }

  updateHud(game) {
    const p = game.player, inv = game.inventory;
    $('plHp').style.width = (p.hp / p.maxHp * 100) + '%';
    $('plHpTxt').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    $('plXp').style.width = (p.xp / p.xpNext * 100) + '%';
    $('plLevel').textContent = 'Sv.' + p.level;
    $('goldTxt').textContent = inv.gold;
    $('stoneCount').textContent = inv.count('stone');
    $('potionCount').textContent = inv.count('potion');

    // Hedef çerçevesi + yakalama bilgisi
    const t = p.target;
    const tf = $('targetFrame');
    if (t && !t.dead && t.team === 'enemy') {
      tf.classList.remove('hidden');
      $('tgName').textContent = t.displayName;
      $('tgHp').style.width = (t.hpRatio * 100) + '%';
      const ch = game.captureChance(t);
      $('tgCapture').textContent = t.hpRatio <= CAPTURE.threshold
        ? `Yakalanabilir! Şans %${Math.round(ch * 100)}`
        : `Yakalamak için canı %${CAPTURE.threshold * 100} altına düşür`;
    } else tf.classList.add('hidden');

    const capBtn = $('btnCapture');
    const canCap = game.capturableTarget() && inv.count('stone') > 0;
    capBtn.classList.toggle('ready', !!canCap);
    capBtn.classList.toggle('disabled', !canCap);

    // Bekleme süresi göstergeleri
    const cd = (id, rem, total) => {
      const el = $(id).querySelector('.cd');
      el.style.transform = `scaleY(${Math.max(0, rem / total)})`;
    };
    cd('btnRoll', p.rollCd, PLAYER.rollCd);
    cd('btnPotion', p.potionCd, PLAYER.potionCd);
    cd('btnCapture', p.captureCd, PLAYER.captureCd);

    // Dost listesi
    const key = game.allies.map((a) => a.type + a.level).join(',');
    const box = $('allies');
    if (key !== this.allyKey) {
      this.allyKey = key;
      box.innerHTML = game.allies.map((a) => `<div class="ally"><img src="${this.portraits[a.type]}"><div><div>${a.def.name}</div></div><div class="bar ally-hp"><div></div></div></div>`).join('');
    }
    game.allies.forEach((a, i) => {
      const f = box.children[i]?.querySelector('.bar > div');
      if (f) f.style.width = (a.hpRatio * 100) + '%';
    });

    $('quest').innerHTML = game.questText();
  }

  drawMinimap(game) {
    const ctx = this.mm, W = 140, R = W / 2;
    const p = game.player.pos;
    const scale = R / 45; // 45 m yarıçap görünür
    ctx.clearRect(0, 0, W, W);
    ctx.save();
    ctx.beginPath(); ctx.arc(R, R, R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(30,50,25,.75)'; ctx.fillRect(0, 0, W, W);
    // Kamera yönüne göre döndür (yukarı = kameranın baktığı yön)
    ctx.translate(R, R);
    ctx.rotate(game.camYaw);
    const P = (x, z) => [(x - p.x) * scale, (z - p.z) * scale];
    // sınır
    const h = WORLD_SIZE / 2;
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2;
    const [bx, by] = P(-h, -h); ctx.strokeRect(bx, by, WORLD_SIZE * scale, WORLD_SIZE * scale);
    for (const z of ZONES) {
      const [x, y] = P(z.x, z.z);
      ctx.fillStyle = 'rgba(200,80,60,.25)';
      ctx.beginPath(); ctx.arc(x, y, z.r * scale, 0, Math.PI * 2); ctx.fill();
    }
    const [cx, cy] = P(0, 0);
    ctx.fillStyle = '#e6c27a'; ctx.fillRect(cx - 3, cy - 3, 6, 6);
    for (const pk of game.pickups) {
      const [x, y] = P(pk.pos.x, pk.pos.z);
      ctx.fillStyle = pk.id === 'stone' ? '#6fd8ff' : '#ffe28a';
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
    for (const m of game.monsters) {
      if (m.dead) continue;
      const [x, y] = P(m.pos.x, m.pos.z);
      ctx.fillStyle = m.team === 'ally' ? '#5fff8a' : (m.state === 'chase' ? '#ff4a3a' : '#c8564a');
      ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // oyuncu oku
    ctx.save();
    ctx.translate(R, R);
    ctx.rotate(game.camYaw - game.player.root.rotation.y + Math.PI);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4, 5); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  /* ---------- Envanter paneli ---------- */
  toggleInventory(force) {
    const el = $('inventory');
    const open = force ?? el.classList.contains('hidden');
    el.classList.toggle('hidden', !open);
    this.invOpen = open;
    if (open) this.renderInventory(this.game);
  }

  renderInventory(game) {
    if (!this.invOpen) return;
    const inv = game.inventory;
    const grid = $('invGrid');
    grid.innerHTML = '';
    for (let i = 0; i < INV_SLOTS; i++) {
      const s = inv.slots[i];
      const el = document.createElement('div');
      el.className = 'slot' + (i === this.sel ? ' sel' : '');
      if (s) el.innerHTML = `<img src="${this.icons[s.id]}"><span class="qty">${s.qty > 1 ? s.qty : ''}</span>`;
      el.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.sel = i; this.renderInventory(game); });
      grid.appendChild(el);
    }
    const info = $('invInfo');
    const s = inv.slots[this.sel];
    if (s) {
      const def = ITEMS[s.id];
      info.innerHTML = `<h4>${def.name}</h4><div>${def.desc}</div><div style="opacity:.7;margin-top:4px">Adet: ${s.qty}</div>` +
        (def.usable ? '<button id="invUse">Kullan</button>' : '');
      $('invUse')?.addEventListener('click', () => { game.useItem(s.id); });
    } else {
      info.innerHTML = `<h4>Altın: ${inv.gold}</h4>Bir eşyaya dokun.<br><br><b>Dostlar:</b> ${game.allies.length}/${PLAYER.maxAllies}<br>` +
        game.allies.map((a) => `${MONSTERS[a.type].name} (${Math.ceil(a.hp)}/${a.maxHp})`).join('<br>');
    }
  }
}
