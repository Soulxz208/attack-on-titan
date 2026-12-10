/* Chibi3DBuilder — dựng nhân vật 3D Chibi tỉ lệ 1:2.2 hoàn toàn bằng code (procedural).
   - Toon shading (MeshToonMaterial + gradient 3 bậc) + viền anime (inverted hull).
   - Khuôn mặt vẽ bằng Canvas texture, đổi biểu cảm theo trạng thái.
   - Rig khớp: hông / thân / đầu / tay / chân, hoạt ảnh thủ tục.
   Để thay bằng model .glb: trả về object có cùng API { group, setExpression, animate, dispose }. */
G.Chibi3DBuilder = (function () {
  const T = THREE;
  let grad = null, outlineMat = null;
  const matCache = {};

  function gradient() {
    if (grad) return grad;
    const d = new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255]);
    grad = new T.DataTexture(d, 3, 1, T.RGBAFormat);
    grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true;
    return grad;
  }
  function toon(color, extra) {
    const key = color + (extra ? JSON.stringify(extra) : '');
    if (matCache[key]) return matCache[key];
    const m = new T.MeshToonMaterial(Object.assign({ color: new T.Color(color), gradientMap: gradient() }, extra || {}));
    m.userData.shared = true; matCache[key] = m; return m;
  }
  function olMat() {
    if (!outlineMat) { outlineMat = new T.MeshBasicMaterial({ color: 0x14101a, side: T.BackSide }); outlineMat.userData.shared = true; }
    return outlineMat;
  }
  function outline(mesh, thick) {
    const g = mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    const r = Math.max(0.01, g.boundingSphere.radius);
    const o = new T.Mesh(g, olMat()); o.scale.setScalar(1 + (thick || 0.018) / r); o.userData.outline = true;
    mesh.add(o); return o;
  }
  function mesh(geo, mat, parent, opt) {
    const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = false;
    if (!opt || opt.outline !== false) outline(m, opt && opt.thick);
    if (parent) parent.add(m); return m;
  }
  function rng(seedStr) {
    let s = 0; for (let i = 0; i < seedStr.length; i++) s = (s * 31 + seedStr.charCodeAt(i)) >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function shade(hex, k) { const c = new T.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }

  /* ---------------- Khuôn mặt ---------------- */
  function drawFace(ctx, ch, expr, blink) {
    const W = 512, H = 256, cx = 128, ey = 146;
    ctx.fillStyle = ch.skin; ctx.fillRect(0, 0, W, H);
    // cằm hơi tối để tạo khối
    const gr = ctx.createLinearGradient(0, 200, 0, 256); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(120,60,40,0.18)');
    ctx.fillStyle = gr; ctx.fillRect(0, 200, W, 56);
    if (ch.beard) { ctx.fillStyle = 'rgba(60,40,25,0.45)'; ctx.beginPath(); ctx.ellipse(cx, 212, 26, 13, 0, 0, Math.PI * 2); ctx.fill(); }
    // má hồng
    ctx.fillStyle = 'rgba(255,120,130,0.33)';
    [-1, 1].forEach(s => { ctx.beginPath(); ctx.ellipse(cx + s * 50, 178, 13, 7, 0, 0, Math.PI * 2); ctx.fill(); });

    const st = ch.eyeStyle || 'default';
    let open = 1, lidIn = 0, lidOut = 0, brow = 0, browY = 0, iris = 0.78, pupil = 0.42, closedHappy = false;
    if (st === 'sharp') { open = 0.82; lidIn = 7; lidOut = -2; iris = 0.7; }
    if (st === 'sleepy') { lidIn = 11; lidOut = 11; }
    if (st === 'gentle') { lidOut = 7; lidIn = -1; }
    if (st === 'fierce') { open = 0.85; lidIn = 8; iris = 0.55; pupil = 0.3; }
    if (st === 'cat') { lidOut = -4; lidIn = 4; }
    if (st === 'round') { open = 1.08; iris = 0.82; }
    if (expr === 'focus') { lidIn += 6; lidOut += 5; brow = 0.25; }
    if (expr === 'determined') { lidIn += 9; lidOut += 1; brow = 0.42; open *= 0.95; }
    if (expr === 'surprised') { open *= 1.12; lidIn = -3; lidOut = -3; iris = 0.55; pupil = 0.25; brow = -0.35; browY = -8; }
    if (expr === 'sad') { lidOut += 8; lidIn -= 2; brow = -0.4; }
    if (expr === 'happy') closedHappy = true;
    const w = 21, h = 27 * open, sep = 33;
    [-1, 1].forEach(side => {
      const x = cx + side * sep, inner = x - side * w, outer = x + side * w;
      if (blink || closedHappy) {
        ctx.strokeStyle = '#1b1220'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
        if (closedHappy) { ctx.moveTo(inner, ey + 6); ctx.quadraticCurveTo(x, ey - 16, outer, ey + 6); }
        else { ctx.moveTo(inner, ey + 4); ctx.quadraticCurveTo(x, ey + 10, outer, ey + 4); }
        ctx.stroke();
      } else {
        ctx.save();
        ctx.beginPath(); ctx.ellipse(x, ey, w, h, 0, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.clip();
        const ig = ctx.createLinearGradient(0, ey - h, 0, ey + h);
        ig.addColorStop(0, shade(ch.eye, 0.45)); ig.addColorStop(0.55, ch.eye); ig.addColorStop(1, shade(ch.eye, 1.6));
        ctx.fillStyle = ig; ctx.beginPath(); ctx.ellipse(x, ey + 3, w * iris, h * 0.86, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#120a14'; ctx.beginPath();
        if (st === 'cat' && expr !== 'surprised') ctx.ellipse(x, ey + 4, w * 0.14, h * 0.52, 0, 0, Math.PI * 2);
        else ctx.ellipse(x, ey + 5, w * pupil, h * pupil, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - 6, ey - 8, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 6, ey + 9, 2.8, 0, Math.PI * 2); ctx.fill();
        // mí trên che theo góc
        const yIn = ey - h + lidIn, yOut = ey - h + lidOut;
        ctx.fillStyle = ch.skin; ctx.beginPath();
        ctx.moveTo(inner - side * 4, ey - h - 30); ctx.lineTo(inner - side * 4, yIn); ctx.lineTo(outer + side * 4, yOut); ctx.lineTo(outer + side * 4, ey - h - 30); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#1b1220'; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(inner, Math.max(yIn, ey - h * 0.85 + lidIn * 0.6)); ctx.lineTo(outer + side * 3, yOut - 1); ctx.stroke();
        ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(outer + side * 2, yOut); ctx.lineTo(outer + side * 9, yOut - 6); ctx.stroke(); // lông mi
        ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, ey + 1, w * 0.85, h * 0.95, 0, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
      }
      // lông mày
      ctx.strokeStyle = shade(ch.hair.style === 'bald' ? '#3a2a1a' : ch.hair.c, 0.55); ctx.lineWidth = 5;
      const by = ey - 42 + browY;
      ctx.beginPath(); ctx.moveTo(x - side * 18, by + brow * 22); ctx.lineTo(x + side * 18, by - brow * 6); ctx.stroke();
    });
    // miệng
    const my = 188; ctx.strokeStyle = '#4a1d1d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    if (expr === 'happy') {
      ctx.moveTo(cx - 20, my - 4); ctx.quadraticCurveTo(cx, my + 28, cx + 20, my - 4); ctx.closePath();
      ctx.fillStyle = '#7a1f2a'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff7b8a'; ctx.beginPath(); ctx.ellipse(cx, my + 10, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (expr === 'determined') {
      ctx.moveTo(cx - 16, my - 4); ctx.lineTo(cx + 16, my - 4); ctx.lineTo(cx + 10, my + 12); ctx.lineTo(cx - 10, my + 12); ctx.closePath();
      ctx.fillStyle = '#6b1a22'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(cx - 14, my - 3, 28, 5);
    } else if (expr === 'surprised') {
      ctx.ellipse(cx, my + 4, 7, 10, 0, 0, Math.PI * 2); ctx.fillStyle = '#6b1a22'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(140,200,255,0.9)'; ctx.beginPath(); ctx.moveTo(cx + 72, 118); ctx.quadraticCurveTo(cx + 84, 140, cx + 72, 146); ctx.quadraticCurveTo(cx + 60, 140, cx + 72, 118); ctx.fill();
    } else if (expr === 'sad') { ctx.moveTo(cx - 12, my + 6); ctx.quadraticCurveTo(cx, my - 6, cx + 12, my + 6); ctx.stroke(); }
    else if (expr === 'focus') { ctx.moveTo(cx - 9, my + 2); ctx.lineTo(cx + 9, my + 2); ctx.stroke(); }
    else { ctx.moveTo(cx - 10, my); ctx.quadraticCurveTo(cx, my + 9, cx + 10, my); ctx.stroke(); }
  }

  /* ---------------- Áo đấu ---------------- */
  function jerseyTexture(ch, sc, libero) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    const col = libero ? sc.li : sc;
    x.fillStyle = col.jersey; x.fillRect(0, 0, 512, 256);
    x.fillStyle = col.trim;
    x.fillRect(0, 0, 512, 16); x.fillRect(0, 236, 512, 20);
    [0, 256, 512].forEach(sx => x.fillRect(sx - 14, 0, 28, 256));
    if (sc.accent && !libero) { x.fillStyle = sc.accent; [0, 256, 512].forEach(sx => x.fillRect(sx - 4, 0, 8, 256)); x.fillRect(0, 16, 512, 5); }
    // cổ chữ V phía trước
    x.fillStyle = col.trim; x.beginPath(); x.moveTo(350, 0); x.lineTo(384, 46); x.lineTo(418, 0); x.fill();
    x.fillStyle = col.jersey; x.beginPath(); x.moveTo(362, 0); x.lineTo(384, 30); x.lineTo(406, 0); x.fill();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const num = String(ch.num);
    x.font = '900 86px "Baloo 2", Arial Black, sans-serif'; x.lineWidth = 8; x.strokeStyle = col.trim; x.fillStyle = col.num;
    x.strokeText(num, 384, 140); x.fillText(num, 384, 140);
    x.font = '900 120px "Baloo 2", Arial Black, sans-serif'; x.lineWidth = 10;
    x.strokeText(num, 128, 150); x.fillText(num, 128, 150);
    x.font = '800 26px "Be Vietnam Pro", Arial, sans-serif'; x.fillStyle = col.num;
    x.fillText(ch.name.split(' ')[0].split('•')[0].toUpperCase(), 128, 52);
    const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
  }

  /* ---------------- Tóc ---------------- */
  function buildHair(head, ch, r) {
    const H = ch.hair, mat = toon(H.c), mat2 = toon(H.c2 || H.c), R = rng(ch.id);
    const UP = new T.Vector3(0, 1, 0);
    const cap = (thetaLen, tilt, m, scale) => {
      const g = new T.SphereGeometry(r * (scale || 1.07), 28, 16, 0, Math.PI * 2, 0, thetaLen);
      const c = mesh(g, m || mat, head); c.rotation.x = -tilt; return c;
    };
    const spikeFrom = (base, dir, len, rad, m) => {
      dir = dir.clone().normalize();
      const g = new T.ConeGeometry(rad, len, 7);
      const s = mesh(g, m || mat, head, { thick: 0.012 });
      s.position.copy(base).addScaledVector(dir, len * 0.42);
      s.quaternion.setFromUnitVectors(UP, dir); return s;
    };
    const spikeOut = (dir, len, rad, m) => { dir = dir.clone().normalize(); return spikeFrom(dir.clone().multiplyScalar(r * 0.86), dir, len, rad, m); };
    const sph = (sr, pos, scl, m, rot) => {
      const s = mesh(new T.SphereGeometry(sr, 16, 12), m || mat, head, { thick: 0.012 });
      s.position.copy(pos); if (scl) s.scale.copy(scl); if (rot) s.rotation.set(rot[0], rot[1], rot[2]); return s;
    };
    const dirSph = (theta, phi) => new T.Vector3(Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi));
    const notFace = d => !(d.z > 0.45 && d.y < 0.5);
    const V = (x, y, z) => new T.Vector3(x * r, y * r, z * r);
    switch (H.style) {
      case 'spiky': {
        cap(1.5, 0.35);
        for (let i = 0; i < 30; i++) {
          const d = dirSph(0.15 + R() * 1.55, R() * Math.PI * 2); if (!notFace(d)) continue;
          spikeOut(d, r * (0.5 + R() * 0.4), r * (0.2 + R() * 0.07), R() < 0.2 ? mat2 : mat);
        }
        for (let i = 0; i < 5; i++) { const x = -0.5 + i * 0.25; spikeFrom(V(x, 0.6, 0.72), new T.Vector3(x * 0.6, -0.55, 0.75), r * 0.55, r * 0.17); }
        break; }
      case 'bowl': {
        cap(1.62, 0.12);
        sph(r * 0.92, V(0, 0.5, 0.52), new T.Vector3(1.08, 0.4, 0.55));
        [-1, 1].forEach(s => sph(r * 0.5, V(s * 0.82, 0.05, 0.12), new T.Vector3(0.6, 1.15, 0.95)));
        for (let i = 0; i < 4; i++) { const x = -0.45 + i * 0.3; spikeFrom(V(x, 0.42, 0.88), new T.Vector3(0, -1, 0.15), r * 0.28, r * 0.13); }
        break; }
      case 'spikeup': {
        cap(1.38, 0.3);
        for (let i = 0; i < 18; i++) {
          const d = dirSph(0.1 + R() * 0.95, R() * Math.PI * 2); if (!notFace(d)) continue;
          spikeOut(d.add(new T.Vector3(0, 0.6, 0)), r * (0.65 + R() * 0.4), r * (0.22 + R() * 0.06));
        }
        if (H.c2 && H.c2 !== H.c) spikeFrom(V(0, 0.75, 0.55), new T.Vector3(0, 0.75, 0.62), r * 0.95, r * 0.24, mat2);
        else spikeFrom(V(0, 0.75, 0.55), new T.Vector3(0, 0.7, 0.7), r * 0.7, r * 0.22);
        break; }
      case 'neat': {
        cap(1.56, 0.3);
        for (let i = 0; i < 4; i++) { const x = -0.5 + i * 0.3; spikeFrom(V(x, 0.62, 0.72), new T.Vector3(0.55, -0.7, 0.45), r * 0.58, r * 0.2); }
        [-1, 1].forEach(s => spikeFrom(V(s * 0.86, 0.35, 0.05), new T.Vector3(s * 0.15, -1, 0.1), r * 0.62, r * 0.24));
        for (let i = 0; i < 5; i++) spikeOut(dirSph(0.9 + R() * 0.6, Math.PI + (R() - 0.5) * 2.4), r * 0.4, r * 0.24);
        break; }
      case 'short': {
        cap(1.5, 0.3);
        for (let i = 0; i < 10; i++) { const d = dirSph(0.2 + R() * 1.2, R() * Math.PI * 2); if (notFace(d)) spikeOut(d, r * (0.25 + R() * 0.18), r * 0.2); }
        for (let i = 0; i < 4; i++) { const x = -0.42 + i * 0.28; spikeFrom(V(x, 0.62, 0.72), new T.Vector3(x * 0.4, -0.75, 0.55), r * 0.4, r * 0.17); }
        break; }
      case 'bald': {
        const m = new T.Mesh(new T.SphereGeometry(r * 1.004, 24, 12, 0, Math.PI * 2, 0, 1.45),
          new T.MeshToonMaterial({ color: new T.Color(H.c), gradientMap: gradient(), transparent: true, opacity: 0.55 }));
        m.rotation.x = -0.3; head.add(m);
        const shine = new T.Mesh(new T.SphereGeometry(r * 0.16, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
        shine.position.set(-r * 0.3, r * 0.82, r * 0.35); shine.scale.set(1.4, 0.5, 1); head.add(shine);
        break; }
      case 'bun': {
        cap(1.6, 0.28);
        sph(r * 0.36, V(0, 0.62, -0.92), null);
        const tie = mesh(new T.TorusGeometry(r * 0.2, r * 0.06, 8, 16), toon('#2b2b33'), head, { outline: false });
        tie.position.copy(V(0, 0.5, -0.82)); tie.rotation.x = 0.9;
        [-1, 1].forEach(s => spikeFrom(V(s * 0.62, 0.45, 0.72), new T.Vector3(s * 0.12, -1, 0.05), r * 0.85, r * 0.12));
        for (let i = 0; i < 3; i++) spikeFrom(V(-0.35 + i * 0.3, 0.68, 0.68), new T.Vector3(0.4, -0.65, 0.5), r * 0.45, r * 0.16);
        break; }
      case 'curly': {
        cap(1.52, 0.33);
        for (let i = 0; i < 30; i++) {
          const d = dirSph(0.1 + R() * 1.45, R() * Math.PI * 2); if (!notFace(d)) continue;
          sph(r * (0.24 + R() * 0.1), d.multiplyScalar(r * 1.02), null);
        }
        for (let i = 0; i < 5; i++) sph(r * 0.21, V(-0.5 + i * 0.25, 0.56, 0.8), null);
        break; }
      case 'messy': {
        cap(1.52, 0.3);
        for (let i = 0; i < 22; i++) {
          const d = dirSph(0.5 + R() * 1.1, R() * Math.PI * 2); if (!notFace(d)) continue;
          d.y *= 0.5; spikeOut(d, r * (0.55 + R() * 0.4), r * (0.22 + R() * 0.08));
        }
        spikeOut(new T.Vector3(0.1, 1, -0.2), r * 0.7, r * 0.22);
        sph(r * 0.5, V(-0.36, 0.02, 0.86), new T.Vector3(0.62, 1.2, 0.42), null, [0, 0, -0.35]);
        spikeFrom(V(0.25, 0.6, 0.78), new T.Vector3(0.5, -0.7, 0.4), r * 0.5, r * 0.18);
        break; }
      case 'pudding': {
        cap(1.32, 0.26, mat2);
        const band = new T.Mesh(new T.SphereGeometry(r * 1.11, 28, 14, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0.85, 1.25),
          new T.MeshToonMaterial({ color: new T.Color(H.c), gradientMap: gradient(), side: T.DoubleSide }));
        band.castShadow = true; band.rotation.x = -0.15; head.add(band); outline(band, 0.012);
        for (let i = 0; i < 5; i++) { const x = -0.55 + i * 0.275; spikeFrom(V(x, 0.55, 0.76), new T.Vector3(x * 0.5, -1, 0.35), r * 0.62, r * 0.17, mat); }
        [-1, 1].forEach(s => spikeFrom(V(s * 0.9, -0.1, 0.25), new T.Vector3(s * 0.1, -1, 0), r * 0.55, r * 0.22));
        break; }
      case 'horned': {
        cap(1.48, 0.3);
        [-1, 1].forEach(s => {
          spikeFrom(V(s * 0.42, 0.72, -0.05), new T.Vector3(s * 0.55, 0.85, -0.12), r * 1.15, r * 0.33);
          spikeFrom(V(s * 0.62, 0.55, 0.2), new T.Vector3(s * 0.75, 0.6, 0.12), r * 0.85, r * 0.2, mat2);
          spikeFrom(V(s * 0.3, 0.8, -0.35), new T.Vector3(s * 0.4, 0.8, -0.45), r * 0.75, r * 0.2, mat2);
        });
        for (let i = 0; i < 14; i++) {
          const d = dirSph(0.7 + R() * 1.0, Math.PI + (R() - 0.5) * 3.2); if (!notFace(d)) continue;
          spikeOut(d, r * (0.45 + R() * 0.35), r * 0.22, R() < 0.35 ? mat2 : mat);
        }
        for (let i = 0; i < 4; i++) { const x = -0.4 + i * 0.27; spikeFrom(V(x, 0.62, 0.72), new T.Vector3(x * 0.5, -0.5, 0.8), r * 0.45, r * 0.17); }
        break; }
      case 'shortolive': {
        cap(1.48, 0.34);
        for (let i = 0; i < 4; i++) { const x = -0.4 + i * 0.27; spikeFrom(V(x, 0.62, 0.74), new T.Vector3(0.2, -0.75, 0.6), r * 0.42, r * 0.18); }
        for (let i = 0; i < 8; i++) { const d = dirSph(0.15 + R() * 0.9, R() * Math.PI * 2); if (notFace(d)) spikeOut(d, r * 0.28, r * 0.2); }
        break; }
      case 'sidepart': {
        cap(1.52, 0.3);
        for (let i = 0; i < 4; i++) { const x = -0.55 + i * 0.22; spikeFrom(V(x, 0.62, 0.74), new T.Vector3(0.8, -0.5, 0.35), r * 0.7, r * 0.2); }
        spikeFrom(V(0.42, 0.68, 0.62), new T.Vector3(0.35, 0.7, 0.4), r * 0.45, r * 0.2);
        const part = mesh(new T.CylinderGeometry(r * 0.03, r * 0.03, r * 1.2, 6), mat2, head, { outline: false });
        part.position.copy(V(0.32, 1.03, 0)); part.rotation.x = Math.PI / 2;
        for (let i = 0; i < 8; i++) { const d = dirSph(0.8 + R() * 0.8, Math.PI + (R() - 0.5) * 2.6); if (notFace(d)) spikeOut(d, r * 0.38, r * 0.22); }
        break; }
    }
  }

  function buildGlasses(head, r) {
    const m = toon('#111118'), g = new T.Group(); head.add(g);
    [-1, 1].forEach(s => {
      const ring = new T.Mesh(new T.TorusGeometry(r * 0.19, r * 0.025, 6, 20), m);
      ring.position.set(s * r * 0.36, -r * 0.22, r * 0.96); ring.rotation.y = s * 0.36; ring.scale.y = 0.82; g.add(ring);
      const arm = new T.Mesh(new T.BoxGeometry(r * 0.03, r * 0.03, r * 0.8), m);
      arm.position.set(s * r * 0.9, -r * 0.16, r * 0.45); arm.rotation.y = s * 0.25; g.add(arm);
    });
    const br = new T.Mesh(new T.BoxGeometry(r * 0.22, r * 0.03, r * 0.03), m); br.position.set(0, -r * 0.2, r * 1.02); g.add(br);
  }

  /* ---------------- Dựng nhân vật ---------------- */
  function build(ch, opt) {
    opt = opt || {};
    const sc = G.SCHOOLS[ch.school], libero = !!opt.libero;
    const col = libero ? sc.li : sc;
    const h = ch.h, headR = h / 4.4, rest = h - headR * 2, legLen = rest * 0.45, torsoLen = rest * 0.55;
    const broad = Math.sqrt(h / 1.6);
    const rB = headR * 0.56 * broad, rT = headR * 0.66 * broad;
    const skin = toon(ch.skin), jerseyCol = toon(col.jersey), shortsMat = toon(libero ? col.jersey : sc.shorts);

    const root = new T.Group(), hips = new T.Group(); hips.position.y = legLen; root.add(hips);
    const torso = new T.Group(); hips.add(torso);
    // thân (áo có số)
    const jTex = jerseyTexture(ch, sc, libero);
    const bodyMat = new T.MeshToonMaterial({ map: jTex, gradientMap: gradient() });
    const body = mesh(new T.CylinderGeometry(rT, rB, torsoLen * 0.9, 24, 1, false, Math.PI / 2), bodyMat, torso, { thick: 0.016 });
    body.position.y = torsoLen * 0.5;
    const shoulder = mesh(new T.SphereGeometry(rT, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), jerseyCol, torso, { thick: 0.016 });
    shoulder.position.y = torsoLen * 0.95; shoulder.scale.y = 0.45;
    const shorts = mesh(new T.CylinderGeometry(rB * 1.05, rB * 1.12, torsoLen * 0.32, 20), shortsMat, torso, { thick: 0.016 });
    shorts.position.y = torsoLen * 0.08;
    // đầu
    const neck = new T.Group(); neck.position.y = torsoLen; torso.add(neck);
    const headG = new T.Group(); headG.position.y = headR * 0.9; neck.add(headG);
    const fc = document.createElement('canvas'); fc.width = 512; fc.height = 256; const fctx = fc.getContext('2d');
    drawFace(fctx, ch, 'normal', false);
    const fTex = new T.CanvasTexture(fc); fTex.anisotropy = 4;
    const headMat = new T.MeshToonMaterial({ map: fTex, gradientMap: gradient() });
    mesh(new T.SphereGeometry(headR, 36, 26), headMat, headG, { thick: 0.02 });
    [-1, 1].forEach(s => { const e = mesh(new T.SphereGeometry(headR * 0.17, 10, 8), skin, headG, { thick: 0.01 }); e.position.set(s * headR * 0.97, -headR * 0.12, -headR * 0.02); e.scale.set(0.6, 1, 0.8); });
    buildHair(headG, ch, headR);
    if (ch.glasses) buildGlasses(headG, headR);
    // tay
    const armR = headR * 0.16, armLen = torsoLen * 0.62;
    const arms = [-1, 1].map(s => {
      const p = new T.Group(); p.position.set(s * (rT + armR * 0.55), torsoLen * 0.86, 0); torso.add(p);
      const a = mesh(new T.CapsuleGeometry(armR, armLen, 4, 10), skin, p, { thick: 0.012 }); a.position.y = -armLen / 2 - armR * 0.3;
      const sl = mesh(new T.CylinderGeometry(armR * 1.45, armR * 1.35, armLen * 0.42, 12), jerseyCol, p, { thick: 0.012 }); sl.position.y = -armLen * 0.18;
      const hand = mesh(new T.SphereGeometry(armR * 1.3, 12, 10), skin, p, { thick: 0.012 }); hand.position.y = -armLen - armR * 0.6;
      return p;
    });
    // chân
    const legR = headR * 0.19;
    const shoeMat = toon('#f5f5f5'), padMat = toon('#1f1f24'), sockMat = toon('#ffffff');
    const legs = [-1, 1].map(s => {
      const p = new T.Group(); p.position.set(s * rB * 0.5, 0, 0); hips.add(p);
      const l = mesh(new T.CapsuleGeometry(legR, legLen * 0.62, 4, 10), skin, p, { thick: 0.012 }); l.position.y = -legLen * 0.48;
      const pad = mesh(new T.CylinderGeometry(legR * 1.25, legR * 1.25, legLen * 0.2, 12), padMat, p, { thick: 0.01 }); pad.position.y = -legLen * 0.52;
      const sock = mesh(new T.CylinderGeometry(legR * 1.08, legR * 1.08, legLen * 0.2, 12), sockMat, p, { outline: false }); sock.position.y = -legLen * 0.8;
      const shoe = mesh(new T.SphereGeometry(legR * 1.45, 14, 10), shoeMat, p, { thick: 0.012 }); shoe.position.set(0, -legLen + legR * 0.6, legR * 0.45); shoe.scale.set(1, 0.62, 1.45);
      const stripe = new T.Mesh(new T.BoxGeometry(legR * 3, legR * 0.35, legR * 2.4), toon(col.trim === '#ffffff' || col.trim === '#f5f5f5' ? sc.jersey : col.trim));
      stripe.position.copy(shoe.position).add(new T.Vector3(0, legR * 0.15, 0)); p.add(stripe);
      return p;
    });
    root.traverse(o => { if (o.isMesh && !o.userData.outline) o.castShadow = true; });

    const chibi = {
      group: root, ch, h, headR, legLen, torsoLen, expression: 'normal', blinkT: 2 + Math.random() * 3, blinking: 0,
      parts: { hips, torso, neck, headG, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1] },
      cur: { aLx: 0, aLz: 0.15, aRx: 0, aRz: -0.15, lLx: 0, lRx: 0, tx: 0, hy: 0, hx: 0, rx: 0, ry: 0 },
      textures: [fTex, jTex], materials: [bodyMat, headMat],
      setExpression(e) {
        if (e === this.expression) return; this.expression = e; this._redraw();
      },
      _redraw() { drawFace(fctx, ch, this.expression, this.blinking > 0); fTex.needsUpdate = true; },
      animate(dt, anim, t, o) {
        o = o || {};
        // chớp mắt
        this.blinkT -= dt;
        if (this.blinking > 0) { this.blinking -= dt; if (this.blinking <= 0) this._redraw(); }
        else if (this.blinkT <= 0) { this.blinkT = 2 + Math.random() * 3.5; if (this.expression !== 'happy') { this.blinking = 0.12; this._redraw(); } }
        const P = { aLx: 0.05, aLz: 0.18, aRx: 0.05, aRz: -0.18, lLx: 0, lRx: 0, tx: 0.04, hy: 0, hx: 0, rx: 0, ry: 0 };
        const lefty = !!ch.lefty, hitA = lefty ? 'aL' : 'aR', offA = lefty ? 'aR' : 'aL';
        const T2 = o.clock || 0;
        let k = 14;
        switch (anim) {
          case 'idle': P.hy = Math.sin(T2 * 2.4) * 0.012; P.aLz = 0.2 + Math.sin(T2 * 2.4) * 0.03; P.aRz = -P.aLz; break;
          case 'ready': P.hy = -0.05 + Math.sin(T2 * 5) * 0.01; P.tx = 0.3; P.aLx = -0.55; P.aRx = -0.55; P.aLz = 0.25; P.aRz = -0.25; P.lLx = -0.15; P.lRx = 0.25; P.hx = -0.25; break;
          case 'run': {
            const sp = o.speed || 1, s = Math.sin(T2 * 13 * Math.min(1.3, 0.6 + sp * 0.5));
            P.lLx = s * 0.85 * sp; P.lRx = -s * 0.85 * sp; P.aLx = -s * 0.9 * sp; P.aRx = s * 0.9 * sp; P.aLz = 0.25; P.aRz = -0.25;
            P.tx = 0.22 * sp; P.hy = Math.abs(Math.cos(T2 * 13 * Math.min(1.3, 0.6 + sp * 0.5))) * 0.04; P.hx = -0.15; k = 20; break; }
          case 'receive': P.aLx = -1.15; P.aRx = -1.15; P.aLz = -0.3; P.aRz = 0.3; P.tx = 0.4; P.hy = -0.1; P.lLx = -0.3; P.lRx = 0.35; P.hx = -0.35; k = 26; break;
          case 'set': P.aLx = -2.75; P.aRx = -2.75; P.aLz = 0.32; P.aRz = -0.32; P.tx = -0.12; P.hx = 0.35; k = 26; break;
          case 'spikeWind': P[hitA + 'x'] = -3.5; P[hitA + 'z'] = lefty ? 0.3 : -0.3; P[offA + 'x'] = -2.6; P.tx = -0.25; P.hx = 0.3; P.lLx = 0.35; P.lRx = 0.5; k = 22; break;
          case 'spikeHit': P[hitA + 'x'] = -0.7; P[hitA + 'z'] = lefty ? -0.2 : 0.2; P[offA + 'x'] = -0.6; P.tx = 0.45; P.hx = -0.2; P.lLx = -0.3; P.lRx = -0.1; k = 45; break;
          case 'block': P.aLx = -3.05; P.aRx = -3.05; P.aLz = 0.12; P.aRz = -0.12; P.tx = -0.05; P.hx = 0.1; k = 30; break;
          case 'dive': P.rx = 1.25; P.aLx = -2.9; P.aRx = -2.9; P.aLz = -0.1; P.aRz = 0.1; P.lLx = 0.3; P.lRx = 0.1; P.hy = -0.02; k = 25; break;
          case 'celebrate': { const s = Math.sin(T2 * 10); P.aLx = -2.6 + s * 0.3; P.aRx = -2.8 - s * 0.3; P.aLz = 0.5; P.aRz = -0.5; P.hy = Math.abs(s) * 0.08; P.hx = 0.25; k = 18; break; }
          case 'sad': P.tx = 0.3; P.hx = 0.45; P.aLz = 0.05; P.aRz = -0.05; P.hy = -0.02; break;
          case 'serveToss': P[offA + 'x'] = -2.8; P[hitA + 'x'] = -2.2; P[hitA + 'z'] = lefty ? 0.6 : -0.6; P.tx = -0.15; P.hx = 0.35; break;
          case 'warmup': { const s = Math.sin(T2 * 3); P.aLx = -1.6 + s * 1.4; P.aRx = -1.6 - s * 1.4; P.aLz = 0.3; P.aRz = -0.3; P.hy = Math.abs(Math.sin(T2 * 6)) * 0.03; break; }
        }
        const f = Math.min(1, dt * k), c = this.cur;
        for (const key in P) c[key] += (P[key] - c[key]) * f;
        const p = this.parts;
        p.armL.rotation.set(c.aLx, 0, c.aLz); p.armR.rotation.set(c.aRx, 0, c.aRz);
        p.legL.rotation.x = c.lLx; p.legR.rotation.x = c.lRx;
        p.torso.rotation.x = c.tx; p.neck.rotation.x = c.hx;
        p.hips.position.y = this.legLen + c.hy;
        root.rotation.x = c.rx;
      },
      dispose() {
        root.traverse(o => {
          if (o.isMesh) { if (o.geometry && !o.userData.outline) o.geometry.dispose(); }
        });
        this.textures.forEach(t => t.dispose()); this.materials.forEach(m => m.dispose());
        if (root.parent) root.parent.remove(root);
      }
    };
    return chibi;
  }

  return { build, toon, outline, gradient, mesh };
})();
