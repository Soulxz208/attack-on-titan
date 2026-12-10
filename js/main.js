/* main — khởi tạo WebGL, vòng lặp 60 FPS, camera (Top-Down / sảnh / đội hình / điện ảnh), đầu vào, sân khấu Gacha 3D. */
G.Input = {
  down: new Set(), pr: new Set(), virt: { x: 0, z: 0 },
  MAP: { KeyJ: 'pass', KeyZ: 'pass', Space: 'jump', ShiftLeft: 'dive', ShiftRight: 'dive', KeyK: 'skill', KeyX: 'skill', KeyP: 'pause', Escape: 'pause',
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' },
  init() {
    addEventListener('keydown', e => {
      const a = this.MAP[e.code]; if (!a) return;
      if (G.App.screen === 'match' && (a !== 'pause' || true)) e.preventDefault();
      if (!this.down.has(a)) this.pr.add(a);
      this.down.add(a);
    });
    addEventListener('keyup', e => { const a = this.MAP[e.code]; if (a) this.down.delete(a); });
    addEventListener('blur', () => this.down.clear());
  },
  press(a) { this.pr.add(a); },
  pressed(a) { return this.pr.has(a); },
  axis() {
    let x = (this.down.has('right') ? 1 : 0) - (this.down.has('left') ? 1 : 0) + this.virt.x;
    let z = (this.down.has('down') ? 1 : 0) - (this.down.has('up') ? 1 : 0) + this.virt.z;
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    return { x, z };
  },
  // camera trực diện (sau lưng đội nhà, nhìn về lưới): lên = tiến về lưới (+x), phải = +z
  worldAxis() { const a = this.axis(); return { x: -a.z, z: a.x }; },
  endFrame() { this.pr.clear(); }
};

/* Khung nhìn: trên điện thoại dựng dọc, xoay cả game 90° để luôn chơi màn ngang. */
G.View = {
  rot: false, w: 1, h: 1,
  update() {
    const coarse = matchMedia('(pointer:coarse)').matches, W = innerWidth, H = innerHeight;
    this.rot = coarse && H > W; this.w = this.rot ? H : W; this.h = this.rot ? W : H;
    const R = document.documentElement;
    R.classList.toggle('rot', this.rot); R.classList.toggle('coarse', coarse);
    R.classList.toggle('narrow', this.w <= 760); R.classList.toggle('compact', this.h <= 560);
    R.style.setProperty('--W', this.w + 'px'); R.style.setProperty('--H', this.h + 'px');
  },
  // toạ độ màn hình → toạ độ trong game
  pt(x, y) { return this.rot ? { x: y, y: innerWidth - x } : { x, y }; }
};
G.View.update();

G.App = {
  screen: 'lobby', paused: false, match: null,
  init() {
    const T = THREE;
    G.SaveManager.load();
    G.AudioManager.enabled = G.SaveManager.data.sound;
    const r = this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    document.getElementById('stage').appendChild(r.domElement);
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(40, 1, 0.1, 200);
    this.camera.position.set(-1, 2, 7);
    this.court = G.Court3DScene(this.scene);
    this.camPos = new T.Vector3(-1, 1.8, 6); this.camLook = new T.Vector3(-3, 1, 1); this.curLook = this.camLook.clone();
    this.shakeAmt = 0; this.cine = null; this.viewShift = 0; this.curShift = 0;
    this.initGacha();
    this.ui = G.UI; this.input = G.Input;
    G.Input.init(); G.UI.init(this);
    this.bindDrag();
    addEventListener('resize', () => this.resize()); this.resize();
    addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    const lockLand = () => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} };
    addEventListener('pointerdown', lockLand, { once: true });
    const unlock = () => { G.AudioManager.init(); };
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
    const q = new URLSearchParams(location.search);
    this.debug = { auto: q.has('autoplay'), fast: q.has('fast') };
    this.setScreen('lobby');
    if (this.debug.auto) setTimeout(() => this.startMatch(), 300);
    this.last = performance.now();
    const loop = now => { requestAnimationFrame(loop); this.frame(Math.min(0.05, (now - this.last) / 1000)); this.last = now; };
    requestAnimationFrame(loop);
    document.getElementById('boot').classList.add('done');
  },
  resize() {
    G.View.update();
    const w = G.View.w, h = G.View.h;
    this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.gCam) { this.gCam.aspect = w / h; this.gCam.updateProjectionMatrix(); }
    this.applyShift();
  },
  applyShift() {
    const w = G.View.w, h = G.View.h;
    if (Math.abs(this.curShift) > 0.001) this.camera.setViewOffset(w, h, -w * this.curShift, 0, w, h); else this.camera.clearViewOffset();
  },

  /* ---------------- Màn hình ---------------- */
  setScreen(name) {
    const prev = this.screen; this.screen = name;
    if (name !== 'lobby' && this.lobbyChar) { this.lobbyChar.dispose(); this.lobbyChar = null; }
    if (name !== 'roster' && this.preview) { this.preview.dispose(); this.preview = null; }
    if (name === 'lobby') this.buildLobby();
    if ((name === 'lobby' || name === 'roster' || name === 'gacha') && this.match) { this.match.dispose(); this.match = null; G.AudioManager.stopCrowd(); }
    this.viewShift = name === 'roster' ? 0.2 : name === 'lobby' ? (G.View.w > 900 ? -0.12 : 0) : 0;
    G.UI.show(name, prev);
  },
  pickCaptain() {
    const L = G.SaveManager.data.lineup;
    return Object.values(L).sort((a, b) => G.RARITY[G.CHAR[b].rarity].rank - G.RARITY[G.CHAR[a].rarity].rank)[0];
  },
  buildLobby() {
    if (this.lobbyChar) this.lobbyChar.dispose();
    const id = this.pickCaptain(), L = G.SaveManager.data.lineup;
    this.lobbyChar = G.Chibi3DBuilder.build(G.CHAR[id], { libero: L.Li === id });
    this.lobbyChar.group.position.set(-3.6, 0, 1.2); this.lobbyChar.group.rotation.y = 0.35;
    this.scene.add(this.lobbyChar.group); this.lobbyT = 0; this.dragRot = 0.35;
    this.court.markers.sel.visible = false;
  },
  showPreview(id) {
    if (this.preview) this.preview.dispose();
    const L = G.SaveManager.data.lineup;
    this.preview = G.Chibi3DBuilder.build(G.CHAR[id], { libero: L.Li === id || G.CHAR[id].pos[0] === 'Li' });
    this.preview.group.position.set(-5.5, 0, 2.5); this.preview.group.rotation.y = 0.2; this.dragRot = 0.2;
    this.scene.add(this.preview.group); this.preview.setExpression('happy'); this.previewT = 0;
    setTimeout(() => this.preview && this.preview.setExpression('normal'), 1400);
  },
  bindDrag() {
    const el = this.renderer.domElement; let dragging = false, lx = 0;
    el.addEventListener('pointerdown', e => { dragging = true; lx = G.View.pt(e.clientX, e.clientY).x; if (this.screen === 'gachaAnim') this.skipGacha(); });
    addEventListener('pointerup', () => dragging = false);
    addEventListener('pointermove', e => {
      if (!dragging) return; const x = G.View.pt(e.clientX, e.clientY).x, dx = x - lx; lx = x;
      this.dragRot = (this.dragRot || 0) + dx * 0.012; this.dragHold = 2.5;
    });
  },

  /* ---------------- Trận đấu ---------------- */
  startMatch() {
    G.AudioManager.init();
    const S = G.SaveManager.data, L = S.lineup;
    const home = { name: 'Đội của bạn', school: G.CHAR[L.S].school === G.CHAR[L.WS].school ? G.CHAR[L.WS].school : 'hoshizora',
      lineup: ['S', 'MB', 'WS', 'Li'].map(slot => ({ id: L[slot], slot, lv: S.owned[L[slot]].lv, star: S.owned[L[slot]].star })) };
    home.school = 'hoshizora';
    const opp = G.RankSystem.opponent();
    if (this.lobbyChar) { this.lobbyChar.dispose(); this.lobbyChar = null; }
    if (this.match) this.match.dispose();
    this.match = new G.Match(this, { home, away: opp, diff: G.RankSystem.diff(), target: this.debug.fast ? 3 : 11, auto: this.debug.auto });
    this.paused = false; this.viewShift = 0;
    this.setScreen('match');
    G.AudioManager.startCrowd();
    G.UI.banner('BẮT ĐẦU TRẬN ĐẤU!', 'win', `${G.esc(opp.name)} • Chạm ${this.match.target} điểm`);
  },
  onMatchEnd(res) {
    const info = G.RankSystem.applyResult(res);
    G.AudioManager.play(res.win ? 'fanfare' : 'whistle');
    setTimeout(() => G.UI.summary(res, info), 1300);
    if (this.debug.auto) setTimeout(() => this.startMatch(), 4000);
  },
  pause(on) { if (this.screen !== 'match') return; this.paused = on; G.UI.pauseMenu(on); },
  cinematic(focus, side, dur) { this.cine = { focus: focus.clone(), side, t: 0, dur: dur || 1 }; },
  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); },

  /* ---------------- Vòng lặp ---------------- */
  frame(dt) {
    const T = THREE, I = G.Input;
    if (this.screen === 'match' && I.pressed('pause')) this.pause(!this.paused);
    if (this.screen === 'gachaAnim') { this.updateGacha(dt); I.endFrame(); return; }
    // camera đích theo màn hình
    if (this.screen === 'lobby' && this.lobbyChar) {
      this.lobbyT += dt;
      const c = this.lobbyChar, ph = Math.floor(this.lobbyT / 3.2) % 4, t = this.lobbyT % 3.2;
      let anim = ['warmup', 'idle', 'ready', 'jump'][ph], jy = 0;
      if (anim === 'jump') { if (t < 0.7) anim = 'ready'; else if (t < 1.5) { const k = (t - 0.7) / 0.8; jy = Math.sin(k * Math.PI) * 0.75; anim = k < 0.55 ? 'spikeWind' : 'spikeHit'; } else anim = 'celebrate'; c.setExpression(t > 1.5 ? 'happy' : 'determined'); }
      else c.setExpression(anim === 'ready' ? 'focus' : 'normal');
      c.animate(dt, anim, 0, { clock: this.lobbyT }); c.group.position.y = jy;
      if (this.dragHold > 0) this.dragHold -= dt; else this.dragRot += (0.35 + Math.sin(this.lobbyT * 0.4) * 0.5 - this.dragRot) * dt * 0.5;
      c.group.rotation.y = this.dragRot;
      const p = c.group.position;
      this.camPos.set(p.x + 0.9, 1.45, p.z + 4.6); this.camLook.set(p.x + 0.1, 0.95, p.z);
    } else if (this.screen === 'roster' && this.preview) {
      this.previewT += dt; const c = this.preview;
      c.animate(dt, Math.floor(this.previewT / 4) % 2 ? 'ready' : 'idle', 0, { clock: this.previewT });
      if (this.dragHold > 0) this.dragHold -= dt; else this.dragRot += dt * 0.5;
      c.group.rotation.y = this.dragRot;
      const p = c.group.position, s = c.h / 1.6;
      this.camPos.set(p.x, 1.1 * s + 0.3, p.z + 3.6 + s); this.camLook.set(p.x, 0.75 * s, p.z);
    } else if (this.screen === 'gacha' || this.screen === 'roster') {
      this.camPos.set(0, 6, 14); this.camLook.set(0, 0.5, 0);
    } else if ((this.screen === 'match' || this.screen === 'summary') && this.match) {
      if (!this.paused) this.match.update(dt);
      const b = this.match.ball.p, aspect = G.View.w / G.View.h, k = Math.max(1, Math.min(1.9, 1.55 / aspect));
      // góc nhìn trực diện: sau lưng đội nhà, nhìn qua lưới sang sân đối thủ
      this.camBZ = (this.camBZ || 0) + (Math.max(-1.6, Math.min(1.6, b.z * 0.3)) - (this.camBZ || 0)) * Math.min(1, dt * 2);
      this.camPos.set(-16.5 - 4 * (k - 1), 12.8 * k, this.camBZ); this.camLook.set(-0.2, 0, this.camBZ * 0.6);
      if (this.screen === 'summary') { this.camPos.set(-6.5, 5.5, 10.5); this.camLook.set(-4.2, 0.6, 0.5); }
    }
    // camera điện ảnh (Tuyệt kỹ / điểm kết thúc set)
    const cam = this.camera;
    let tp = this.camPos.clone(), tl = this.camLook.clone(), rate = this.screen === 'match' ? 6 : 3.5;
    if (this.cine) {
      const c = this.cine; c.t += dt;
      const k = c.t < 0.25 ? c.t / 0.25 : c.t > c.dur ? Math.max(0, 1 - (c.t - c.dur) / 0.5) : 1;
      const cp = c.focus.clone().add(new T.Vector3(-c.side * 2.4, 1.0, 3.2)), cl = c.focus.clone().add(new T.Vector3(0, 0.2, 0));
      tp.lerp(cp, k); tl.lerp(cl, k); rate = 9;
      if (c.t > c.dur + 0.5) this.cine = null;
    }
    cam.position.lerp(tp, Math.min(1, dt * rate)); this.curLook.lerp(tl, Math.min(1, dt * rate));
    if (this.shakeAmt > 0.001) {
      cam.position.add(new T.Vector3((Math.random() - 0.5) * this.shakeAmt, (Math.random() - 0.5) * this.shakeAmt, (Math.random() - 0.5) * this.shakeAmt));
      this.shakeAmt *= Math.pow(0.0005, dt);
    }
    cam.lookAt(this.curLook);
    const ts = this.viewShift; if (Math.abs(ts - this.curShift) > 0.001) { this.curShift += (ts - this.curShift) * Math.min(1, dt * 6); this.applyShift(); }
    this.court.update(dt);
    this.renderer.render(this.scene, cam);
    I.endFrame();
  },

  /* ---------------- Sân khấu Gacha 3D ---------------- */
  initGacha() {
    const T = THREE, s = this.gScene = new T.Scene();
    s.background = new T.Color('#0b0b18'); s.fog = new T.Fog('#0b0b18', 14, 32);
    this.gCam = new T.PerspectiveCamera(42, 1, 0.1, 100);
    s.add(new T.HemisphereLight(0xb8c4ff, 0x201030, 0.7));
    const d = new T.DirectionalLight(0xffffff, 0.9); d.position.set(2, 8, 6); s.add(d);
    this.gLight = new T.PointLight(0xffffff, 0, 14); this.gLight.position.set(0, 3, 5); s.add(this.gLight);
    const fl = new T.Mesh(new T.CircleGeometry(14, 48), new T.MeshStandardMaterial({ color: '#15152a', roughness: 0.25, metalness: 0.3 }));
    fl.rotation.x = -Math.PI / 2; s.add(fl);
    const ped = G.Chibi3DBuilder.mesh(new T.CylinderGeometry(1.1, 1.25, 0.25, 40), G.Chibi3DBuilder.toon('#2a2a48'), s); ped.position.set(0, 0.125, 2.8);
    this.gRing = new T.Mesh(new T.RingGeometry(1.15, 1.4, 48), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false }));
    this.gRing.rotation.x = -Math.PI / 2; this.gRing.position.set(0, 0.27, 2.8); s.add(this.gRing);
    this.gBeam = new T.Mesh(new T.CylinderGeometry(1.0, 1.3, 9, 32, 1, true), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false }));
    this.gBeam.position.set(0, 4.5, 2.8); s.add(this.gBeam);
    // lưới
    const nc = document.createElement('canvas'); nc.width = 512; nc.height = 128; const n = nc.getContext('2d');
    n.strokeStyle = 'rgba(230,230,255,0.9)'; n.lineWidth = 2;
    for (let x = 0; x <= 512; x += 12) { n.beginPath(); n.moveTo(x, 0); n.lineTo(x, 128); n.stroke(); }
    for (let y = 0; y <= 128; y += 12) { n.beginPath(); n.moveTo(0, y); n.lineTo(512, y); n.stroke(); }
    n.fillStyle = '#fff'; n.fillRect(0, 0, 512, 8);
    this.gNetGeo = new T.PlaneGeometry(8, 2, 40, 10);
    this.gNet = new T.Mesh(this.gNetGeo, new T.MeshBasicMaterial({ map: new T.CanvasTexture(nc), transparent: true, side: T.DoubleSide, alphaTest: 0.2 }));
    this.gNet.position.set(0, 2.6, 0.2); s.add(this.gNet); this.gNetBase = Float32Array.from(this.gNetGeo.attributes.position.array);
    // bóng
    this.gBall = new G.Ball(s);
    // hạt
    const NP = 700; this.gp = { n: NP, pos: new Float32Array(NP * 3), col: new Float32Array(NP * 3), v: new Float32Array(NP * 3), l: new Float32Array(NP), i: 0 };
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(this.gp.pos, 3)); geo.setAttribute('color', new T.BufferAttribute(this.gp.col, 3));
    for (let i = 0; i < NP; i++) this.gp.pos[i * 3 + 1] = -99;
    this.gp.geo = geo;
    const pts = new T.Points(geo, new T.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, map: this.court.fx && this.scene.children.find(o => o.isPoints).material.map }));
    pts.frustumCulled = false; s.add(pts);
    // sao nền
    const sg = new T.BufferGeometry(), sp = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i++) { sp[i * 3] = (Math.random() - 0.5) * 60; sp[i * 3 + 1] = Math.random() * 25; sp[i * 3 + 2] = -10 - Math.random() * 20; }
    sg.setAttribute('position', new T.BufferAttribute(sp, 3));
    s.add(new T.Points(sg, new T.PointsMaterial({ color: '#8fa0ff', size: 0.08 })));
  },
  gBurst(pos, color, count, speed) {
    const g = this.gp, base = new THREE.Color(color === 'rainbow' ? '#ffffff' : color);
    for (let k = 0; k < count; k++) {
      const i = g.i; g.i = (g.i + 1) % g.n;
      g.pos.set([pos.x, pos.y, pos.z], i * 3);
      const th = Math.random() * 6.28, ph = Math.acos(Math.random() * 2 - 1), s = speed * (0.3 + Math.random() * 0.8);
      g.v.set([Math.sin(ph) * Math.cos(th) * s, Math.cos(ph) * s + 1.5, Math.sin(ph) * Math.sin(th) * s], i * 3);
      const c = color === 'rainbow' ? new THREE.Color().setHSL(Math.random(), 1, 0.6) : base.clone().offsetHSL(0, 0, Math.random() * 0.2);
      g.col.set([c.r, c.g, c.b], i * 3); g.l[i] = 0.8 + Math.random() * 1.2;
    }
  },
  playGacha(results) {
    G.AudioManager.init();
    this.gRes = results;
    const best = results.reduce((a, r) => G.RARITY[r.char.rarity].rank > G.RARITY[a.char.rarity].rank ? r : a, results[0]);
    this.gBest = best; this.gT = 0; this.gStage = 0; this.gShown = false;
    const col = { R: '#3b82f6', SR: '#a855f7', SSR: '#f5b301', UR: 'rainbow' }[best.char.rarity];
    this.gCol = col;
    if (this.gModel) { this.gModel.dispose(); this.gModel = null; }
    this.gBall.p.set(0, 0.4, -4); this.gBall.v.set(0, 0, 0); this.gBall.mesh.visible = true;
    this.gRing.material.opacity = 0; this.gBeam.material.opacity = 0; this.gLight.intensity = 0;
    this.gCam.position.set(0, 2.6, 11.5); this.gCam.lookAt(0, 2.8, 0); this.gNet.visible = true;
    this.setScreen('gachaAnim');
    G.AudioManager.play('gachaUp');
  },
  skipGacha() { if (this.screen === 'gachaAnim' && this.gT < 1.5) this.gT = 1.5; },
  showGachaModel(id) {
    if (this.gModel) this.gModel.dispose();
    const c = G.CHAR[id];
    this.gModel = G.Chibi3DBuilder.build(c, { libero: c.pos[0] === 'Li' });
    this.gModel.group.position.set(0, 0.25, 2.8); this.gModel.group.scale.setScalar(0.01); this.dragRot = 0; this.dragHold = 0;
    this.gScene.add(this.gModel.group); this.gModelT = 0; this.gModel.setExpression('happy');
    const col = { R: '#3b82f6', SR: '#a855f7', SSR: '#f5b301', UR: '#ff3d6e' }[c.rarity];
    this.gRing.material.color.set(col); this.gBeam.material.color.set(col); this.gLight.color.set(col);
  },
  updateGacha(dt) {
    const T = THREE, b = this.gBall; this.gT += dt; const t = this.gT;
    if (t < 0.9) { // bay lên
      const k = t / 0.9, e = 1 - (1 - k) * (1 - k);
      b.p.set(Math.sin(k * 3) * 0.3, 0.4 + e * 5.2, -4 + e * 3); b.mesh.position.copy(b.p);
      b.mesh.rotation.x += dt * 12;
      if (Math.random() < 0.6) this.gBurst(b.p, t > 0.55 && this.gCol !== '#3b82f6' ? this.gCol : '#9fb4ff', 2, 0.6);
    } else if (t < 1.15) { // đập xuyên lưới
      if (this.gStage === 0) { this.gStage = 1; G.AudioManager.play('spike', 1); this.gBurst(b.p, '#ffffff', 30, 4); }
      const k = (t - 0.9) / 0.25;
      b.p.set(0, 5.6 - k * 4.4, -1 + k * 3.8); b.mesh.position.copy(b.p);
      if (this.gStage === 1 && b.p.z > 0.2) { this.gStage = 2; this.gNetHit = 0; }
    } else if (this.gStage < 3) { // nổ
      this.gStage = 3; b.mesh.visible = false;
      const pos = new T.Vector3(0, 1.0, 2.8), big = G.RARITY[this.gBest.char.rarity].rank;
      this.gBurst(pos, this.gCol, 160 + big * 120, 5 + big * 2.5);
      this.gBurst(pos, '#ffffff', 60, 3);
      G.AudioManager.play('gachaBoom', big / 3);
      G.UI.flash(this.gCol === 'rainbow' ? '#fff' : this.gCol);
      this.showGachaModel(this.gBest.char.id);
    }
    // rung lưới
    if (this.gNetHit !== undefined && this.gNetHit < 1.2) {
      this.gNetHit += dt; const p = this.gNetGeo.attributes.position.array, base = this.gNetBase;
      for (let i = 0; i < p.length; i += 3) { const dd = base[i] ** 2 + (base[i + 1] + 0.3) ** 2; p[i + 2] = Math.exp(-dd / 1.5) * Math.sin(this.gNetHit * 30) * Math.exp(-this.gNetHit * 3.5) * 0.6; }
      this.gNetGeo.attributes.position.needsUpdate = true;
    }
    // mô hình xuất hiện
    if (this.gModel) {
      this.gModelT += dt; const k = Math.min(1, this.gModelT / 0.6);
      const sc = k < 1 ? 1 + Math.sin(k * Math.PI) * 0.25 : 1; this.gModel.group.scale.setScalar(Math.max(0.01, k * sc));
      if (this.dragHold > 0) this.dragHold -= dt; else this.dragRot = (this.dragRot || 0) + dt * 0.8;
      this.gModel.group.rotation.y = this.dragRot;
      this.gModel.animate(dt, this.gModelT < 2 ? 'celebrate' : 'idle', 0, { clock: this.gModelT });
      if (this.gModelT > 2) this.gModel.setExpression('normal');
      this.gRing.material.opacity = Math.min(0.9, this.gModelT) * (0.7 + Math.sin(this.gT * 5) * 0.3);
      this.gBeam.material.opacity = Math.min(0.22, this.gModelT * 0.3); this.gLight.intensity = Math.min(0.7, this.gModelT);
      if (this.gCol === 'rainbow') { const c = new T.Color().setHSL((this.gT * 0.3) % 1, 1, 0.6); this.gRing.material.color.copy(c); this.gBeam.material.color.copy(c); }
      if (Math.random() < dt * 20) this.gBurst(new T.Vector3((Math.random() - 0.5) * 2.4, 0.3, 2.8 + (Math.random() - 0.5) * 2), this.gCol, 1, 1.2);
      this.gCam.position.lerp(new T.Vector3(0, 2.0, 8.4), Math.min(1, dt * 2)); this.gCam.lookAt(0, 0.45, 2.8);
      if (!this.gShown && this.gModelT > 0.7) { this.gShown = true; G.UI.gachaResults(this.gRes); }
    }
    // hạt
    const g = this.gp;
    for (let i = 0; i < g.n; i++) {
      if (g.l[i] <= 0) continue; g.l[i] -= dt;
      if (g.l[i] <= 0) { g.pos[i * 3 + 1] = -99; continue; }
      g.v[i * 3 + 1] -= 3 * dt;
      for (let a = 0; a < 3; a++) g.pos[i * 3 + a] += g.v[i * 3 + a] * dt;
      if (g.pos[i * 3 + 1] < 0.02) { g.pos[i * 3 + 1] = 0.02; g.v[i * 3 + 1] *= -0.4; }
    }
    g.geo.attributes.position.needsUpdate = true; g.geo.attributes.color.needsUpdate = true;
    this.renderer.render(this.gScene, this.gCam);
  },
  closeGacha() {
    if (this.gModel) { this.gModel.dispose(); this.gModel = null; }
    this.setScreen('gacha');
  }
};

addEventListener('DOMContentLoaded', () => {
  if (!window.THREE) { document.getElementById('boot').innerHTML = '<p>Không tải được Three.js. Hãy kiểm tra kết nối mạng rồi tải lại trang.</p>'; return; }
  try { G.App.init(); } catch (e) { console.error(e); document.getElementById('boot').innerHTML = '<p>Trình duyệt không hỗ trợ WebGL.</p>'; }
});
