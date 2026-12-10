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
    const W = 512, H = 256, cx = 128, ey = 150;
    ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.height / H, 0, 0);
    ctx.fillStyle = ch.skin; ctx.fillRect(0, 0, W, H);
    // cằm hơi tối để tạo khối
    const gr = ctx.createLinearGradient(0, 200, 0, 256); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(120,60,40,0.18)');
    ctx.fillStyle = gr; ctx.fillRect(0, 200, W, 56);
    if (ch.beard) { ctx.fillStyle = 'rgba(60,40,25,0.45)'; ctx.beginPath(); ctx.ellipse(cx, 212, 26, 13, 0, 0, Math.PI * 2); ctx.fill(); }
    // má hồng
    ctx.fillStyle = 'rgba(255,110,125,0.32)';
    [-1, 1].forEach(s => { ctx.beginPath(); ctx.ellipse(cx + s * 52, 180, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(220,70,90,0.55)'; ctx.lineWidth = 1.6; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(cx + s * 52 + k * 7 - 3, 184); ctx.lineTo(cx + s * 52 + k * 7 + 3, 176); ctx.stroke(); } });
    // mũi
    ctx.strokeStyle = 'rgba(150,80,60,0.7)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx + 2, 172); ctx.lineTo(cx - 1, 177); ctx.stroke();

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
    const w = 25, h = 33 * open, sep = 38;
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
        ctx.fillStyle = shade(ch.eye, 0.35); ctx.beginPath(); ctx.ellipse(x, ey + 3, w * iris + 2.5, h * 0.86 + 2.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = ig; ctx.beginPath(); ctx.ellipse(x, ey + 3, w * iris, h * 0.86, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.ellipse(x, ey + h * 0.45, w * iris * 0.7, h * 0.28, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#120a14'; ctx.beginPath();
        if (st === 'cat' && expr !== 'surprised') ctx.ellipse(x, ey + 4, w * 0.14, h * 0.52, 0, 0, Math.PI * 2);
        else ctx.ellipse(x, ey + 5, w * pupil, h * pupil, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(x - side * 7, ey - 9, 7.5, 9, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + side * 7, ey + 11, 3.4, 0, Math.PI * 2); ctx.fill();
        // mí trên che theo góc
        const yIn = ey - h + lidIn, yOut = ey - h + lidOut;
        ctx.fillStyle = ch.skin; ctx.beginPath();
        ctx.moveTo(inner - side * 4, ey - h - 30); ctx.lineTo(inner - side * 4, yIn); ctx.lineTo(outer + side * 4, yOut); ctx.lineTo(outer + side * 4, ey - h - 30); ctx.fill();
        ctx.restore();
        // viền mi trên đậm kiểu anime + đuôi mi hất ra ngoài
        ctx.strokeStyle = '#1b1220'; ctx.fillStyle = '#1b1220'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 7.5;
        const yMid = Math.min(yIn, yOut) - 3;
        ctx.beginPath(); ctx.moveTo(inner + side * 1, Math.max(yIn, ey - h * 0.8 + lidIn * 0.6)); ctx.quadraticCurveTo(x, yMid - 2, outer + side * 3, yOut); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(outer - side * 4, yOut - 3); ctx.lineTo(outer + side * 13, yOut - 9); ctx.lineTo(outer + side * 6, yOut + 4); ctx.closePath(); ctx.fill();
        ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x + side * w * 0.2, ey + h * 0.98); ctx.quadraticCurveTo(x + side * w * 0.8, ey + h * 0.9, outer + side * 1, ey + h * 0.45); ctx.stroke();
      }
      // lông mày
      ctx.strokeStyle = shade(ch.hair.style === 'bald' ? '#3a2a1a' : ch.hair.c, 0.55); ctx.lineWidth = 5;
      const by = ey - 36 + browY;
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

  /* ---------------- Tóc (lọn tóc anime: dải thuôn, dẹt, uốn cong) ---------------- */
  function lockGeo(len, w, curl, twist) {
    const g = new T.ConeGeometry(1, 1, 6, 7); g.translate(0, 0.5, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i); let x = p.getX(i) * w, z = p.getZ(i) * w * 0.55;
      const a = (twist || 0) * t, ca = Math.cos(a), sa = Math.sin(a), xr = x * ca - z * sa; z = x * sa + z * ca; x = xr;
      p.setXYZ(i, x, t * len, z + curl * len * t * t);
    }
    g.computeVertexNormals(); return g;
  }
  function hullOutline(m, thick) {
    const g = m.geometry.clone(), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * thick, p.getY(i) + n.getY(i) * thick, p.getZ(i) + n.getZ(i) * thick);
    const o = new T.Mesh(g, olMat()); o.userData.outline = true; o.userData.ownGeo = true; m.add(o);
  }
  function buildHair(head, ch, r) {
    const H = ch.hair, mat = toon(H.c), mat2 = toon(H.c2 || H.c), R = rng(ch.id);
    const VY = new T.Vector3(0, 1, 0), DOWN = new T.Vector3(0, -1, 0), M4 = new T.Matrix4();
    const dirSph = (theta, phi) => new T.Vector3(Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi));
    const tang = phi => new T.Vector3(Math.cos(phi), 0, -Math.sin(phi));
    const V = (x, y, z) => new T.Vector3(x * r, y * r, z * r);
    // một lọn tóc: gốc, hướng, độ dài, bề rộng, độ uốn (về phía bendTo)
    const lock = (base, dir, len, w, curl, bendTo, m, twist) => {
      const Y = dir.clone().normalize(), Z = (bendTo || VY).clone(); Z.addScaledVector(Y, -Z.dot(Y));
      if (Z.lengthSq() < 1e-4) Z.set(0, 0, 1); Z.normalize();
      const X = new T.Vector3().crossVectors(Y, Z);
      const s = new T.Mesh(lockGeo(len, w, curl, twist), m || mat); s.castShadow = true; s.userData.ownGeo = true;
      s.position.copy(base); s.quaternion.setFromRotationMatrix(M4.makeBasis(X, Y, Z)); head.add(s); hullOutline(s, r * 0.035);
      return s;
    };
    const cap = (thetaLen, tilt, m, scale, sx) => {
      const g = new T.SphereGeometry(r * (scale || 1.06), 32, 18, 0, Math.PI * 2, 0, thetaLen);
      const c = mesh(g, m || mat, head, { thick: 0.016 }); c.rotation.x = -tilt; if (sx) c.scale.set(sx, 1, 1); return c;
    };
    // lọn tóc ôm theo mặt cầu: từ góc θ0 đi xuống một cung arc (radian), dây cung làm hướng
    const tangT = (th, phi) => new T.Vector3(Math.cos(th) * Math.sin(phi), -Math.sin(th), Math.cos(th) * Math.cos(phi));
    const along = (th0, phi, arc, w, o) => {
      o = o || {};
      const thm = th0 + arc / 2, nm = dirSph(thm, phi), base = dirSph(th0, phi).multiplyScalar(r * (o.lift || 1.02));
      const d = tangT(thm, phi).addScaledVector(tang(phi), o.sweep || 0).addScaledVector(nm, o.out || 0.08);
      const len = 2 * Math.sin(arc / 2) * r * 1.05 * (0.9 + R() * 0.2);
      return lock(base, d, len, w * (0.9 + R() * 0.2), o.curl == null ? 0.12 : o.curl, nm, o.m, o.twist);
    };
    // tóc mái che trán: n lọn toả từ đường chân tóc xuống, có thể chải lệch (sweep)
    const bangs = (n, spread, len, w, opt) => {
      opt = opt || {};
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : i / (n - 1) * 2 - 1, phi = u * spread + (opt.shift || 0);
        const arc = (len / r) * 1.45 * (1 - Math.abs(u) * (opt.taper == null ? 0.3 : opt.taper));
        along(opt.theta || 0.55, phi, arc, w, { sweep: (opt.sweep || 0) + u * (opt.fan || 0.25), out: (opt.out || 0.5) * 0.25, curl: opt.curl == null ? 0.15 : opt.curl,
          m: (opt.mat2 && R() < opt.mat2) ? mat2 : opt.m });
      }
    };
    const sides = (len, w, opt) => { opt = opt || {}; [-1, 1].forEach(s => along(opt.theta || 0.75, s * (opt.phi || 1.2), len / r, w, { sweep: -s * 0.05, out: 0.05, curl: 0.1, m: opt.m })); };
    const nape = (n, len, w, opt) => { opt = opt || {}; for (let i = 0; i < n; i++) {
      const phi = Math.PI + (i / Math.max(1, n - 1) * 2 - 1) * (opt.spread || 1.3);
      along(opt.theta || 1.1, phi, len / r, w, { out: (opt.out || 0.3) * 0.4, curl: opt.curl == null ? 0.25 : opt.curl, m: opt.m });
    } };
    // lọn tóc dựng trên đỉnh/xung quanh đầu (tóc xù, tóc dựng)
    const crown = (n, thMin, thMax, len, w, opt) => { opt = opt || {}; for (let i = 0; i < n; i++) {
      const th = thMin + R() * (thMax - thMin), phi = (opt.phi0 || 0) + (R() - 0.5) * 2 * (opt.phiSpread || Math.PI), nrm = dirSph(th, phi);
      if (nrm.z > 0.55 && nrm.y < 0.55 && !opt.front) continue;
      const d = nrm.clone().addScaledVector(VY, opt.up || 0.3);
      lock(nrm.clone().multiplyScalar(r * 0.9), d, len * (0.8 + R() * 0.45), w * (0.85 + R() * 0.3), opt.curl == null ? 0.25 : opt.curl, VY, (opt.mat2 && R() < opt.mat2) ? mat2 : opt.m, (R() - 0.5) * 0.6);
    } };
    switch (H.style) {
      case 'spiky':
        cap(1.55, 0.53, null, 1.04);
        crown(34, 0.12, 1.75, r * 0.72, r * 0.34, { up: 0.35, curl: 0.3, mat2: 0.22 });
        bangs(7, 0.95, r * 0.78, r * 0.3, { out: 0.7, fan: 0.45, curl: -0.1, mat2: 0.2 });
        sides(r * 0.7, r * 0.26);
        break;
      case 'bowl':
        cap(1.64, 0.62, null, 1.08, 1.04);
        bangs(10, 1.2, r * 0.74, r * 0.27, { out: 0.42, fan: 0.08, taper: 0.1, theta: 0.6 });
        sides(r * 0.95, r * 0.3, { phi: 1.3, theta: 0.9 });
        nape(6, r * 0.5, r * 0.3, { out: 0.35 });
        break;
      case 'spikeup':
        cap(1.42, 0.40, null, 1.03);
        crown(22, 0.08, 1.15, r * 0.82, r * 0.32, { up: 0.9, curl: 0.15 });
        bangs(4, 0.6, r * 0.45, r * 0.24, { out: 0.9, fan: 0.4, curl: 0.2 });
        if (H.c2 && H.c2 !== H.c) lock(V(0, 0.82, 0.5), new T.Vector3(0, 0.75, 0.66), r * 1.0, r * 0.36, 0.35, VY, mat2);
        nape(5, r * 0.4, r * 0.3);
        break;
      case 'neat':
        cap(1.56, 0.54, null, 1.06);
        bangs(7, 0.9, r * 0.7, r * 0.3, { sweep: 0.7, fan: 0.1, out: 0.55, curl: -0.15 });
        sides(r * 0.7, r * 0.28);
        nape(5, r * 0.45, r * 0.32);
        crown(6, 0.4, 1.3, r * 0.4, r * 0.3, { phi0: Math.PI, phiSpread: 1.4, up: 0.1 });
        break;
      case 'short':
        cap(1.5, 0.48, null, 1.04);
        crown(14, 0.2, 1.4, r * 0.38, r * 0.3, { up: 0.35, curl: 0.2 });
        bangs(6, 0.8, r * 0.48, r * 0.27, { out: 0.75, fan: 0.35, curl: 0 });
        nape(4, r * 0.32, r * 0.3);
        break;
      case 'bald': {
        const m = new T.Mesh(new T.SphereGeometry(r * 1.004, 24, 12, 0, Math.PI * 2, 0, 1.45),
          new T.MeshToonMaterial({ color: new T.Color(H.c), gradientMap: gradient(), transparent: true, opacity: 0.55 }));
        m.rotation.x = -0.3; head.add(m);
        const shine = new T.Mesh(new T.SphereGeometry(r * 0.16, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
        shine.position.set(-r * 0.3, r * 0.82, r * 0.35); shine.scale.set(1.4, 0.5, 1); head.add(shine);
        break; }
      case 'bun': {
        cap(1.6, 0.58, null, 1.05);
        const bun = mesh(new T.SphereGeometry(r * 0.38, 16, 12), mat, head, { thick: 0.014 }); bun.position.copy(V(0, 0.6, -0.95));
        const tie = mesh(new T.TorusGeometry(r * 0.2, r * 0.06, 8, 16), toon('#2b2b33'), head, { outline: false });
        tie.position.copy(V(0, 0.5, -0.84)); tie.rotation.x = 0.9;
        bangs(4, 0.55, r * 0.8, r * 0.24, { sweep: 0.5, out: 0.5 });
        sides(r * 1.15, r * 0.2, { phi: 1.0, theta: 0.8 });
        break; }
      case 'curly':
        cap(1.52, 0.50, null, 1.05);
        for (let i = 0; i < 26; i++) {
          const th = 0.1 + R() * 1.45, phi = R() * Math.PI * 2, d = dirSph(th, phi); if (d.z > 0.5 && d.y < 0.55) continue;
          const s = mesh(new T.SphereGeometry(r * (0.25 + R() * 0.1), 14, 10), mat, head, { thick: 0.012 }); s.position.copy(d.multiplyScalar(r * 1.02));
        }
        bangs(6, 0.85, r * 0.55, r * 0.3, { curl: 0.6, out: 0.6, fan: 0.3 });
        break;
      case 'messy':
        cap(1.52, 0.50, null, 1.05);
        crown(20, 0.5, 1.6, r * 0.75, r * 0.32, { up: -0.1, curl: 0.35 });
        bangs(5, 0.7, r * 0.85, r * 0.3, { out: 0.45, fan: 0.3, shift: 0.15 });
        lock(V(-0.3, 0.6, 0.78), new T.Vector3(-0.15, -1, 0.35), r * 1.15, r * 0.42, -0.2, new T.Vector3(0, 0, -1));
        sides(r * 0.8, r * 0.28); nape(6, r * 0.55, r * 0.3);
        break;
      case 'pudding':
        cap(1.32, 0.30, mat2, 1.06);
        cap(1.6, 0.58, mat, 1.03);
        bangs(9, 1.1, r * 0.9, r * 0.27, { out: 0.35, fan: 0.12, taper: 0.05 });
        sides(r * 1.15, r * 0.3, { phi: 1.35, theta: 0.9 });
        nape(7, r * 0.8, r * 0.3, { out: 0.3, curl: 0.05 });
        break;
      case 'horned':
        cap(1.5, 0.48, null, 1.04);
        [-1, 1].forEach(s => {
          lock(V(s * 0.4, 0.75, 0), new T.Vector3(s * 0.55, 0.9, -0.1), r * 1.3, r * 0.45, 0.25, new T.Vector3(s, 0, 0));
          lock(V(s * 0.6, 0.55, 0.2), new T.Vector3(s * 0.8, 0.6, 0.1), r * 0.95, r * 0.3, 0.2, VY, mat2);
          lock(V(s * 0.3, 0.8, -0.35), new T.Vector3(s * 0.45, 0.8, -0.5), r * 0.85, r * 0.3, 0.2, VY, mat2);
        });
        crown(14, 0.7, 1.7, r * 0.55, r * 0.3, { phi0: Math.PI, phiSpread: 1.6, up: 0.1, mat2: 0.3 });
        bangs(5, 0.7, r * 0.6, r * 0.28, { out: 0.7, fan: 0.35 });
        break;
      case 'shortolive':
        cap(1.48, 0.46, null, 1.04);
        crown(10, 0.15, 1.1, r * 0.3, r * 0.3, { up: 0.4, curl: 0.1 });
        bangs(5, 0.7, r * 0.42, r * 0.28, { sweep: 0.35, out: 0.8, curl: 0.05 });
        nape(4, r * 0.3, r * 0.3);
        break;
      case 'sidepart':
        cap(1.52, 0.50, null, 1.05);
        bangs(6, 0.85, r * 0.85, r * 0.3, { sweep: 0.95, out: 0.5, fan: 0.1, shift: -0.2 });
        lock(V(0.42, 0.7, 0.6), new T.Vector3(0.4, 0.7, 0.45), r * 0.5, r * 0.3, 0.2, VY);
        const part = mesh(new T.CylinderGeometry(r * 0.03, r * 0.03, r * 1.2, 6), mat2, head, { outline: false });
        part.position.copy(V(0.32, 1.03, 0)); part.rotation.x = Math.PI / 2;
        sides(r * 0.75, r * 0.28); nape(5, r * 0.45, r * 0.3);
        break;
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
    const h = ch.h, headR = h / 4.2, rest = h - headR * 2, legLen = rest * 0.45, torsoLen = rest * 0.55;
    const broad = Math.sqrt(h / 1.6);
    const rB = headR * 0.56 * broad, rT = headR * 0.66 * broad;
    const skin = toon(ch.skin), jerseyCol = toon(col.jersey), shortsMat = toon(libero ? col.jersey : sc.shorts);

    const root = new T.Group(), hips = new T.Group(); hips.position.y = legLen; root.add(hips);
    const torso = new T.Group(); hips.add(torso);
    // thân (áo có số)
    const jTex = jerseyTexture(ch, sc, libero);
    const bodyMat = new T.MeshToonMaterial({ map: jTex, gradientMap: gradient() });
    // thân hình thang: vai rộng, eo thon, dẹt trước-sau
    const body = mesh(new T.CylinderGeometry(rT * 1.08, rB * 0.88, torsoLen * 0.86, 28, 4, false, Math.PI / 2), bodyMat, torso, { thick: 0.016 });
    body.position.y = torsoLen * 0.52; body.scale.z = 0.8;
    const shoulder = mesh(new T.SphereGeometry(rT * 1.08, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), jerseyCol, torso, { thick: 0.016 });
    shoulder.position.y = torsoLen * 0.95; shoulder.scale.set(1, 0.42, 0.8);
    const neckM = mesh(new T.CylinderGeometry(headR * 0.2, headR * 0.24, torsoLen * 0.25, 12), skin, torso, { thick: 0.01 });
    neckM.position.y = torsoLen * 1.02;
    // quần đùi: cạp + hai ống loe
    const shorts = mesh(new T.CylinderGeometry(rB * 0.92, rB * 0.98, torsoLen * 0.2, 22), shortsMat, torso, { thick: 0.016 });
    shorts.position.y = torsoLen * 0.12; shorts.scale.z = 0.85;
    [-1, 1].forEach(s => { const lg = mesh(new T.CylinderGeometry(rB * 0.5, rB * 0.6, torsoLen * 0.26, 14), shortsMat, torso, { thick: 0.014 });
      lg.position.set(s * rB * 0.45, -torsoLen * 0.04, 0); lg.rotation.z = s * 0.12; });
    // đầu
    const neck = new T.Group(); neck.position.y = torsoLen; torso.add(neck);
    const headG = new T.Group(); headG.position.y = headR * 0.9; neck.add(headG);
    const fc = document.createElement('canvas'); fc.width = 1024; fc.height = 512; const fctx = fc.getContext('2d');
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
      const a = mesh(new T.CapsuleGeometry(armR * 0.92, armLen, 4, 10), skin, p, { thick: 0.012 }); a.position.y = -armLen / 2 - armR * 0.3;
      const sl = mesh(new T.CylinderGeometry(armR * 1.55, armR * 1.75, armLen * 0.4, 14), jerseyCol, p, { thick: 0.012 }); sl.position.y = -armLen * 0.16;
      const cuff = new T.Mesh(new T.TorusGeometry(armR * 1.72, armR * 0.2, 6, 16), toon(col.trim)); cuff.rotation.x = Math.PI / 2; cuff.position.y = -armLen * 0.36; p.add(cuff);
      const hand = mesh(new T.SphereGeometry(armR * 1.35, 14, 10), skin, p, { thick: 0.012 }); hand.position.y = -armLen - armR * 0.6; hand.scale.set(0.85, 1.15, 1);
      const thumb = mesh(new T.CapsuleGeometry(armR * 0.38, armR * 0.6, 3, 6), skin, p, { thick: 0.008 }); thumb.position.set(-s * armR * 0.2, -armLen - armR * 0.2, armR * 0.9); thumb.rotation.x = 0.7;
      return p;
    });
    // chân
    const legR = headR * 0.19;
    const shoeMat = toon('#f5f5f5'), padMat = toon('#1f1f24'), sockMat = toon('#ffffff');
    const legs = [-1, 1].map(s => {
      const p = new T.Group(); p.position.set(s * rB * 0.5, 0, 0); hips.add(p);
      const l = mesh(new T.CapsuleGeometry(legR * 0.95, legLen * 0.62, 4, 10), skin, p, { thick: 0.012 }); l.position.y = -legLen * 0.48;
      const pad = mesh(new T.CylinderGeometry(legR * 1.25, legR * 1.25, legLen * 0.2, 12), padMat, p, { thick: 0.01 }); pad.position.y = -legLen * 0.52;
      const sock = mesh(new T.CylinderGeometry(legR * 1.08, legR * 1.08, legLen * 0.2, 12), sockMat, p, { outline: false }); sock.position.y = -legLen * 0.8;
      const shoe = mesh(new T.SphereGeometry(legR * 1.45, 16, 12), shoeMat, p, { thick: 0.012 }); shoe.position.set(0, -legLen + legR * 0.62, legR * 0.5); shoe.scale.set(1, 0.6, 1.55);
      const sole = new T.Mesh(new T.CylinderGeometry(legR * 1.4, legR * 1.45, legR * 0.25, 16), toon('#2a2a30')); sole.position.set(0, -legLen + legR * 0.14, legR * 0.5); sole.scale.z = 1.55; p.add(sole);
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
          if (o.isMesh) { if (o.geometry && (!o.userData.outline || o.userData.ownGeo)) o.geometry.dispose(); }
        });
        this.textures.forEach(t => t.dispose()); this.materials.forEach(m => m.dispose());
        if (root.parent) root.parent.remove(root);
      }
    };
    return chibi;
  }

  return { build, toon, outline, gradient, mesh };
})();
