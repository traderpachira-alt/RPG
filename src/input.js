// Mobil (iki başparmak) + PC (klavye/fare) girişleri.
// Sol el: sanal joystick (hareket). Sağ el: sürükleyerek kamera + aksiyon tuşları.

export class Input {
  constructor() {
    this.move = { x: 0, y: 0 };      // -1..1, y ileri
    this.camDelta = { x: 0, y: 0 };  // birikmiş kamera dönüşü (piksel)
    this.held = new Set();           // basılı tutulan aksiyonlar (attack)
    this.pressed = new Set();        // bu karede tetiklenen aksiyonlar
    this.keys = new Set();
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

    this.joy = { id: null, ox: 0, oy: 0 };
    this.cam = { id: null, x: 0, y: 0 };
    this.joyBase = document.getElementById('joyBase');
    this.joyKnob = document.getElementById('joyKnob');
    this.joyHome = null;

    this.#setupJoystick();
    this.#setupCamZone();
    this.#setupButtons();
    this.#setupKeyboard();
  }

  #setupJoystick() {
    const zone = document.getElementById('joyZone');
    const R = 55;
    zone.addEventListener('pointerdown', (e) => {
      if (this.joy.id !== null || e.pointerType === 'mouse') return;
      e.preventDefault();
      try { zone.setPointerCapture(e.pointerId); } catch { /* yok say */ }
      this.joy.id = e.pointerId;
      // Joystick parmağın değdiği yere gelir (dinamik joystick)
      const rect = zone.getBoundingClientRect();
      this.joy.ox = e.clientX; this.joy.oy = e.clientY;
      this.joyBase.style.left = (e.clientX - rect.left - 65) + 'px';
      this.joyBase.style.bottom = (rect.bottom - e.clientY - 65) + 'px';
      this.joyBase.classList.add('active');
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joy.id) return;
      let dx = e.clientX - this.joy.ox, dy = e.clientY - this.joy.oy;
      let len = Math.hypot(dx, dy);
      // parmak halkanın çok dışına çıkarsa joystick merkezi parmağı izler (yön kaybolmaz)
      if (len > R * 1.35) {
        const k = (len - R) / len;
        this.joy.ox += dx * k; this.joy.oy += dy * k;
        dx -= dx * k; dy -= dy * k; len = R;
        const rect = this.joyBase.parentElement.getBoundingClientRect();
        this.joyBase.style.left = (this.joy.ox - rect.left - 65) + 'px';
        this.joyBase.style.bottom = (rect.bottom - this.joy.oy - 65) + 'px';
      }
      if (len > R) { dx *= R / len; dy *= R / len; }
      this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      const dead = 6;
      const k = len < dead ? 0 : 1 / R;
      this.move.x = dx * k; this.move.y = -dy * k;
    });
    const end = (e) => {
      if (e.pointerId !== this.joy.id) return;
      this.joy.id = null;
      this.move.x = this.move.y = 0;
      this.joyKnob.style.transform = '';
      this.joyBase.classList.remove('active');
      this.joyBase.style.left = ''; this.joyBase.style.bottom = '';
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  #setupCamZone() {
    const zone = document.getElementById('camZone');
    // Mobilde sağ yarı, PC'de tüm ekran (sol tık sürükle) kamera döndürür
    const start = (e) => {
      if (this.cam.id !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      this.cam.id = e.pointerId; this.cam.x = e.clientX; this.cam.y = e.clientY;
      this.cam.moved = 0; this.cam.t = performance.now();
      try { e.target.setPointerCapture?.(e.pointerId); } catch { /* yok say */ }
    };
    const move = (e) => {
      if (e.pointerId !== this.cam.id) return;
      const dx = e.clientX - this.cam.x, dy = e.clientY - this.cam.y;
      this.camDelta.x += dx; this.camDelta.y += dy;
      this.cam.moved += Math.abs(dx) + Math.abs(dy);
      this.cam.x = e.clientX; this.cam.y = e.clientY;
    };
    const end = (e) => {
      if (e.pointerId !== this.cam.id) return;
      // PC'de kısa tık = saldırı
      if (e.pointerType === 'mouse' && this.cam.moved < 6 && performance.now() - this.cam.t < 300) this.pressed.add('attack');
      this.cam.id = null;
    };
    zone.addEventListener('pointerdown', start);
    zone.addEventListener('pointermove', move);
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    // Fare için joystick bölgesi de kamera sürükler
    const jz = document.getElementById('joyZone');
    jz.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') start(e); });
    jz.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') move(e); });
    jz.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') end(e); });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  #setupButtons() {
    const map = { btnMount: 'mount', btnAttack: 'attack', btnPotion: 'potion', btnBag: 'bag', btnAlly: 'ally', btnSummon: 'summon',
      btnShield: 'shield', btnNova: 'nova', btnDrain: 'drain', btnGiant: 'giant', btnInteract: 'interact' };
    // Basılı tutunca bilgi kartı açılan tuşlar. deferred: kısa dokunuşta BIRAKINCA kullanılır
    // (uzun basışta yalnızca kart gösterilir, yetenek harcanmaz). Diğerleri basınca hemen çalışır.
    const deferred = new Set(['summon', 'shield', 'nova', 'drain', 'giant', 'ally']);
    const tipped = new Set([...deferred, 'potion']);
    const HOLD = 380;
    for (const [id, action] of Object.entries(map)) {
      const el = document.getElementById(id);
      let timer = null, tip = false;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        try { el.setPointerCapture(e.pointerId); } catch { /* bazı tarayıcılar reddedebilir */ }
        el.classList.add('pressed');
        navigator.vibrate?.(6);
        tip = false;
        if (tipped.has(action)) timer = setTimeout(() => { tip = true; this.onHoldTip?.(action, el); navigator.vibrate?.(12); }, HOLD);
        if (deferred.has(action)) return;
        this.pressed.add(action);
        this.held.add(action);
      });
      const up = (e) => {
        el.classList.remove('pressed'); this.held.delete(action);
        clearTimeout(timer);
        if (tip) { tip = false; this.onHoldEnd?.(); return; }
        if (deferred.has(action) && e.type === 'pointerup') this.pressed.add(action);
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    }
  }

  #setupKeyboard() {
    const bind = { Space: 'attack', KeyE: 'interact', KeyQ: 'potion', KeyI: 'bag', KeyB: 'bag', Tab: 'bag', KeyZ: 'ally', KeyX: 'ally', KeyR: 'summon', KeyF: 'summon',
      KeyM: 'map', KeyG: 'autowalk', KeyH: 'mount', KeyC: 'char', Digit1: 'shield', Digit2: 'nova', Digit3: 'drain', Digit4: 'giant' };
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.target.tagName === 'INPUT') return;
      this.keys.add(e.code);
      const a = bind[e.code];
      if (a) { e.preventDefault(); this.pressed.add(a); this.held.add(a); }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      const a = bind[e.code];
      if (a) this.held.delete(a);
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.held.clear(); });
  }

  /** Hareket vektörü (joystick veya WASD) */
  getMove() {
    let x = this.move.x, y = this.move.y;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  consumeCam() {
    const d = { x: this.camDelta.x, y: this.camDelta.y };
    this.camDelta.x = this.camDelta.y = 0;
    return d;
  }

  endFrame() { this.pressed.clear(); }
}
