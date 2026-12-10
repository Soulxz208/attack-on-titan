/* Court3DScene — nhà thi đấu 3D: sàn gỗ bóng, vạch sân, lưới rung, bảng điểm lật số,
   khán đài + khán giả, băng rôn, ánh sáng ấm & bóng đổ, cùng các hiệu ứng (hạt, sóng xung kích, vệt sáng, vòng điểm rơi). */
G.COURT = { L: 9, W: 4.5, NET_TOP: 2.24, NET_BOT: 1.24, POST_Z: 5.0 };

G.Court3DScene = function (scene) {
  const T = THREE, C = G.COURT, B = G.Chibi3DBuilder;
  const api = { scene, time: 0, cheer: 0 };
  scene.background = new T.Color('#24170f');
  scene.fog = new T.Fog('#24170f', 30, 62);

  /* ---------- Ánh sáng ---------- */
  scene.add(new T.HemisphereLight(0xfff0d8, 0x5a3a22, 0.62));
  scene.add(new T.AmbientLight(0xffe6cc, 0.18));
  const sun = new T.DirectionalLight(0xfff1dc, 0.92);
  sun.position.set(5, 18, 9); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 12, bottom: -12, near: 1, far: 50 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  scene.add(sun); scene.add(sun.target);
  [-6, 6].forEach(x => { const pl = new T.PointLight(0xffd7a0, 0.35, 26); pl.position.set(x, 9, 1); scene.add(pl); });
  api.sun = sun;

  /* ---------- Sàn gỗ + vạch sân (canvas) ---------- */
  const FW = 34, FH = 22, cw = 2048, chh = 1325;
  const fc = document.createElement('canvas'); fc.width = cw; fc.height = chh; const f = fc.getContext('2d');
  const px = x => (x + FW / 2) / FW * cw, py = z => (z + FH / 2) / FH * chh, m = cw / FW;
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const plankH = 0.16 * m;
  for (let y = 0; y < chh; y += plankH) {
    let x = -rnd() * 300;
    while (x < cw) {
      const len = 220 + rnd() * 380, tone = 0.86 + rnd() * 0.2;
      f.fillStyle = `rgb(${Math.round(214 * tone)},${Math.round(150 * tone)},${Math.round(88 * tone)})`;
      f.fillRect(x, y, len, plankH);
      f.fillStyle = 'rgba(90,50,20,0.35)'; f.fillRect(x, y, 2, plankH);
      x += len;
    }
    f.fillStyle = 'rgba(80,45,20,0.25)'; f.fillRect(0, y, cw, 1.5);
  }
  // vùng sân tô nhẹ & khu tự do
  f.fillStyle = 'rgba(255,170,80,0.13)'; f.fillRect(px(-C.L), py(-C.W), C.L * 2 * m, C.W * 2 * m);
  f.fillStyle = 'rgba(60,30,10,0.08)'; f.fillRect(0, 0, cw, py(-C.W - 3)); f.fillRect(0, py(C.W + 3), cw, chh);
  // vạch sân cầu lông mờ (chi tiết nhà thi đấu đa năng)
  f.strokeStyle = 'rgba(255,220,80,0.35)'; f.lineWidth = 3;
  f.strokeRect(px(-6.7), py(-3.05), 13.4 * m, 6.1 * m);
  // vạch bóng chuyền
  f.strokeStyle = '#ffffff'; f.lineWidth = 0.07 * m;
  f.strokeRect(px(-C.L), py(-C.W), C.L * 2 * m, C.W * 2 * m);
  [[-3, -3], [3, 3], [0, 0]].forEach(([a]) => { f.beginPath(); f.moveTo(px(a), py(-C.W)); f.lineTo(px(a), py(C.W)); f.stroke(); });
  f.setLineDash([0.15 * m, 0.2 * m]);
  [-3, 3].forEach(a => { f.beginPath(); f.moveTo(px(a), py(-C.W - 1.75)); f.lineTo(px(a), py(-C.W)); f.moveTo(px(a), py(C.W)); f.lineTo(px(a), py(C.W + 1.75)); f.stroke(); });
  f.setLineDash([]);
  // logo giữa sân
  f.save(); f.globalAlpha = 0.18; f.fillStyle = '#ff7a1a'; f.font = `900 ${1.3 * m}px "Baloo 2", Arial Black`; f.textAlign = 'center'; f.textBaseline = 'middle';
  f.fillText('HOSHIZORA', px(-4.6), py(0)); f.fillText('ARENA', px(4.6), py(0)); f.restore();
  const floorTex = new T.CanvasTexture(fc); floorTex.anisotropy = 8;
  const floor = new T.Mesh(new T.PlaneGeometry(FW, FH), new T.MeshStandardMaterial({ map: floorTex, roughness: 0.38, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const outer = new T.Mesh(new T.PlaneGeometry(120, 120), new T.MeshLambertMaterial({ color: '#5a3a22' }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.01; scene.add(outer);

  /* ---------- Lưới, trụ, ăng-ten ---------- */
  const nc = document.createElement('canvas'); nc.width = 1024; nc.height = 104; const n = nc.getContext('2d');
  n.strokeStyle = 'rgba(20,20,24,0.95)'; n.lineWidth = 2.2;
  for (let x = 0; x <= 1024; x += 10.3) { n.beginPath(); n.moveTo(x, 0); n.lineTo(x, 104); n.stroke(); }
  for (let y = 0; y <= 104; y += 10.3) { n.beginPath(); n.moveTo(0, y); n.lineTo(1024, y); n.stroke(); }
  n.fillStyle = '#fafafa'; n.fillRect(0, 0, 1024, 7); n.fillRect(0, 99, 1024, 5);
  const netTex = new T.CanvasTexture(nc); netTex.anisotropy = 8;
  const netW = C.POST_Z * 2 - 0.1, netH = C.NET_TOP - C.NET_BOT;
  const netGeo = new T.PlaneGeometry(netW, netH, 60, 8);
  const net = new T.Mesh(netGeo, new T.MeshBasicMaterial({ map: netTex, transparent: true, side: T.DoubleSide, alphaTest: 0.25, depthWrite: false }));
  net.rotation.y = Math.PI / 2; net.position.set(0, C.NET_BOT + netH / 2, 0); scene.add(net);
  const netBase = Float32Array.from(netGeo.attributes.position.array);
  const tape = new T.Mesh(new T.BoxGeometry(0.035, 0.07, netW), new T.MeshLambertMaterial({ color: '#ffffff' }));
  tape.position.set(0, C.NET_TOP - 0.035, 0); tape.castShadow = true; scene.add(tape);
  const postMat = B.toon('#e8e8ee'), padMat = B.toon('#ff7a1a');
  [-1, 1].forEach(s => {
    const post = B.mesh(new T.CylinderGeometry(0.06, 0.06, 2.6, 12), postMat, scene); post.position.set(0, 1.3, s * C.POST_Z);
    const pad = B.mesh(new T.CylinderGeometry(0.15, 0.15, 1.8, 14), padMat, scene); pad.position.set(0, 0.9, s * C.POST_Z);
    const base = B.mesh(new T.BoxGeometry(0.6, 0.12, 0.6), B.toon('#2a2a32'), scene); base.position.set(0, 0.06, s * C.POST_Z);
    const ac = document.createElement('canvas'); ac.width = 8; ac.height = 64; const a = ac.getContext('2d');
    for (let i = 0; i < 8; i++) { a.fillStyle = i % 2 ? '#ffffff' : '#e11d2a'; a.fillRect(0, i * 8, 8, 8); }
    const ant = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 1.8, 6), new T.MeshBasicMaterial({ map: new T.CanvasTexture(ac) }));
    ant.position.set(0, C.NET_BOT + 0.9, s * C.W); scene.add(ant);
  });
  let netImp = [];
  api.net = {
    mesh: net,
    shake(z, y, amp) { netImp.push({ lx: -z, ly: y - net.position.y, a: amp, t: 0 }); if (netImp.length > 4) netImp.shift(); }
  };

  /* ---------- Khán đài & khán giả ---------- */
  const standMat = B.toon('#3b3f52'), stepMat = B.toon('#4b5068');
  const crowdPos = [];
  for (let i = 0; i < 5; i++) {
    const hgt = 0.55 * (i + 1), z = -8.6 - i * 1.25;
    const st = new T.Mesh(new T.BoxGeometry(40, hgt, 1.25), i % 2 ? standMat : stepMat); st.position.set(0, hgt / 2, z); st.receiveShadow = true; scene.add(st);
    for (let x = -18; x <= 18; x += 0.85 + (i % 2) * 0.1) if (Math.random() < 0.82) crowdPos.push([x + Math.random() * 0.3, hgt, z + 0.1]);
    [-1, 1].forEach(s => {
      const side = new T.Mesh(new T.BoxGeometry(1.25, hgt, 16), i % 2 ? standMat : stepMat);
      side.position.set(s * (14.6 + i * 1.25), hgt / 2, -0.5); side.receiveShadow = true; scene.add(side);
      for (let zz = -7.5; zz <= 6.5; zz += 0.9) if (Math.random() < 0.7) crowdPos.push([s * (14.6 + i * 1.25), hgt, zz + Math.random() * 0.3, s]);
    });
  }
  const railMat = B.toon('#202330');
  const rail = new T.Mesh(new T.BoxGeometry(40, 0.9, 0.12), railMat); rail.position.set(0, 0.45, -7.95); scene.add(rail);
  const nC = crowdPos.length;
  const bodyI = new T.InstancedMesh(new T.CapsuleGeometry(0.17, 0.3, 3, 8), new T.MeshToonMaterial({ gradientMap: B.gradient() }), nC);
  const headI = new T.InstancedMesh(new T.SphereGeometry(0.17, 10, 8), new T.MeshToonMaterial({ gradientMap: B.gradient() }), nC);
  const shirt = ['#ff7a1a', '#17171c', '#f4f4f5', '#14b8a6', '#c81e2c', '#eab308', '#4c1d95', '#2563eb', '#ff7a1a', '#17171c'];
  const hairC = ['#1b1b22', '#3b2a1e', '#6b4a2a', '#d9a441', '#2b2b33'];
  const col = new T.Color(), mtx = new T.Matrix4(), q = new T.Quaternion(), sc1 = new T.Vector3(1, 1, 1);
  const crowd = crowdPos.map((p, i) => {
    bodyI.setColorAt(i, col.set(shirt[i % shirt.length]));
    headI.setColorAt(i, col.set(Math.random() < 0.85 ? hairC[i % hairC.length] : '#ffd9b8'));
    return { x: p[0], y: p[1], z: p[2], ph: Math.random() * 6.28, sp: 4 + Math.random() * 4, face: p[3] ? -p[3] * Math.PI / 2 : 0 };
  });
  scene.add(bodyI); scene.add(headI);
  function updateCrowd(t) {
    const amp = 0.04 + api.cheer * 0.22;
    crowd.forEach((c, i) => {
      const b = Math.max(0, Math.sin(t * c.sp + c.ph)) * amp;
      q.setFromAxisAngle(new T.Vector3(0, 1, 0), c.face);
      mtx.compose(new T.Vector3(c.x, c.y + 0.32 + b, c.z), q, sc1); bodyI.setMatrixAt(i, mtx);
      mtx.compose(new T.Vector3(c.x, c.y + 0.72 + b, c.z), q, sc1); headI.setMatrixAt(i, mtx);
    });
    bodyI.instanceMatrix.needsUpdate = true; headI.instanceMatrix.needsUpdate = true;
  }

  /* ---------- Tường & băng rôn ---------- */
  const wall = new T.Mesh(new T.PlaneGeometry(60, 14), B.toon('#e9dcc4')); wall.position.set(0, 7, -15.2); scene.add(wall);
  const wallLow = new T.Mesh(new T.PlaneGeometry(60, 3.2), B.toon('#6b4a2c')); wallLow.position.set(0, 1.6, -15.15); scene.add(wallLow);
  [-1, 1].forEach(s => { const w2 = new T.Mesh(new T.PlaneGeometry(40, 14), B.toon('#e2d3b8')); w2.position.set(s * 21, 7, 0); w2.rotation.y = -s * Math.PI / 2; scene.add(w2); });
  function banner(text, sub, w, h, bg, fg, pos, rotY) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = fg; x.lineWidth = 10; x.strokeRect(12, 12, c.width - 24, c.height - 24);
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `900 ${c.height * (sub ? 0.46 : 0.6)}px "Baloo 2", Arial Black`; x.fillText(text, c.width / 2, c.height * (sub ? 0.42 : 0.52));
    if (sub) { x.font = `800 ${c.height * 0.2}px "Baloo 2", Arial Black`; x.fillText(sub, c.width / 2, c.height * 0.8); }
    const m2 = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: new T.CanvasTexture(c) }));
    m2.position.copy(pos); if (rotY) m2.rotation.y = rotY; scene.add(m2); return m2;
  }
  banner('BAY LÊN NÀO!', '— FLY —', 9, 2.6, '#16161c', '#ff8a1f', new T.Vector3(0, 8.2, -15.1));
  banner('HOSHIZORA', 'Không bao giờ gục ngã', 6, 1.3, '#ff7a1a', '#16161c', new T.Vector3(-9.5, 6.2, -15.1));
  banner('KIÊN CƯỜNG', 'Đỡ — Chuyền — Đập', 6, 1.3, '#f4f4f5', '#14b8a6', new T.Vector3(9.5, 6.2, -15.1));
  banner('BAY LÊN NÀO!', null, 6.5, 0.85, '#16161c', '#ff8a1f', new T.Vector3(-6.5, 0.48, -7.88));
  banner('FIGHT!', null, 4, 0.85, '#ff7a1a', '#16161c', new T.Vector3(1.2, 0.48, -7.88));
  banner('PHÒNG THỦ!', null, 5.5, 0.85, '#f4f4f5', '#c81e2c', new T.Vector3(7.6, 0.48, -7.88));

  /* ---------- Bảng điểm 3D lật số ---------- */
  const sb = new T.Group(); sb.position.set(4.6, 0, -6.7); scene.add(sb);
  const legM = B.toon('#2a2a33');
  [-1, 1].forEach(s => { const l = B.mesh(new T.BoxGeometry(0.08, 1.1, 0.08), legM, sb); l.position.set(s * 1.1, 0.55, 0); });
  const frame = B.mesh(new T.BoxGeometry(2.6, 1.35, 0.18), B.toon('#1d1f2b'), sb); frame.position.y = 1.65;
  function digitTex(v, bg) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 256, 256); x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, 126, 256, 4);
    x.fillStyle = '#ffffff'; x.font = '900 190px "Baloo 2", Arial Black'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(v), 128, 140);
    return new T.CanvasTexture(c);
  }
  function labelTex(t, bg, fg) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 256, 64); x.fillStyle = fg; x.font = '800 36px "Baloo 2", Arial Black'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 128, 34);
    return new T.CanvasTexture(c);
  }
  const panels = [-1, 1].map(s => {
    const pm = new T.Mesh(new T.PlaneGeometry(1.05, 0.95), new T.MeshBasicMaterial({ map: digitTex(0, '#333') }));
    pm.position.set(s * 0.6, 1.55, 0.1); sb.add(pm);
    const lab = new T.Mesh(new T.PlaneGeometry(1.05, 0.24), new T.MeshBasicMaterial({ map: labelTex('', '#333', '#fff') }));
    lab.position.set(s * 0.6, 2.16, 0.1); sb.add(lab);
    return { pm, lab, val: 0, bg: '#333', flip: 0, pend: null };
  });
  api.scoreboard = {
    group: sb,
    setTeams(names, colors, fgs) {
      panels.forEach((p, i) => { p.bg = colors[i]; p.lab.material.map.dispose(); p.lab.material.map = labelTex(names[i], colors[i], fgs[i] || '#fff');
        p.pm.material.map.dispose(); p.pm.material.map = digitTex(0, colors[i]); p.val = 0; });
    },
    set(i, v) { const p = panels[i]; if (p.val === v) return; p.val = v; p.pend = v; p.flip = 0.0001; }
  };
  function updateBoard(dt) {
    panels.forEach(p => {
      if (!p.flip) return;
      p.flip += dt * 4;
      if (p.flip >= 0.5 && p.pend !== null) { p.pm.material.map.dispose(); p.pm.material.map = digitTex(p.pend, p.bg); p.pend = null; }
      p.pm.rotation.x = Math.sin(Math.min(1, p.flip) * Math.PI) * -1.45;
      if (p.flip >= 1) { p.flip = 0; p.pm.rotation.x = 0; }
    });
  }

  /* ---------- Hiệu ứng: vòng điểm rơi, vòng timing, vòng chọn, tâm ngắm ---------- */
  const addMat = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  function flatRing(r1, r2, c, o) { const m2 = new T.Mesh(new T.RingGeometry(r1, r2, 48), addMat(c, o)); m2.rotation.x = -Math.PI / 2; return m2; }
  const land = new T.Group(); scene.add(land);
  const landRing = flatRing(0.42, 0.52, '#ffe08a', 0.9), landDisc = new T.Mesh(new T.CircleGeometry(0.42, 40), addMat('#ffb347', 0.22));
  landDisc.rotation.x = -Math.PI / 2; land.add(landRing); land.add(landDisc);
  const timing = flatRing(0.47, 0.55, '#ffffff', 0.85); land.add(timing);
  land.position.y = 0.025;
  const sel = new T.Group(); scene.add(sel);
  sel.add(flatRing(0.48, 0.6, '#38bdf8', 0.9)); sel.children[0].position.y = 0.03;
  const arrow = new T.Mesh(new T.ConeGeometry(0.14, 0.3, 4), new T.MeshBasicMaterial({ color: '#38bdf8' })); arrow.rotation.x = Math.PI; sel.add(arrow);
  const aim = new T.Group(); scene.add(aim);
  aim.add(flatRing(0.35, 0.45, '#ff3355', 0.95));
  const cross = new T.Mesh(new T.PlaneGeometry(1.2, 0.06), addMat('#ff3355', 0.9)); cross.rotation.x = -Math.PI / 2; aim.add(cross);
  const cross2 = cross.clone(); cross2.rotation.z = Math.PI / 2; aim.add(cross2); aim.position.y = 0.03;
  const blob = new T.Mesh(new T.CircleGeometry(0.22, 24), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.015; scene.add(blob);
  land.visible = sel.visible = aim.visible = blob.visible = false;
  api.markers = { land, landRing, timing, sel, arrow, aim, blob };

  /* ---------- Hạt ánh sáng ---------- */
  const NP = 900, pGeo = new T.BufferGeometry(), pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3);
  const pv = new Float32Array(NP * 3), pl = new Float32Array(NP);
  for (let i = 0; i < NP; i++) pPos[i * 3 + 1] = -100;
  pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new T.BufferAttribute(pCol, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; const dx = dot.getContext('2d');
  const rg = dx.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.8)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  dx.fillStyle = rg; dx.fillRect(0, 0, 64, 64);
  const pts = new T.Points(pGeo, new T.PointsMaterial({ size: 0.22, map: new T.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  pts.frustumCulled = false; scene.add(pts);
  let pIdx = 0;
  function burst(pos, color, count, speed, up) {
    const c = new T.Color(color), hsl = {}; c.getHSL(hsl);
    for (let k = 0; k < count; k++) {
      const i = pIdx; pIdx = (pIdx + 1) % NP;
      pPos[i * 3] = pos.x; pPos[i * 3 + 1] = pos.y; pPos[i * 3 + 2] = pos.z;
      const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 2 - 1), s = speed * (0.35 + Math.random() * 0.75);
      pv[i * 3] = Math.sin(ph) * Math.cos(th) * s; pv[i * 3 + 1] = Math.abs(Math.cos(ph)) * s * (up || 1) + (up ? 2 : 0); pv[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * s;
      const cc = color === 'rainbow' ? new T.Color().setHSL(Math.random(), 1, 0.6) : new T.Color().setHSL(hsl.h + (Math.random() - 0.5) * 0.06, hsl.s, Math.min(0.85, hsl.l + Math.random() * 0.25));
      pCol[i * 3] = cc.r; pCol[i * 3 + 1] = cc.g; pCol[i * 3 + 2] = cc.b; pl[i] = 0.6 + Math.random() * 0.7;
    }
  }
  function updateParticles(dt) {
    for (let i = 0; i < NP; i++) {
      if (pl[i] <= 0) continue;
      pl[i] -= dt;
      if (pl[i] <= 0) { pPos[i * 3 + 1] = -100; continue; }
      pv[i * 3 + 1] -= 6 * dt;
      pPos[i * 3] += pv[i * 3] * dt; pPos[i * 3 + 1] += pv[i * 3 + 1] * dt; pPos[i * 3 + 2] += pv[i * 3 + 2] * dt;
      if (pPos[i * 3 + 1] < 0.02) { pPos[i * 3 + 1] = 0.02; pv[i * 3 + 1] *= -0.4; }
      const fade = Math.min(1, pl[i] * 2); pCol[i * 3] *= 0.995 + 0.005 * fade; pCol[i * 3 + 1] *= 0.993; pCol[i * 3 + 2] *= 0.993;
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  }

  /* ---------- Sóng xung kích ---------- */
  const shocks = [];
  for (let i = 0; i < 6; i++) { const s = flatRing(0.7, 0.95, '#ffffff', 0); s.visible = false; scene.add(s); shocks.push({ m: s, t: 1 }); }
  function shock(pos, color, size) {
    const s = shocks.find(o => o.t >= 1) || shocks[0];
    s.t = 0; s.size = size || 3; s.m.visible = true; s.m.material.color.set(color); s.m.position.set(pos.x, 0.04, pos.z);
  }
  function updateShocks(dt) {
    shocks.forEach(s => { if (s.t >= 1) return; s.t += dt * 2.2; const k = Math.min(1, s.t);
      s.m.scale.setScalar(0.2 + k * s.size); s.m.material.opacity = (1 - k) * 0.95; if (k >= 1) s.m.visible = false; });
  }

  /* ---------- Vệt sáng (ribbon trail) ---------- */
  const TN = 26, tGeo = new T.BufferGeometry(), tPos = new Float32Array(TN * 2 * 3), tCol = new Float32Array(TN * 2 * 3);
  const idx = []; for (let i = 0; i < TN - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  tGeo.setIndex(idx); tGeo.setAttribute('position', new T.BufferAttribute(tPos, 3)); tGeo.setAttribute('color', new T.BufferAttribute(tCol, 3));
  const trail = new T.Mesh(tGeo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
  trail.frustumCulled = false; scene.add(trail);
  const hist = [];
  api.trail = {
    color: new T.Color('#ffffff'), width: 0.12,
    push(p, camPos) {
      hist.unshift(p.clone()); if (hist.length > TN) hist.pop();
      const side = new T.Vector3();
      for (let i = 0; i < TN; i++) {
        const a = hist[Math.min(i, hist.length - 1)], b = hist[Math.min(i + 1, hist.length - 1)];
        const dir = new T.Vector3().subVectors(a, b); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
        side.crossVectors(dir, new T.Vector3().subVectors(camPos, a)).normalize().multiplyScalar(this.width * (1 - i / TN));
        tPos.set([a.x + side.x, a.y + side.y, a.z + side.z], i * 6); tPos.set([a.x - side.x, a.y - side.y, a.z - side.z], i * 6 + 3);
        const k = (1 - i / TN) * 0.9;
        tCol.set([this.color.r * k, this.color.g * k, this.color.b * k], i * 6); tCol.set([this.color.r * k, this.color.g * k, this.color.b * k], i * 6 + 3);
      }
      tGeo.attributes.position.needsUpdate = true; tGeo.attributes.color.needsUpdate = true;
    },
    clear() { hist.length = 0; tCol.fill(0); tGeo.attributes.color.needsUpdate = true; },
    mesh: trail
  };

  api.fx = { burst, shock };
  api.update = function (dt) {
    api.time += dt;
    api.cheer = Math.max(0, api.cheer - dt * 0.4);
    updateCrowd(api.time); updateBoard(dt); updateParticles(dt); updateShocks(dt);
    // rung lưới
    const pos = netGeo.attributes.position.array;
    if (netImp.length) {
      for (let i = 0; i < pos.length; i += 3) {
        let d = 0; const x = netBase[i], y = netBase[i + 1];
        netImp.forEach(im => { const dd = (x - im.lx) ** 2 + (y - im.ly) ** 2 * 2; d += im.a * Math.exp(-dd / 1.4) * Math.sin(im.t * 32) * Math.exp(-im.t * 4); });
        pos[i + 2] = d;
      }
      netImp.forEach(im => im.t += dt); netImp = netImp.filter(im => im.t < 1.2);
      if (!netImp.length) for (let i = 2; i < pos.length; i += 3) pos[i] = 0;
      netGeo.attributes.position.needsUpdate = true;
    }
    const mk = api.markers; mk.arrow.position.y = mk.arrowBase + Math.sin(api.time * 6) * 0.06 || 0;
    mk.landRing.material.opacity = 0.65 + Math.sin(api.time * 10) * 0.25;
  };
  return api;
};
