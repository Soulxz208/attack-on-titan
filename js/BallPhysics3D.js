/* BallPhysics3D — bóng chuyền 3D: quỹ đạo parabol (x,y,z), xoáy (topspin = rơi nhanh, float = lắc ngang),
   va chạm lưới (rung lưới / bóng chạm mép lưới), nảy sàn, dự đoán điểm rơi. */
G.Ball = class {
  constructor(scene) {
    const T = THREE;
    this.R = 0.16; this.g = 9.8;
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#f6f6f2'; x.fillRect(0, 0, 512, 256);
    const cols = ['#f5c400', '#1f4fd1', '#f6f6f2'];
    for (let i = 0; i < 6; i++) {
      x.fillStyle = cols[i % 3]; x.beginPath();
      for (let u = 0; u <= 512; u += 8) { const y = 20 + i * 40 + Math.sin(u / 512 * Math.PI * 4) * 18; u === 0 ? x.moveTo(u, y) : x.lineTo(u, y); }
      for (let u = 512; u >= 0; u -= 8) { const y = 20 + i * 40 + 34 + Math.sin(u / 512 * Math.PI * 4) * 18; x.lineTo(u, y); }
      x.fill();
    }
    x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 2;
    for (let i = 0; i < 7; i++) { x.beginPath(); for (let u = 0; u <= 512; u += 8) { const y = 20 + i * 40 + Math.sin(u / 512 * Math.PI * 4) * 18; u === 0 ? x.moveTo(u, y) : x.lineTo(u, y); } x.stroke(); }
    this.mesh = new T.Mesh(new T.SphereGeometry(this.R, 28, 20), new T.MeshToonMaterial({ map: new T.CanvasTexture(c), gradientMap: G.Chibi3DBuilder.gradient() }));
    this.mesh.castShadow = true; G.Chibi3DBuilder.outline(this.mesh, 0.012);
    scene.add(this.mesh);
    this.p = new T.Vector3(0, 1, 0); this.v = new T.Vector3();
    this.spin = 0; this.float = 0; this.fp = 0; this.ft = 0; this.held = null; this.live = false;
    this._a = new T.Vector3(); this.speed = 0;
  }
  acc(out, ft) {
    out.set(0, -this.g - this.spin * 7, 0);
    if (this.float) { out.z += Math.sin(this.fp + ft * 9) * this.float * 3.2; out.x += Math.cos(this.fp * 1.3 + ft * 7) * this.float * 0.8; }
    return out;
  }
  /* Bắn bóng tới `target` sau `time` giây. */
  launchTo(target, time, opt) {
    opt = opt || {};
    this.spin = opt.spin || 0; this.float = opt.float || 0; this.fp = Math.random() * 6.28; this.ft = 0;
    const ay = -this.g - this.spin * 7;
    this.v.set((target.x - this.p.x) / time, (target.y - this.p.y - 0.5 * ay * time * time) / time, (target.z - this.p.z) / time);
    this.held = null; this.live = true;
  }
  /* Bước mô phỏng, trả về danh sách sự kiện */
  step(dt, events) {
    const C = G.COURT, n = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.acc(this._a, this.ft);
      this.v.addScaledVector(this._a, h); this.v.multiplyScalar(1 - 0.04 * h);
      const x0 = this.p.x;
      this.p.addScaledVector(this.v, h); this.ft += h;
      const x1 = this.p.x;
      if ((x0 < 0) !== (x1 < 0) && this.live) {
        const y = this.p.y, z = this.p.z;
        if (Math.abs(z) < C.POST_Z && y < C.NET_TOP + this.R * 0.6 && y > C.NET_BOT - this.R) {
          if (y > C.NET_TOP - 0.05 && Math.abs(this.v.x) > 2) { // chạm mép lưới rồi vẫn qua
            this.v.x *= 0.45; this.v.y = Math.abs(this.v.y) * 0.25 + 1.2; this.spin = 0; this.float = 0;
            events.push({ type: 'tape', z, y }); events.push({ type: 'cross', side: Math.sign(x1) || 1 });
          } else {
            this.p.x = (x0 < 0 ? -1 : 1) * (this.R + 0.02);
            const sp = Math.abs(this.v.x);
            this.v.x = -this.v.x * 0.15; this.v.y = Math.min(this.v.y, 0) * 0.3; this.v.z *= 0.5; this.spin = 0; this.float = 0;
            events.push({ type: 'net', z, y, sp });
          }
        } else events.push({ type: 'cross', side: Math.sign(x1) || 1 });
      }
      if (this.p.y <= this.R) {
        this.p.y = this.R;
        if (this.v.y < 0) {
          if (this.live) events.push({ type: 'floor', pos: this.p.clone(), sp: this.v.length() });
          this.live = false;
          this.v.y = -this.v.y * 0.55; this.v.x *= 0.72; this.v.z *= 0.72; this.spin = 0; this.float = 0;
          if (Math.abs(this.v.y) < 0.4) this.v.y = 0;
        }
      }
    }
    this.speed = this.v.length();
    const ax = new THREE.Vector3(this.v.z, 0, -this.v.x); const s = ax.length();
    if (s > 0.01) this.mesh.rotateOnWorldAxis(ax.normalize(), -s * dt / this.R * 0.6 * (1 + this.spin));
    this.mesh.position.copy(this.p);
  }
  /* Dự đoán lần đầu bóng đi xuống qua độ cao y (ước lượng va chạm lưới đơn giản). */
  predict(y, maxT) {
    const C = G.COURT, p = this.p.clone(), v = this.v.clone(), a = new THREE.Vector3(), h = 1 / 120;
    let ft = this.ft, t = 0; maxT = maxT || 5;
    while (t < maxT) {
      this.acc(a, ft);
      v.addScaledVector(a, h); v.multiplyScalar(1 - 0.04 * h);
      const x0 = p.x; p.addScaledVector(v, h); ft += h; t += h;
      if ((x0 < 0) !== (p.x < 0) && Math.abs(p.z) < C.POST_Z && p.y < C.NET_TOP - 0.05 && p.y > C.NET_BOT - this.R) {
        p.x = (x0 < 0 ? -1 : 1) * (this.R + 0.02); v.x = -v.x * 0.15; v.y = Math.min(v.y, 0) * 0.3; v.z *= 0.5;
      }
      if (v.y < 0 && p.y <= y) return { pos: p, t };
      if (p.y <= this.R) return { pos: p, t, ground: true };
    }
    return { pos: p, t };
  }
  /* độ cao khi bóng đi qua mặt phẳng lưới (null nếu không qua) */
  heightAtNet() {
    const p = this.p.clone(), v = this.v.clone(), a = new THREE.Vector3(), h = 1 / 120; let ft = this.ft;
    for (let t = 0; t < 4; t += h) {
      this.acc(a, ft); v.addScaledVector(a, h); v.multiplyScalar(1 - 0.04 * h);
      const x0 = p.x; p.addScaledVector(v, h); ft += h;
      if ((x0 < 0) !== (p.x < 0)) return p.y;
      if (p.y < 0) return null;
    }
    return null;
  }
};
