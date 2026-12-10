/* TeamAI — điều khiển trận đấu 4v4: giao bóng, chu trình 3 chạm (đỡ → chuyền → đập), chắn bóng (stuff / one-touch / block-out),
   AI di chuyển & tính thời điểm nhảy, người chơi điều khiển + auto-switch, Khí Thế & Tuyệt kỹ, tính điểm. */
(function () {
  const T = THREE, GP = 20;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const QMUL = { P: 1.12, G: 1, B: 0.74 };
  const QTXT = { P: 'PERFECT!', G: 'GOOD', B: 'BAD' };
  const FORM = {
    receive: { S: [1.3, 1.0], MB: [3.7, -2.2], WS: [5.3, 2.3], Li: [6.1, -0.4] },
    base: { S: [1.0, 1.0], MB: [1.0, -1.2], WS: [5.0, 2.5], Li: [6.0, -1.2] },
    serveTeam: { S: [1.2, 1.2], MB: [1.0, -1.4], WS: [4.8, 2.4], Li: [5.8, -0.8] }
  };

  G.Match = class {
    constructor(app, cfg) {
      this.app = app; this.court = app.court; this.scene = app.scene; this.cfg = cfg;
      this.diff = cfg.diff; this.target = cfg.target || 11; this.auto = !!cfg.auto;
      this.ball = new G.Ball(this.scene);
      this.time = 0; this.timeScale = 1; this.slowT = 0; this.hitstop = 0; this.phase = 'intro'; this.phaseT = 0;
      this.teams = [this.makeTeam(cfg.home, 0, -1, true), this.makeTeam(cfg.away, 1, 1, false)];
      this.players = this.teams[0].players.concat(this.teams[1].players);
      this.control = null; this.aim = V(6, 0, 0); this.pl = null; this.attack = null;
      this.lastTouchTeam = null; this.lastToucher = null; this.jBuf = -9; this.jBufErr = 1;
      const HP = this.teams[0].players;
      this.hero = HP.find(p => p.slot === 'WS') || HP.find(p => p.slot !== 'S' && p.slot !== 'Li') || HP[0];
      this.control = this.hero;
      this.serving = this.teams[0]; this.ending = false; this.rallies = 0;
      this.teams.forEach(t => t.players.forEach(p => { const s = this.spot(t, p.slot, 'base'); p.pos.copy(s); p.target = s.clone(); }));
      this.court.scoreboard.setTeams([this.teams[0].short, this.teams[1].short], [this.teams[0].color, this.teams[1].color], [this.teams[0].fg, this.teams[1].fg]);
      this.court.markers.land.visible = false; this.court.markers.aim.visible = false; this.court.markers.blob.visible = true;
      this.court.trail.clear();
    }
    makeTeam(def, idx, side, human) {
      const ids = def.lineup.map(e => e.id), fx = G.SkillSystem.bondFx(ids);
      const sc = G.SCHOOLS[def.school] || G.SCHOOLS.friendly;
      const team = { idx, side, human, name: def.name, short: sc.name.toUpperCase().slice(0, 10), color: sc.jersey === '#f2f2f2' || sc.jersey.startsWith('#f') ? sc.trim : sc.jersey,
        fg: '#fff', score: 0, touches: 0, hype: 0, armed: null, fx, bonds: G.SkillSystem.activeBonds(ids), serverIdx: 0, attackPlan: null,
        stats: { kills: 0, blocks: 0, aces: 0, digs: 0, saves: 0, errors: 0 } };
      if (team.color === '#17171c' || team.color === '#141416') { team.color = '#1d1d24'; }
      team.players = def.lineup.map(e => this.makePlayer(team, e, fx));
      team.rot = team.players.filter(p => p.slot !== 'Li');
      team.hypeMul = 1 + fx.hype;
      return team;
    }
    makePlayer(team, e, fx) {
      const c = G.CHAR[e.id], st = G.SkillSystem.effStats(e.id, e.lv || 1, e.star || 1, fx);
      const chibi = G.Chibi3DBuilder.build(c, { libero: e.slot === 'Li' });
      this.scene.add(chibi.group);
      const cap = k => Math.min(st[k], 165);
      const dm = team.human ? 1 : this.diff.speed;
      return { team, c, slot: e.slot, st, chibi, pos: V(0, 0, 0), vel: V(0, 0, 0), target: null, jy: 0, jv: 0, air: false,
        yaw: team.side < 0 ? Math.PI / 2 : -Math.PI / 2, spd: (3.3 + cap('spd') * 0.029) * dm, jumpH: 0.38 + cap('jmp') * 0.0082,
        reach: c.h * 1.28, skill: G.SkillSystem.skillOf(c), act: null, actT: 0, clock: Math.random() * 9, state: 'free', stateT: 0,
        waitT: 0, jumpAt: null, jumpErr: 0.1, airAnim: 'block', cele: 0, mood: null, hypeMul: c.hype || 1,
        stats: { kills: 0, blocks: 0, aces: 0, digs: 0, saves: 0 } };
    }
    other(t) { return t === this.teams[0] ? this.teams[1] : this.teams[0]; }
    bySide(s) { return s < 0 ? this.teams[0] : this.teams[1]; }
    W(t, d, z, y) { return V(t.side * d, y || 0, z); }
    spot(t, slot, mode) { const f = FORM[mode][slot] || FORM.base.WS; return this.W(t, f[0], f[1]); }
    tApex(p) { return Math.sqrt(2 * p.jumpH / GP); }
    // người chơi chỉ điều khiển chủ công: giao bóng, đỡ bước 1 và chuyền hai do AI làm
    isHuman(p) {
      if (this.auto || p !== this.control || !p.team.human) return false;
      if (this.phase === 'serve' && this.server === p) return false;
      const pl = this.pl;
      if (this.phase === 'rally' && pl && pl.team === p.team && pl.assigned === p && pl.n < 2) return false;
      return true;
    }
    humanTeam() { return this.teams[0]; }

    /* ---------------- Vòng lặp ---------------- */
    update(dtReal) {
      if (this.slowT > 0) { this.slowT -= dtReal; if (this.slowT <= 0) this.timeScale = 1; }
      let dt = Math.min(0.05, dtReal) * this.timeScale * 1.15; // nhịp trận nhanh hơn 15%
      if (this.hitstop > 0) { this.hitstop -= dtReal; dt = 0; }
      this.time += dt; this.phaseT += dt;
      this.input(dtReal);
      switch (this.phase) {
        case 'intro': if (this.phaseT > 0.9) this.startServe(this.serving); break;
        case 'serve': this.updateServe(dt); break;
        case 'rally': this.updateRally(dt); break;
        case 'point': this.ballIdle(dt); if (this.phaseT > (this.ending ? 2.4 : 1.5)) { if (this.ending) this.finish(); else this.startServe(this.serving); } break;
        case 'end': this.ballIdle(dt); break;
      }
      this.updatePlayers(dt);
      this.updateMarkers(dtReal);
      this.app.ui.hud(this);
    }
    ballIdle(dt) { const ev = []; this.ball.step(dt, ev); }

    /* ---------------- Đầu vào người chơi ---------------- */
    input(dtReal) {
      const I = this.app.input; if (this.auto) return;
      const H = this.humanTeam();
      if (I.pressed('skill')) this.activateSkill(H);
      const p = this.control; if (!p || !this.isHuman(p)) return;
      const ax = I.worldAxis();
      // ngắm khi giao bóng / đập bóng
      const aiming = (this.phase === 'serve' && this.server === p && !this.sv.hit) || (this.pl && this.pl.n === 2 && H.attackPlan && H.attackPlan.a === p);
      this.aiming = aiming;
      if (aiming) {
        const O = this.other(H);
        this.aim.x = clamp(this.aim.x + ax.x * 7 * dtReal, O.side > 0 ? 0.8 : -9.2, O.side > 0 ? 9.2 : -0.8);
        this.aim.z = clamp(this.aim.z + ax.z * 7 * dtReal, -4.3, 4.3);
      }
      if (I.pressed('pass')) {
        if (this.phase === 'serve' && this.server === p) this.serveInput('pass');
        else { this.jBuf = this.time; this.jBufErr = this.pl && this.pl.tC ? this.time - this.pl.tC : 1; }
      }
      if (I.pressed('jump')) this.humanJump(p);
      if (I.pressed('dive') && p.state === 'free' && !p.air && this.phase === 'rally') {
        let dir = V(ax.x, 0, ax.z);
        if (dir.lengthSq() < 0.01 && this.pl && this.pl.P) dir = V(this.pl.P.x - p.pos.x, 0, this.pl.P.z - p.pos.z);
        if (dir.lengthSq() < 0.01) dir = V(-p.team.side, 0, 0);
        this.dive(p, dir.normalize());
      }
    }
    humanJump(p) {
      if (this.phase === 'serve' && this.server === p) { this.serveInput('jump'); return; }
      if (this.phase !== 'rally' || p.air || p.state !== 'free') return;
      const H = p.team, ap = H.attackPlan;
      if (this.pl && this.pl.team === H && this.pl.n === 1 && this.pl.assigned === p && d2(this.ball.p, p.pos) < 1.6 && Math.abs(p.pos.x) < 2.6) {
        this.dumpReq = this.time; // chuyền hai đánh lén
      }
      if (ap && ap.a === p) { p.jumpErr = Math.abs(this.time + this.tApex(p) - ap.tHit); p.airAnim = 'spikeWind'; }
      else p.airAnim = (this.attack && this.attack.team !== H) || (this.other(H).attackPlan) ? 'block' : 'spikeWind';
      this.jump(p);
    }
    jBufValid() { return this.time - this.jBuf < 0.3; }
    judge(err) { err = Math.abs(err); return err < 0.1 ? 'P' : err < 0.22 ? 'G' : 'B'; }

    activateSkill(team) {
      if (team.hype < 100 || team.armed) return;
      let p = team.human && this.control && !this.auto ? this.control : null;
      if (!p || p.slot === 'Li' && !team.players.some(x => x === p)) p = null;
      if (!p) p = team.players.slice().sort((a, b) => (G.RARITY[b.c.rarity].rank - G.RARITY[a.c.rarity].rank) || (b.skill.basic ? -1 : 1))[0];
      team.armed = { p, skill: p.skill }; team.hype = 0;
      G.AudioManager.play('hype');
      this.app.ui.pop(team.human ? 'TUYỆT KỸ SẴN SÀNG!' : 'ĐỐI THỦ NẠP TUYỆT KỸ!', p.pos.clone().setY(p.c.h + 0.6), team.human ? 'gold' : 'red');
      this.court.fx.burst(p.pos.clone().setY(1), p.skill.color, 40, 3, 1);
    }
    armedFor(p, trig) { const a = p.team.armed; return a && a.p === p && a.skill.trig.includes(trig) ? a.skill : null; }
    consumeSkill(p, trig) {
      const sk = this.armedFor(p, trig); if (!sk) return null;
      p.team.armed = null;
      G.SkillSystem.cutIn(p.c, sk, !p.team.human);
      this.timeScale = 0.28; this.slowT = 1.0;
      this.app.cinematic(p.pos.clone().setY(p.c.h * 0.8 + p.jy), p.team.side, 1.15);
      this.court.fx.burst(p.pos.clone().setY(p.c.h + p.jy), sk.color, 90, 6, 1);
      this.court.fx.shock(p.pos, sk.color, 5);
      p.chibi.setExpression('determined'); p.mood = 1.5;
      return sk;
    }
    addHype(team, v, p) {
      if (team.armed) return;
      const before = team.hype;
      team.hype = Math.min(100, team.hype + v * team.hypeMul * (p ? p.hypeMul : 1));
      if (before < 100 && team.hype >= 100) {
        G.AudioManager.play('hype');
        if (!team.human || this.auto) setTimeout(() => this.activateSkill(team), 600 + Math.random() * 1500);
      }
    }

    /* ---------------- Giao bóng ---------------- */
    startServe(T) {
      this.phase = 'serve'; this.phaseT = 0; this.serving = T; this.rallies++;
      this.teams.forEach(t => { t.touches = 0; t.attackPlan = null; });
      this.attack = null; this.lastTouchTeam = null; this.lastToucher = null; this.pl = null; this.dumpReq = -9;
      const srv = T.rot[T.serverIdx % T.rot.length]; this.server = srv;
      this.teams.forEach(t => t.players.forEach(p => {
        p.target = this.spot(t, p.slot, t === T ? 'serveTeam' : 'receive'); p.jumpAt = null; p.cele = 0; p.state = 'free';
        p.chibi.setExpression('focus');
      }));
      srv.target = null; srv.pos.set(T.side * 9.9, 0, (Math.random() < 0.5 ? -1 : 1) * rand(0.8, 2.6)); srv.vel.set(0, 0, 0);
      srv.yaw = T.side < 0 ? Math.PI / 2 : -Math.PI / 2;
      this.sv = { tossed: false, hit: false, kind: null, hitH: 0, auto: rand(0.45, 0.9) };
      this.ball.held = srv; this.ball.live = false; this.ball.v.set(0, 0, 0); this.ball.spin = 0; this.ball.float = 0;
      const H = this.humanTeam();
      this.control = this.hero;
      this.aim.copy(this.W(this.other(H), 6.5, rand(-2, 2)));
      this.court.trail.clear(); G.AudioManager.play('whistle');
    }
    serveInput(btn) {
      const s = this.sv, srv = this.server;
      if (!s.tossed) this.toss(btn === 'jump' ? 'jump' : 'float');
      else if (!s.hit) { const err = (this.ball.p.y - s.hitH) / 6; this.doServe(srv, this.judge(err)); }
    }
    toss(kind) {
      const s = this.sv, srv = this.server, f = -srv.team.side, b = this.ball;
      s.tossed = true; s.kind = kind; b.held = null; b.live = true; b.spin = 0; b.float = 0; b.ft = 0;
      if (kind === 'jump') { b.v.set(f * 1.6, 6.4, 0); s.hitH = srv.reach + srv.jumpH * 0.95; }
      else { b.v.set(f * 0.15, 3.4, 0); s.hitH = srv.c.h * 1.32; }
      const pr = b.predict(s.hitH); s.tHit = this.time + pr.t;
      if (kind === 'jump') { srv.target = V(srv.pos.x + f * 1.9, 0, srv.pos.z); srv.jumpAt = s.tHit - this.tApex(srv); srv.airAnim = 'spikeWind'; }
      srv.act = 'serveToss'; srv.actT = 0.5; G.AudioManager.play('set');
    }
    updateServe(dt) {
      const s = this.sv, srv = this.server, b = this.ball;
      if (!s.tossed) {
        const fwd = -srv.team.side;
        b.p.set(srv.pos.x + fwd * 0.3, srv.c.h * 0.75, srv.pos.z + 0.15); b.mesh.position.copy(b.p);
        const humanSrv = this.isHuman(srv);
        if (!humanSrv && this.phaseT > s.auto) {
          const big = this.armedFor(srv, 'serve') || srv.st.pow > 74;
          this.toss(big ? 'jump' : 'float');
        } else if (humanSrv && this.phaseT > 8) this.toss('float');
        return;
      }
      const ev = []; b.step(dt, ev);
      if (!s.hit) {
        const humanSrv = this.isHuman(srv);
        if (!humanSrv && b.v.y < 0 && b.p.y <= s.hitH + 0.03) this.doServe(srv, this.aiQ(srv, 'pow', 0, 0.15));
        else if (humanSrv && b.v.y < 0 && b.p.y < s.hitH - 0.45) this.doServe(srv, 'B');
      }
      ev.forEach(e => { if (e.type === 'floor' && this.phase === 'serve') { this.lastTouchTeam = srv.team; this.point(this.other(srv.team), 'fault'); } });
    }
    doServe(srv, q) {
      const Tm = srv.team, O = this.other(Tm), b = this.ball, s = this.sv; s.hit = true;
      const sk = this.consumeSkill(srv, 'serve');
      let kind = s.kind;
      if (sk && sk.id === 'dual_serve') kind = Math.random() < 0.5 ? 'jump' : 'float';
      const pow = Math.min(srv.st.pow, 165);
      let speed = kind === 'jump' ? 14.5 + pow * 0.075 : 11 + pow * 0.035;
      speed *= (q === 'P' ? 1.1 : q === 'G' ? 1 : 0.86) * (sk ? 1 + (sk.mult - 1) * 0.6 : 1) * (Tm.human && !this.auto ? 1 : (Tm.human ? 1 : this.diff.power));
      let tgt = (this.isHuman(srv) ? this.aim.clone() : this.aiServeTarget(O));
      if (sk && (sk.id === 'thunder_serve' || sk.id === 'lefty_cannon')) tgt = this.W(O, 8.3, (Math.random() < 0.5 ? -1 : 1) * 3.6);
      const err = q === 'P' ? 0.25 : q === 'G' ? 0.7 : 1.5;
      tgt.x += rand(-err, err); tgt.z += rand(-err, err); tgt.y = b.R;
      let fault = q === 'B' && Math.random() < (Tm.human && !this.auto ? 0.3 : 0.2 + this.diff.err * 0.6);
      if (!Tm.human && q !== 'B' && Math.random() < this.diff.err * 0.18) fault = true;
      if (fault) { if (Math.random() < 0.5) tgt.x = O.side * rand(9.6, 10.8); else speed *= 1.25; }
      const opt = kind === 'jump' ? { spin: 0.45 } : { float: 1 };
      let time = Math.max(0.55, d2(b.p, tgt) / speed);
      b.launchTo(tgt, time, opt);
      for (let i = 0; i < 6 && !fault; i++) { const hn = b.heightAtNet(); if (hn === null || hn > G.COURT.NET_TOP + 0.25) break; time *= 1.12; b.launchTo(tgt, time, opt); }
      this.attack = { team: Tm, kind: 'serve', p: srv, power: speed, checked: true };
      this.lastTouchTeam = Tm; this.lastToucher = srv; this.lastServer = srv;
      srv.act = 'spikeHit'; srv.actT = 0.35; srv.target = this.spot(Tm, srv.slot, 'base');
      this.phase = 'rally'; this.phaseT = 0;
      G.AudioManager.play('serve');
      if (kind === 'jump') { this.hitstop = 0.06; this.app.shake(0.12); }
      this.setTrail(speed, sk);
      this.court.fx.burst(b.p, sk ? sk.color : '#ffffff', sk ? 50 : 12, 3);
      this.plan();
    }
    aiServeTarget(O) {
      const weak = O.players.slice().sort((a, b) => a.st.rcv - b.st.rcv)[0];
      if (Math.random() < 0.55) return V(clamp(weak.pos.x + rand(-1, 1), O.side > 0 ? 3 : -8.6, O.side > 0 ? 8.6 : -3), 0, clamp(weak.pos.z + rand(-1.5, 1.5), -4, 4));
      return this.W(O, rand(4.5, 8.3), rand(-3.9, 3.9));
    }

    /* ---------------- Rally ---------------- */
    updateRally(dt) {
      const ev = []; this.ball.step(dt, ev);
      let replan = false;
      ev.forEach(e => {
        if (e.type === 'cross') { this.teams.forEach(t => { t.touches = 0; }); this.other(this.bySide(e.side)).attackPlan = null; replan = true; }
        else if (e.type === 'net') { this.court.net.shake(e.z, e.y, Math.min(0.3, 0.05 + e.sp * 0.015)); G.AudioManager.play('net'); this.app.ui.pop('LƯỚI!', V(0, 2.6, e.z), 'white'); replan = true; }
        else if (e.type === 'tape') { this.court.net.shake(e.z, e.y, 0.12); G.AudioManager.play('net'); this.app.ui.pop('CHẠM MÉP LƯỚI!', V(0, 2.8, e.z), 'white'); }
        else if (e.type === 'floor') this.onFloor(e.pos, e.sp);
      });
      if (this.phase !== 'rally') return;
      this.checkBlock();
      if (replan) this.plan();
      this.checkContacts();
      if (this.phaseT > 30) this.onFloor(this.ball.p.clone(), 1);
    }

    plan() {
      const b = this.ball;
      this.players.forEach(p => { p.assigned = false; });
      const land = b.predict(b.R + 0.01);
      this.landPt = land.pos.clone(); this.landT = this.time + land.t;
      const Tm = this.bySide(this.landPt.x < 0 ? -1 : 1), O = this.other(Tm), n = Tm.touches;
      this.pl = { team: Tm, n, assigned: null, P: null, tC: null };
      const H = this.humanTeam();
      // đội không giữ bóng: chắn hoặc về vị trí phòng thủ
      O.players.forEach(p => { p.target = this.spot(O, p.slot, 'base'); p.jumpAt = null; });
      if (n >= 3 || !b.live) return;
      let a = null, P = null, tC = null;
      const elig = Tm.players.filter(p => !(n > 0 && p === this.lastToucher && this.lastTouchTeam === Tm));
      if (n === 2 && Tm.attackPlan && elig.includes(Tm.attackPlan.a)) {
        a = Tm.attackPlan.a; P = Tm.attackPlan.at; tC = Tm.attackPlan.tHit;
      } else {
        const hC = n === 1 ? 1.95 : 0.85;
        const pr = b.predict(hC); P = pr.pos.clone(); tC = this.time + pr.t;
        let best = -1e9;
        elig.forEach(p => {
          const travel = Math.max(0, d2(p.pos, P) - 0.6) / p.spd;
          let sc = (tC - this.time) - travel;
          if (n === 0 && p.slot === 'Li') sc += 0.25;
          if (n === 1 && p.slot === 'S') sc += 0.9;
          if (n === 0 && p.slot === 'S') sc -= 0.25;
          if (n === 2 && p.slot !== 'Li') sc += 0.2;
          if (Tm.human && !this.auto && p === this.hero) sc += n === 2 ? 0.6 : -0.45;
          if (sc > best) { best = sc; a = p; }
        });
        if (n === 1 && a) { const hc = a.c.h * 1.12 + 0.18; const pr2 = b.predict(hc); P = pr2.pos.clone(); tC = this.time + pr2.t; }
      }
      if (!a) return;
      a.assigned = true; this.pl.assigned = a; this.pl.P = P; this.pl.tC = tC;
      // mục tiêu di chuyển
      Tm.players.forEach(p => {
        if (p === a) { p.target = n === 2 ? this.approachPoint(p, P) : V(P.x, 0, P.z); p.waitT = Tm.human ? 0.08 : this.diff.react; return; }
        if (n === 0) p.target = p.target || this.spot(Tm, p.slot, 'base');
        else if (n === 1) {
          if (p.slot === 'MB') p.target = this.W(Tm, 2.8, clamp(P.z - 1.3, -3.6, 3.6));
          else if (p.slot === 'WS') p.target = this.W(Tm, 3.8, 3.3);
          else if (p.slot === 'Li') p.target = this.W(Tm, 5.8, 0);
          else p.target = this.W(Tm, 2.4, -2.6);
        } else p.target = this.W(Tm, p.slot === 'Li' ? 4.6 : 3.2, clamp(P.z * 0.4 + (p.slot === 'S' ? -1.6 : 1.6), -3.8, 3.8));
      });
      // chắn bóng của đội đối diện khi có pha tấn công đã chuyền
      if (n === 2 && Tm.attackPlan) {
        const ap = Tm.attackPlan, offs = ap.unblock ? 1.7 : 0;
        O.players.forEach(p => {
          if (p.slot === 'MB') p.target = this.W(O, 0.5, clamp(ap.at.z + offs, -4.2, 4.2));
          else if (p.slot === 'S') p.target = this.W(O, 0.55, clamp(ap.at.z + offs + (ap.at.z > 0 ? -0.65 : 0.65), -4.2, 4.2));
          else if (p.slot === 'Li') p.target = this.W(O, 6.2, clamp(-ap.at.z * 0.5, -3, 3));
          else p.target = this.W(O, 5.2, clamp(-ap.at.z * 0.8 + 1, -3.6, 3.6));
        });
      }
      this.scheduleAI();
      // biểu cảm
      if (this.attack && this.attack.team !== Tm && (this.attack.kind === 'spike' || this.attack.power > 17)) a.chibi.setExpression('surprised');
      else a.chibi.setExpression('focus');
      a.mood = 0.8;
    }
    approachPoint(p, at) { return V(at.x + p.team.side * 0.45, 0, at.z); }
    scheduleAI() {
      const Tm = this.pl && this.pl.team; if (!Tm) return;
      this.players.forEach(p => { if (p.jumpAt && this.isHuman(p)) p.jumpAt = null; });
      const ap = Tm.attackPlan;
      if (this.pl.n === 2 && ap) {
        if (!this.isHuman(ap.a)) {
          const errS = Tm.human ? 0.05 : 0.04 + this.diff.err * 0.25;
          ap.a.jumpErr = Math.abs(rand(-errS, errS)) + (ap.q === 'B' ? 0.12 : 0);
          ap.a.jumpAt = ap.tHit - this.tApex(ap.a) + rand(-errS, errS); ap.a.airAnim = 'spikeWind';
        }
        const O = this.other(Tm);
        O.players.forEach(p => {
          if ((p.slot !== 'MB' && p.slot !== 'S') || this.isHuman(p) && !this.armedFor(p, 'block')) return;
          const human = O.human;
          const err = human ? 0.06 : this.diff.react * 0.35;
          p.jumpAt = ap.tHit - this.tApex(p) + 0.05 + rand(-err, err) + (ap.kind === 'quick' ? 0.08 : 0);
          if (this.armedFor(p, 'block')) p.jumpAt = ap.tHit - this.tApex(p) + 0.05;
          p.airAnim = 'block';
        });
      }
    }

    checkContacts() {
      const pl = this.pl; if (!pl || !pl.team || !this.ball.live) return;
      const Tm = pl.team; if (Tm.touches >= 3) return;
      const cands = [pl.assigned];
      if (pl.n === 2 && this.control && this.control.team === Tm && this.control !== pl.assigned && Tm.human && !this.auto) cands.push(this.control);
      for (const p of cands) {
        if (!p) continue;
        if (Tm.touches > 0 && p === this.lastToucher && this.lastTouchTeam === Tm) continue;
        if (this.ball.p.x * Tm.side < -0.3) continue; // bóng còn ở sân đối phương
        const n = Tm.touches;
        let done = false;
        if (n === 2) done = this.tryAttack(p) || this.tryReceive(p, true);
        else if (n === 1) done = this.trySet(p) || this.tryReceive(p, false, true);
        else done = this.tryReceive(p);
        if (done) break;
      }
    }
    tryReceive(p, third, setBump) {
      const b = this.ball, dh = d2(b.p, p.pos);
      const armed = this.armedFor(p, 'dig');
      const reach = 0.95 + (p.state === 'dive' ? 0.95 : 0) + (armed ? 1.7 : 0);
      if (dh > reach || b.p.y > 2.0 || b.p.y < 0.1) return false;
      let q = null;
      if (armed) { this.consumeSkill(p, 'dig'); q = 'P'; if (dh > 0.9) { p.state = 'dive'; p.stateT = 0.4; p.diveDir = V(b.p.x - p.pos.x, 0, b.p.z - p.pos.z).normalize(); p.diveSpd = 5; } }
      else if (this.isHuman(p)) {
        if (this.jBufValid()) { q = this.judge(this.jBufErr); if (dh > 0.8 && q === 'P') q = 'G'; this.jBuf = -9; }
        else if (p.state === 'dive' && b.p.y < 1.1) q = 'G';
        else if (b.p.y < 0.4 && dh < 0.8) q = 'B';
        else return false;
      } else {
        if (b.speed < 12 && b.p.y > 1.05) return false;
        const inc = this.attack && this.attack.team !== p.team ? this.attack.power : 0;
        if (this.attack && this.attack.kind === 'spike' && inc > 15 && !third) {
          const pf = clamp((inc - 14) / 22 - Math.min(p.st.rcv, 165) / 320 + (p.team.human ? 0 : this.diff.err), 0, 0.65) * (p.team.human ? 0.6 : 1);
          if (Math.random() < pf) { this.shank(p); return true; }
        }
        q = this.aiQ(p, 'rcv', inc);
      }
      if (third) this.doFree(p, q); else this.doPass(p, q, setBump);
      return true;
    }
    trySet(p) {
      const b = this.ball, dh = d2(b.p, p.pos), setH = p.c.h * 1.12 + 0.18 + p.jy;
      if (dh > 0.95 || b.p.y > setH + 0.45 || b.p.y < setH - 0.75 || b.v.y > 0.5) return false;
      let q;
      if (this.isHuman(p)) {
        if (this.time - this.dumpReq < 0.6 && Math.abs(p.pos.x) < 2.6) { this.doDump(p); return true; }
        if (this.jBufValid()) { q = this.judge(this.jBufErr); this.jBuf = -9; }
        else if (b.p.y < setH - 0.5) q = p.st.set > 75 ? 'G' : 'B';
        else return false;
      } else {
        if (b.p.y > setH + 0.05) return false;
        if (!p.team.human && Math.abs(p.pos.x) < 1.8 && Math.random() < 0.06 + (1 - this.diff.err) * 0.05) { this.doDump(p); return true; }
        q = this.aiQ(p, 'set', 0);
      }
      const I = this.app.input, ax = I.worldAxis();
      const choice = this.isHuman(p) ? (ax.z < -0.3 ? 'quick' : ax.z > 0.3 ? 'high' : null) : null;
      this.doSet(p, q, choice);
      return true;
    }
    tryAttack(p) {
      const b = this.ball, dh = d2(b.p, p.pos);
      if (p.air) {
        const hand = p.reach + p.jy;
        if (dh < 1.1 && Math.abs(b.p.y - hand) < 0.62) { this.doSpike(p, this.judge(p.jumpErr)); return true; }
        return false;
      }
      if (b.v.y < 0 && b.p.y < p.c.h * 1.05 && dh < 1.0) { this.doFree(p, 'G'); return true; }
      return false;
    }
    aiQ(p, stat, incoming, bonus) {
      const s = Math.min(p.st[stat], 165) / 100;
      const hard = clamp((incoming - 12) / 14, 0, 1);
      const sc = s * 0.75 - hard * 0.45 + rand(-0.3, 0.3) - (p.team.human ? -0.08 : this.diff.err) + (bonus || 0);
      return sc > 0.55 ? 'P' : sc > 0.12 ? 'G' : 'B';
    }
    touch(p) {
      p.team.touches++; this.lastToucher = p; this.lastTouchTeam = p.team;
      p.chibi.setExpression('determined'); p.mood = 0.6;
    }

    doPass(p, q, setBump) {
      const Tm = p.team, b = this.ball;
      const inc = this.attack && this.attack.team !== Tm ? this.attack : null;
      this.touch(p);
      if (inc && (inc.kind === 'spike' || inc.kind === 'serve')) { p.stats.digs++; Tm.stats.digs++; }
      if (p.state === 'dive') { p.stats.saves++; Tm.stats.saves++; }
      let tgt;
      if (setBump) { // chạm 2 bằng đệm: đưa bóng cao lên lưới cho chủ công
        this.doSetLike(p, q === 'P' ? 'G' : 'B'); return;
      }
      const setter = Tm.players.find(x => x.slot === 'S' && x !== p) || Tm.players.filter(x => x !== p).sort((a, c) => Math.abs(a.pos.x) - Math.abs(c.pos.x))[0];
      tgt = this.W(Tm, 1.15, 0.5);
      const err = q === 'P' ? 0.25 : q === 'G' ? 0.95 : 2.4;
      const an = Math.random() * 6.28, r = Math.random() * err;
      tgt.x += Math.cos(an) * r; tgt.z += Math.sin(an) * r;
      let over = q === 'B' && Math.random() < 0.15;
      if (over) tgt.x = -Tm.side * rand(1.5, 5);
      else tgt.x = Tm.side * clamp(tgt.x * Tm.side, 0.6, 8);
      tgt.z = clamp(tgt.z, -5, 5);
      tgt.y = setter.c.h * 1.12 + 0.18;
      const time = (q === 'P' ? 1.15 : q === 'G' ? 1.3 : 1.45) + (over ? 0.2 : 0);
      b.launchTo(tgt, time, {});
      p.act = 'receive'; p.actT = 0.4;
      G.AudioManager.play('bump');
      this.popQ(p, q, inc ? (p.state === 'dive' ? 'CỨU BÓNG!' : 'ĐỠ BÓNG') : 'ĐỠ BÓNG');
      if (q === 'P') this.addHype(Tm, 9, p); else if (q === 'G') this.addHype(Tm, 4, p);
      if (inc && inc.kind === 'spike') this.addHype(Tm, 6, p);
      this.attack = null; this.setTrail(6);
      this.plan();
    }
    shank(p) {
      const b = this.ball; this.touch(p);
      const an = Math.random() * Math.PI * 2, tgt = V(p.pos.x + Math.cos(an) * rand(3, 6), b.R, p.pos.z + Math.sin(an) * rand(3, 6));
      if (tgt.x * p.team.side < 0.5) tgt.x = p.team.side * rand(4, 11);
      b.launchTo(tgt, rand(0.8, 1.1), {});
      p.act = 'receive'; p.actT = 0.4; G.AudioManager.play('bump');
      this.app.ui.pop('ĐỠ HỎNG!', p.pos.clone().setY(p.c.h + 0.7), 'red');
      this.attack = { team: this.other(p.team), kind: 'spike', p: this.lastAttacker, power: 10, checked: true };
      this.lastTouchTeam = p.team; this.setTrail(6); this.plan();
    }
    doSetLike(p, q) { this.doSet(p, q, 'high', true); }
    chooseAttacker(Tm, setter, q, choice) {
      const atk = Tm.players.filter(x => x !== setter && x.slot !== 'Li' && !(x === this.lastToucher && false));
      const armed = Tm.armed && atk.includes(Tm.armed.p) && Tm.armed.skill.trig.includes('spike') ? Tm.armed.p : null;
      const mb = atk.find(x => x.slot === 'MB'), ws = atk.find(x => x.slot === 'WS') || atk[0];
      if (Tm.human && !this.auto && atk.includes(this.hero)) return { a: this.hero, kind: this.hero.slot === 'MB' || this.hero.skill.id === 'lightning_quick' ? 'quick' : 'high' };
      if (armed) return { a: armed, kind: armed.skill.id === 'lightning_quick' || armed.slot === 'MB' ? 'quick' : 'high' };
      if (!atk.length) return null;
      if (choice === 'quick' && mb) return { a: mb, kind: 'quick' };
      if (choice === 'high' && ws) return { a: ws, kind: 'high' };
      if (choice === 'high') return { a: atk[0], kind: 'high' };
      if (q !== 'B' && mb && d2(mb.pos, this.W(Tm, 2.6, 0)) < 3.5 && Math.random() < (mb.st.pow > ws.st.pow ? 0.55 : 0.35)) return { a: mb, kind: 'quick' };
      return { a: ws || mb, kind: 'high' };
    }
    doSet(p, q, choice, bump) {
      const Tm = p.team, b = this.ball;
      this.touch(p);
      const sk = bump ? null : this.consumeSkill(p, 'set');
      if (sk) q = 'P';
      const ch = this.chooseAttacker(Tm, p, q, choice);
      if (!ch) { Tm.touches--; this.doFree(p, q); return; }
      const a = ch.a, quick = ch.kind === 'quick';
      let at = quick ? this.W(Tm, 0.95, clamp(p.pos.z + (p.pos.z > 0 ? -1.15 : 1.15), -3.8, 3.8)) : this.W(Tm, 1.3, a.slot === 'MB' ? -3.2 : 3.2);
      const err = q === 'P' ? 0.08 : q === 'G' ? 0.35 : 0.9;
      at.x += Tm.side * rand(0, err); at.z += rand(-err, err);
      if (at.x * Tm.side < 0.6) at.x = Tm.side * 0.6;
      at.y = a.reach + a.jumpH * 0.92;
      const time = (quick ? 0.62 : 1.12) + (q === 'B' ? 0.18 : 0);
      b.launchTo(at, time, {});
      const bonus = sk ? (sk.id === 'royal_toss' ? 1.35 : sk.id === 'pudding_brain' ? 1.1 : 1.15) : 1;
      Tm.attackPlan = { a, kind: ch.kind, at: at.clone(), tHit: this.time + time, q, bonus, unblock: !!(sk && sk.id === 'pudding_brain') };
      if (this.isHuman(a)) this.aim.copy(this.W(this.other(Tm), rand(5.5, 7.5), clamp(-at.z * 0.8, -3.5, 3.5)));
      p.act = bump ? 'receive' : 'set'; p.actT = 0.4;
      G.AudioManager.play(bump ? 'bump' : 'set');
      this.popQ(p, q, quick ? 'CÔNG NHANH!' : 'CHUYỀN BÓNG');
      if (q === 'P') this.addHype(Tm, 6, p);
      this.setTrail(7);
      this.plan();
    }
    doDump(p) {
      const Tm = p.team, O = this.other(Tm), b = this.ball;
      this.touch(p); Tm.touches = 3;
      const tgt = this.W(O, rand(1.0, 2.6), clamp(-p.pos.z + rand(-2, 2), -4, 4), b.R);
      b.launchTo(tgt, 0.6, {});
      this.attack = { team: Tm, kind: 'dump', p, power: 10, checked: false };
      p.act = 'set'; p.actT = 0.4; G.AudioManager.play('set');
      this.app.ui.pop('CHUYỀN HAI ĐÁNH LÉN!', p.pos.clone().setY(p.c.h + 0.8), 'gold');
      this.lastAttacker = p; this.plan();
    }
    doFree(p, q) {
      const Tm = p.team, O = this.other(Tm), b = this.ball;
      this.touch(p); Tm.touches = 3;
      const tgt = this.W(O, rand(3.5, 7.5), rand(-3.5, 3.5), b.R);
      if (q === 'B' && Math.random() < 0.4) tgt.x = O.side * rand(9.3, 10.5);
      b.launchTo(tgt, rand(1.4, 1.7), {});
      for (let i = 0; i < 4; i++) { const hn = b.heightAtNet(); if (hn === null || hn > G.COURT.NET_TOP + 0.4) break; b.launchTo(tgt, 1.7 + i * 0.25, {}); }
      this.attack = { team: Tm, kind: 'free', p, power: 8, checked: true };
      p.act = 'receive'; p.actT = 0.4; G.AudioManager.play('bump');
      this.app.ui.pop('BÓNG BỔNG', p.pos.clone().setY(p.c.h + 0.6), 'white');
      Tm.attackPlan = null; this.setTrail(6); this.plan();
    }
    doSpike(p, q) {
      const Tm = p.team, O = this.other(Tm), b = this.ball, ap = Tm.attackPlan;
      this.touch(p);
      const sk = this.consumeSkill(p, 'spike');
      if (sk) q = 'P';
      const pow = Math.min(p.st.pow, 165);
      let power = (13 + pow * 0.11) * QMUL[q] * (ap ? ap.bonus : 1) * (sk ? sk.mult : 1);
      if (sk && sk.id === 'lightning_quick') power *= 1 + Tm.fx.quickBoost;
      if (!Tm.human) power *= this.diff.power;
      power = Math.min(power, 42);
      let tgt = this.isHuman(p) ? this.aim.clone() : this.aiSpikeTarget(O);
      if (sk && sk.id === 'owl_cross') tgt = this.W(O, rand(2.4, 3.4), (p.pos.z > 0 ? -1 : 1) * 4.0);
      const err = q === 'P' ? 0.25 : q === 'G' ? 0.75 : 1.8;
      tgt.x += rand(-err, err); tgt.z += rand(-err, err); tgt.y = b.R;
      const opt = { spin: 0.6 + (sk ? 0.35 : 0) };
      let time = Math.max(0.22, d2(b.p, tgt) / power);
      b.launchTo(tgt, time, opt);
      for (let i = 0; i < 7; i++) {
        const hn = b.heightAtNet(); if (hn === null || hn > G.COURT.NET_TOP + 0.13) break;
        if (q === 'B' && i >= 1) break;
        if (Math.abs(tgt.x) < 8.2) { tgt.x = O.side * Math.min(8.4, Math.abs(tgt.x) + 1.1); time = Math.max(0.22, d2(b.p, tgt) / power); }
        else time *= 1.15;
        b.launchTo(tgt, time, opt);
      }
      this.attack = { team: Tm, kind: 'spike', p, power, pierce: !!(sk && sk.id === 'ace_pierce'), unblock: !!((ap && ap.unblock) || (sk && sk.id === 'lightning_quick')), checked: false, sk };
      Tm.attackPlan = null; this.lastAttacker = p;
      p.act = 'spikeHit'; p.actT = 0.3; p.chibi.setExpression('determined'); p.mood = 1;
      G.AudioManager.play('spike', clamp(power / 30, 0.2, 1));
      this.hitstop = sk ? 0.09 : q === 'P' ? 0.075 : 0.05; this.app.shake(clamp(power / 90, 0.08, 0.4));
      this.setTrail(power, sk);
      this.court.fx.burst(b.p, sk ? sk.color : power > 24 ? '#ff6a2a' : '#ffd27a', sk ? 70 : 22, 4.5);
      this.popQ(p, q, 'ĐẬP BÓNG!');
      if (!sk && Tm.score >= this.target - 1 && Tm.score > O.score) { this.timeScale = 0.35; this.slowT = 0.7; this.app.cinematic(p.pos.clone().setY(p.reach), Tm.side, 0.8); }
      this.plan();
    }
    aiSpikeTarget(O) {
      let best = null, bs = -1e9;
      for (const d of [2.4, 4, 5.6, 7, 8.0]) for (const z of [-3.6, -1.8, 0, 1.8, 3.6]) {
        const pt = this.W(O, d, z);
        let m = 1e9; O.players.forEach(p => { if (!p.air) m = Math.min(m, d2(p.pos, pt)); });
        const s = m + rand(0, 1.6) + d * 0.08;
        if (s > bs) { bs = s; best = pt; }
      }
      return best;
    }
    setTrail(speed, sk) {
      const tr = this.court.trail;
      tr.color.set(sk ? sk.color : speed > 26 ? '#ff2d55' : speed > 20 ? '#ff7a1a' : speed > 13 ? '#ffd27a' : '#ffffff');
      tr.width = sk ? 0.22 : speed > 20 ? 0.16 : 0.09;
    }
    checkBlock() {
      const a = this.attack, b = this.ball; if (!a || a.checked) return;
      const D = this.other(a.team);
      if (Math.abs(b.p.x) > 0.5 || Math.sign(b.v.x) !== D.side) return;
      a.checked = true;
      if (a.unblock) { this.app.ui.pop('QUÁ NHANH!', V(0, 3, b.p.z), 'gold'); return; }
      let best = null;
      D.players.forEach(p => {
        if (!p.air || p.slot === 'Li' || Math.abs(p.pos.x) > 1.4) return;
        const top = p.reach + p.jy + 0.32, w = 0.5 + Math.min(p.st.blk, 165) * 0.0035 + (this.armedFor(p, 'block') ? 0.7 : 0);
        if (top >= b.p.y && Math.abs(p.pos.z - b.p.z) < w && (!best || p.st.blk > best.st.blk)) best = p;
      });
      if (!best) return;
      const sk = this.consumeSkill(best, 'block');
      const timing = clamp(best.jy / best.jumpH, 0, 1), bk = Math.min(best.st.blk, 165) / 100, pw = a.power / 24;
      let pStuff = clamp(0.2 + (bk - pw) * 0.55 + timing * 0.22, 0.06, 0.78);
      if (a.pierce) pStuff = 0; if (a.kind === 'dump') pStuff = 0.5;
      if (sk) pStuff = 0.88;
      if (!D.human) pStuff *= this.diff.blockMul;
      const r = Math.random();
      best.act = 'block'; best.actT = 0.3;
      this.lastTouchTeam = D; this.lastBlocker = best;
      this.court.net.shake(b.p.z, b.p.y - 0.4, 0.18);
      if (r < pStuff) {
        b.p.x = a.team.side * 0.25;
        const tgt = V(a.team.side * rand(0.8, 3), b.R, clamp(b.p.z + rand(-1.2, 1.2), -4.2, 4.2));
        b.launchTo(tgt, 0.38, { spin: 0.3 });
        this.attack = { team: D, kind: 'block', p: best, power: 15, checked: true };
        best.stats.blocks++; D.stats.blocks++;
        G.AudioManager.play('block'); this.hitstop = 0.09; this.app.shake(0.25);
        this.app.ui.pop('CHẮN BÓNG!!', V(0, 3.3, b.p.z), 'gold');
        this.court.fx.burst(b.p, '#a3e635', 40, 4); this.setTrail(20);
        this.addHype(D, 16, best); best.chibi.setExpression('determined');
      } else if (r < pStuff + 0.42) {
        b.v.x = D.side * rand(1.3, 2.6); b.v.y = rand(3.2, 4.6); b.v.z = clamp(b.v.z * 0.15, -1.2, 1.2); b.spin = 0; b.float = 0;
        D.touches = 0; this.attack = { team: a.team, kind: 'soft', power: 7, checked: true };
        G.AudioManager.play('block'); this.app.ui.pop('ONE TOUCH!', V(0, 3.2, b.p.z), 'white');
        this.addHype(D, 6, best); this.setTrail(8);
      } else {
        b.v.y = rand(2.5, 4); b.v.z = (Math.sign(b.p.z) || 1) * rand(3, 4.5); b.v.x = D.side * rand(5, 7); b.spin = 0;
        this.attack = { team: a.team, kind: 'spike', p: a.p, power: a.power, checked: true };
        G.AudioManager.play('block'); this.app.ui.pop('BLOCK OUT!', V(0, 3.2, b.p.z), 'red');
      }
      this.plan();
    }
    dive(p, dir) {
      p.state = 'dive'; p.stateT = 0.45; p.diveDir = dir; p.diveSpd = 5.5 + p.st.spd * 0.02;
      G.AudioManager.play('squeak'); p.chibi.setExpression('determined'); p.mood = 0.8;
    }
    jump(p) {
      if (p.air || p.state !== 'free') return;
      p.air = true; p.jv = Math.sqrt(2 * GP * p.jumpH); G.AudioManager.play('squeak');
    }

    /* ---------------- Điểm số ---------------- */
    onFloor(pos, sp) {
      if (this.phase !== 'rally') return;
      const C = G.COURT, inC = Math.abs(pos.x) <= C.L + 0.1 && Math.abs(pos.z) <= C.W + 0.1;
      const landT = this.bySide(pos.x < 0 ? -1 : 1);
      const win = inC ? this.other(landT) : (this.lastTouchTeam ? this.other(this.lastTouchTeam) : this.other(landT));
      let reason = inC ? 'drop' : 'out';
      const a = this.attack;
      if (inC && a && a.team === win) {
        if (a.kind === 'serve') { reason = 'ace'; a.p.stats.aces++; win.stats.aces++; }
        else if (a.kind === 'spike' || a.kind === 'dump') { reason = 'kill'; a.p.stats.kills++; win.stats.kills++; }
        else if (a.kind === 'block') reason = 'block';
      }
      if (reason === 'out' || reason === 'drop') this.other(win).stats.errors++;
      const power = sp || 6;
      this.court.fx.shock(pos, power > 16 ? '#ff7a1a' : '#ffffff', 2 + power * 0.12);
      this.court.fx.burst(pos.clone().setY(0.2), power > 16 ? '#ffb347' : '#ffffff', 18 + Math.round(power), 3);
      this.app.shake(clamp(power / 60, 0.05, 0.35));
      G.AudioManager.play('land');
      this.point(win, reason, pos);
    }
    point(win, reason, pos) {
      this.phase = 'point'; this.phaseT = 0; win.score++;
      const lose = this.other(win);
      this.court.scoreboard.set(win.idx, win.score);
      G.AudioManager.play('whistle'); G.AudioManager.play('cheer', win.human ? 1 : 0.4);
      this.court.cheer = win.human ? 1 : 0.5;
      const txt = { ace: 'ACE!!', kill: 'GHI ĐIỂM!', block: 'CHẶN BÓNG GHI ĐIỂM!', out: 'BÓNG RA NGOÀI!', drop: 'BÓNG CHẠM SÀN!', fault: 'LỖI GIAO BÓNG!' }[reason] || 'ĐIỂM!';
      this.app.ui.banner(txt, win.human ? 'win' : 'lose', win.name);
      win.players.forEach(p => { p.chibi.setExpression('happy'); p.cele = 2.2; p.mood = 2.2; });
      lose.players.forEach(p => { p.chibi.setExpression('sad'); p.cele = -2.2; p.mood = 2.2; });
      this.addHype(win, 12);
      // chuỗi ghi điểm liên tiếp: thêm khí thế + lời hô
      win.streak = (win.streak || 0) + 1; lose.streak = 0;
      if (win.streak >= 3) { this.addHype(win, 6 * (win.streak - 2)); this.app.ui.toast(`🔥 ${win.name} ghi ${win.streak} điểm liên tiếp!`); }
      if (Math.abs(win.score - lose.score) <= 1 && win.score >= this.target - 2) { this.court.cheer = 1; G.AudioManager.play('cheer', 1); }
      if (win !== this.serving) { win.serverIdx++; this.serving = win; }
      this.teams.forEach(t => { t.attackPlan = null; });
      this.pl = null; this.attack = null;
      const s0 = win.score, s1 = lose.score;
      if ((s0 >= this.target && s0 - s1 >= 2) || s0 >= this.target + 4) {
        this.ending = true; this.timeScale = 0.4; this.slowT = 1.2;
        if (pos) this.app.cinematic(pos.clone().setY(0.6), win.side, 1.6);
      }
    }
    finish() {
      this.phase = 'end'; this.phaseT = 0;
      const H = this.teams[0], A = this.teams[1];
      const mvp = H.players.slice().sort((a, b) => (b.stats.kills * 2 + b.stats.blocks * 2 + b.stats.aces * 2 + b.stats.digs) - (a.stats.kills * 2 + a.stats.blocks * 2 + a.stats.aces * 2 + a.stats.digs))[0];
      this.app.onMatchEnd({ win: H.score > A.score, score: [H.score, A.score], stats: H.stats, opp: A.stats, oppName: A.name,
        players: H.players.map(p => ({ id: p.c.id, slot: p.slot, stats: p.stats })), mvp: mvp.c.id });
    }

    /* ---------------- Cầu thủ: di chuyển, nhảy, hoạt ảnh ---------------- */
    humanMove(p) {
      const ax = this.app.input.worldAxis(), H = p.team, moving = Math.abs(ax.x) + Math.abs(ax.z) > 0.1;
      if (this.phase === 'serve' && this.server === p) return this.sv.tossed && this.sv.kind === 'jump' ? null : { x: 0, z: 0 };
      if (this.aiming) return null;
      if (this.pl && this.pl.team === H && this.pl.assigned === p && this.pl.n === 1) return null; // chuyền: tự vào vị trí, phím ↑↓ chọn kiểu chuyền
      return { x: ax.x * p.spd, z: ax.z * p.spd };
    }
    updatePlayers(dt) {
      const b = this.ball;
      this.players.forEach(p => {
        p.clock += dt; p.actT -= dt;
        if (p.mood !== null) { p.mood -= dt; if (p.mood <= 0) { p.mood = null; p.chibi.setExpression(this.phase === 'rally' ? 'focus' : 'normal'); } }
        if (p.cele > 0) p.cele = Math.max(0, p.cele - dt); else if (p.cele < 0) p.cele = Math.min(0, p.cele + dt);
        let vx = 0, vz = 0;
        if (p.state === 'dive') {
          p.stateT -= dt; const s = p.diveSpd * Math.max(0, p.stateT / 0.45);
          vx = p.diveDir.x * s; vz = p.diveDir.z * s;
          if (p.stateT <= 0) { p.state = 'recover'; p.stateT = 0.4; }
          p.vel.set(vx, 0, vz);
        } else if (p.state === 'recover') { p.stateT -= dt; p.vel.multiplyScalar(0.8); if (p.stateT <= 0) p.state = 'free'; }
        else {
          const mv = this.isHuman(p) ? this.humanMove(p) : null;
          if (mv) { vx = mv.x; vz = mv.z; }
          else if (p.waitT > 0) p.waitT -= dt;
          else if (p.target) {
            const dx = p.target.x - p.pos.x, dz = p.target.z - p.pos.z, d = Math.hypot(dx, dz);
            if (d > 0.04) { const sp = Math.min(p.spd, d * 7); vx = dx / d * sp; vz = dz / d * sp; }
          }
          if (p.air) { vx *= 0.75; vz *= 0.75; }
          const k = Math.min(1, dt * 12);
          p.vel.x += (vx - p.vel.x) * k; p.vel.z += (vz - p.vel.z) * k;
          // AI lăn cứu bóng
          if (!this.isHuman(p) && p.assigned && this.pl && this.pl.n === 0 && !p.air && this.phase === 'rally' && this.pl.P) {
            const tl = this.pl.tC - this.time, dist = d2(p.pos, this.pl.P);
            if (tl > 0 && tl < 0.4 && dist > 1.0 && dist < 2.7 && dist / p.spd > tl) this.dive(p, V(this.pl.P.x - p.pos.x, 0, this.pl.P.z - p.pos.z).normalize());
          }
        }
        p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
        const s = p.team.side;
        if (p.pos.x * s < 0.28) p.pos.x = s * 0.28;
        p.pos.x = clamp(p.pos.x, -12.5, 12.5); p.pos.z = clamp(p.pos.z, -7, 7.5);
        if (p.jumpAt !== null && this.time >= p.jumpAt) { p.jumpAt = null; this.jump(p); }
        if (p.air) { p.jv -= GP * dt; p.jy += p.jv * dt; if (p.jy <= 0) { p.jy = 0; p.air = false; p.jv = 0; } }
      });
      // tách người chồng lên nhau
      for (let i = 0; i < this.players.length; i++) for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i], c = this.players[j]; if (a.team !== c.team) continue;
        const dx = c.pos.x - a.pos.x, dz = c.pos.z - a.pos.z, d = Math.hypot(dx, dz);
        if (d < 0.55 && d > 0.0001) { const push = (0.55 - d) / 2; a.pos.x -= dx / d * push; a.pos.z -= dz / d * push; c.pos.x += dx / d * push; c.pos.z += dz / d * push; }
      }
      this.players.forEach(p => {
        const speed = Math.hypot(p.vel.x, p.vel.z);
        let yaw;
        if (p.state === 'dive') yaw = Math.atan2(p.diveDir.x, p.diveDir.z);
        else if (speed > 1.4 && !p.air) yaw = Math.atan2(p.vel.x, p.vel.z);
        else if (this.phase === 'rally' || this.phase === 'serve') yaw = Math.atan2(b.p.x - p.pos.x, b.p.z - p.pos.z);
        else yaw = p.team.side < 0 ? Math.PI / 2 : -Math.PI / 2;
        if (this.phase === 'serve' && p === this.server) yaw = p.team.side < 0 ? Math.PI / 2 : -Math.PI / 2;
        let dy = yaw - p.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
        p.yaw += dy * Math.min(1, dt * 10);
        let anim;
        if (p.state === 'dive' || p.state === 'recover') anim = 'dive';
        else if (p.actT > 0) anim = p.act;
        else if (p.air) anim = p.airAnim;
        else if (p.cele > 0) anim = 'celebrate';
        else if (p.cele < 0) anim = 'sad';
        else if (speed > 0.6) anim = 'run';
        else anim = this.phase === 'rally' || this.phase === 'serve' ? 'ready' : 'idle';
        p.chibi.animate(dt, anim, 0, { clock: p.clock, speed: clamp(speed / 5, 0.3, 1.2) });
        p.chibi.group.position.set(p.pos.x, p.jy + (p.state === 'dive' ? 0.12 : 0), p.pos.z);
        p.chibi.group.rotation.y = p.yaw;
        if (speed > 3.5 && Math.random() < dt * 0.8) G.AudioManager.play('squeak');
      });
    }

    updateMarkers(dtReal) {
      const mk = this.court.markers, b = this.ball, H = this.humanTeam();
      const live = this.phase === 'rally' && b.live && this.pl;
      mk.land.visible = !!live;
      if (live) {
        mk.land.position.x = this.landPt.x; mk.land.position.z = this.landPt.z;
        const mine = this.pl.team === H;
        mk.landRing.material.color.set(mine ? '#ffcf5a' : '#5eead4');
        const showT = mine && this.pl.assigned && this.pl.tC && this.pl.assigned === this.control && this.isHuman(this.control);
        mk.timing.visible = !!showT;
        if (showT) {
          let tt = this.pl.tC - this.time;
          if (this.pl.n === 2 && H.attackPlan) tt = H.attackPlan.tHit - this.tApex(this.pl.assigned) - this.time;
          const P = this.pl.n === 2 && H.attackPlan ? H.attackPlan.at : this.pl.P;
          mk.timing.position.set(P.x - this.landPt.x, 0.01, P.z - this.landPt.z);
          const k = clamp(tt / 0.9, 0, 1);
          mk.timing.scale.setScalar(1 + k * 2.4);
          mk.timing.material.color.set(Math.abs(tt) < 0.1 ? '#7CFF7C' : '#ffffff');
          mk.timing.material.opacity = tt < -0.25 ? 0 : 0.9;
        }
      }
      mk.aim.visible = !!this.aiming && !this.auto;
      if (mk.aim.visible) { mk.aim.position.x = this.aim.x; mk.aim.position.z = this.aim.z; mk.aim.rotation.y += dtReal * 2; }
      const c = this.control;
      mk.sel.visible = !!c && !this.auto && this.phase !== 'end';
      if (c) { mk.sel.position.set(c.pos.x, c.jy, c.pos.z); mk.arrowBase = c.c.h + 0.45; }
      mk.blob.position.x = b.p.x; mk.blob.position.z = b.p.z; mk.blob.scale.setScalar(clamp(1.3 - b.p.y * 0.12, 0.4, 1.3));
      mk.blob.material.opacity = clamp(0.38 - b.p.y * 0.035, 0.08, 0.38);
      if (this.phase === 'rally' || (this.phase === 'serve' && this.sv.tossed)) this.court.trail.push(b.p, this.app.camera.position);
    }
    popQ(p, q, label) { this.app.ui.pop(`${label} • ${QTXT[q]}`, p.pos.clone().setY(p.c.h + 0.7 + p.jy), q === 'P' ? 'gold' : q === 'G' ? 'white' : 'red'); }
    dispose() {
      this.players.forEach(p => p.chibi.dispose());
      this.scene.remove(this.ball.mesh); this.ball.mesh.geometry.dispose();
      const mk = this.court.markers; mk.land.visible = false; mk.aim.visible = false; mk.sel.visible = false; mk.blob.visible = false;
      this.court.trail.clear();
    }
  };
})();
