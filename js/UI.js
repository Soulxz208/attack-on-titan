/* UI — 5 màn hình (Sảnh, Gacha, Đội hình, Thi đấu, Tổng kết) + HUD, popup, cut-in, modal. */
G.UI = {
  $(id) { return document.getElementById(id); },
  init(app) {
    this.app = app; this.cache = {};
    const $ = this.$.bind(this), A = G.AudioManager;
    const click = (id, fn) => $(id).addEventListener('click', () => { A.init(); A.play('click'); fn(); });
    click('b-rank', () => app.startMatch());
    click('b-gacha', () => app.setScreen('gacha'));
    click('b-roster', () => app.setScreen('roster'));
    click('h-pause', () => app.pause(true));
    click('p-resume', () => app.pause(false));
    click('p-help', () => this.help());
    click('p-quit', () => { app.paused = false; this.pauseMenu(false); app.setScreen('lobby'); });
    this.$('m-help').addEventListener('click', e => { if (e.target.id === 'm-help' || e.target.dataset.close) this.$('m-help').classList.remove('on'); });
    this.$('m-set').addEventListener('click', e => { if (e.target.id === 'm-set' || e.target.dataset.close) this.$('m-set').classList.remove('on'); });
    // điều khiển cảm ứng
    const joy = $('joy'), knob = joy.firstElementChild; let jid = null;
    const jm = e => { const r = joy.getBoundingClientRect(), c = G.View.pt(r.left + r.width / 2, r.top + r.height / 2), q = G.View.pt(e.clientX, e.clientY), rad = r.width / 2; let x = (q.x - c.x) / rad, z = (q.y - c.y) / rad;
      const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } G.Input.virt.x = x; G.Input.virt.z = z; const k = r.width / 2 - 18; knob.style.transform = `translate(${x * k}px,${z * k}px)`; };
    joy.addEventListener('pointerdown', e => { jid = e.pointerId; joy.setPointerCapture(jid); jm(e); });
    joy.addEventListener('pointermove', e => { if (e.pointerId === jid) jm(e); });
    const jr = () => { jid = null; G.Input.virt.x = G.Input.virt.z = 0; knob.style.transform = ''; };
    joy.addEventListener('pointerup', jr); joy.addEventListener('pointercancel', jr);
    document.querySelectorAll('.tbtns button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); G.Input.press(b.dataset.a); }));
    // chặn zoom bằng 2 ngón, chạm đúp và menu giữ lâu (iOS bỏ qua user-scalable=no)
    const no = e => e.preventDefault();
    ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu', 'dblclick'].forEach(t => document.addEventListener(t, no, { passive: false }));
    // cuộn bằng tay tự viết: chạy đúng cả khi game đang xoay 90° và không bao giờ zoom trang
    const scroller = el => { for (; el && el !== document.body; el = el.parentElement) { const o = getComputedStyle(el).overflowY; if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 1) return el; } return null; };
    let sc = null, last = null, vel = 0, moved = 0, lastT = 0;
    document.addEventListener('touchstart', e => { if (e.touches.length !== 1) { sc = null; return; } sc = scroller(e.target); last = G.View.pt(e.touches[0].clientX, e.touches[0].clientY); vel = 0; moved = 0; lastT = performance.now(); }, { passive: true });
    document.addEventListener('touchmove', e => {
      e.preventDefault();
      if (!sc || e.touches.length !== 1) return;
      const q = G.View.pt(e.touches[0].clientX, e.touches[0].clientY), dy = q.y - last.y, now = performance.now();
      moved += Math.abs(dy); sc.scrollTop -= dy; vel = dy / Math.max(1, now - lastT); last = q; lastT = now;
    }, { passive: false });
    document.addEventListener('touchend', () => {
      if (!sc || Math.abs(vel) < 0.05) return; const el = sc; let v = vel * 16;
      const glide = () => { if (Math.abs(v) < 0.4) return; el.scrollTop -= v; v *= 0.94; requestAnimationFrame(glide); }; requestAnimationFrame(glide);
    }, { passive: true });
    this.touchUI = matchMedia('(pointer:coarse)').matches;
  },
  show(name) {
    document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === 'scr-' + name));
    this.$('topbar').style.display = name === 'match' || name === 'gachaAnim' || name === 'summary' ? 'none' : 'flex';
    this.topbar();
    if (name === 'lobby') this.lobby();
    if (name === 'gacha') this.gacha();
    if (name === 'roster') this.roster();
    if (name === 'match') { this.cache = {}; this.$('summ').innerHTML = ''; }
    if (name === 'gachaAnim') { this.$('gres').classList.remove('on'); this.$('gres').innerHTML = ''; }
  },
  topbar() {
    const S = G.SaveManager.data, t = G.RankSystem.TIERS[S.rank.tier], A = this.app;
    const back = A.screen !== 'lobby' ? '<button class="iconbtn" id="tb-back" aria-label="Về sảnh">←</button>' : '';
    this.$('topbar').innerHTML = `${back}<div class="logo">CHIBI <b>SPIKE</b> 3D</div>
      <div class="chip" title="Bậc Rank"><i style="background:${t.color}"></i>${G.esc(t.name)}</div>
      <div class="chip" title="Vàng"><i class="i-gold"></i>${S.gold.toLocaleString('vi-VN')}</div>
      <div class="chip" title="Kim Cương"><i class="i-gem"></i>${S.gems.toLocaleString('vi-VN')}</div>
      <div class="chip" title="Vé Chiêu Mộ"><i class="i-tix"></i>${S.tickets}</div>
      <button class="iconbtn" id="tb-help" aria-label="Hướng dẫn">?</button>
      <button class="iconbtn" id="tb-set" aria-label="Cài đặt">⚙</button>`;
    const bb = this.$('tb-back'); if (bb) bb.onclick = () => { G.AudioManager.play('click'); A.setScreen('lobby'); };
    this.$('tb-help').onclick = () => this.help();
    this.$('tb-set').onclick = () => this.settings();
  },
  rarity(r) { return `<span class="rar ${r}">${r}</span>`; },
  stars(n) { return '★'.repeat(n) + '<span style="opacity:.25">' + '★'.repeat(5 - n) + '</span>'; },

  /* ---------------- Sảnh ---------------- */
  lobby() {
    const S = G.SaveManager.data, R = G.RankSystem, t = S.rank.tier, T = R.TIERS[t];
    const pct = t === R.TIERS.length - 1 ? 100 : Math.min(100, S.rank.rp / T.need * 100);
    this.$('rankcard').innerHTML = `<div class="rankrow"><div><small style="color:var(--mute)">Bậc hiện tại • ${G.esc(T.en)}</small>
      <h2 style="font-size:28px;color:${T.color}">${G.esc(T.name)}</h2></div><b>${t === R.TIERS.length - 1 ? 'ĐỈNH CAO' : S.rank.rp + ' / ' + T.need + ' RP'}</b></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <div class="tiers">${R.TIERS.map((x, i) => `<i class="${i <= t ? 'on' : ''}" title="${G.esc(x.name)}"></i>`).join('')}</div>
      <small style="color:var(--mute);display:block;margin-top:8px">Thắng ${S.record.wins}/${S.record.matches} trận${T.reward ? ` • Thăng bậc nhận ${T.reward.gems} Kim Cương + ${T.reward.tickets} Vé` : ''}</small>`;
    const o = R.opponent();
    this.$('opp-line').textContent = `Đối thủ: ${o.name} • Lv ${o.lineup[0].lv}`;
    const cid = this.app.pickCaptain(), c = G.CHAR[cid], own = S.owned[cid];
    this.$('capt').innerHTML = `<div>${this.rarity(c.rarity)} <small style="color:var(--mute)">Đội trưởng • kéo để xoay</small>
      <h3 style="font-size:24px">${G.esc(c.name)}</h3><small class="stars">${this.stars(own.star)}</small> <small>Lv ${own.lv} • Lực chiến ${G.SkillSystem.rating(cid, own.lv, own.star)}</small></div>`;
    this.$('lobbykeys').innerHTML = `<span><kbd>WASD</kbd> Di chuyển</span><span><kbd>J</kbd> Đỡ/Chuyền</span><span><kbd>Space</kbd> Đập/Chắn</span>
      <span><kbd>Shift</kbd> Lăn cứu</span><span><kbd>K</kbd> Tuyệt kỹ</span>`;
    if (!S.seenHelp) { S.seenHelp = true; G.SaveManager.save(); setTimeout(() => this.help(), 600); }
  },

  /* ---------------- Gacha ---------------- */
  gacha() {
    const GS = G.GachaSystem, S = G.SaveManager.data;
    this.gBanner = this.gBanner || 'normal';
    const b = GS.BANNERS.find(x => x.id === this.gBanner), pity = S.pity[b.id] || 0;
    this.$('g-info').innerHTML = `<h3>Tỷ lệ công khai</h3>
      <table class="rates" style="width:100%">${['UR', 'SSR', 'SR', 'R'].map(r => `<tr><td>${this.rarity(r)} <small style="color:var(--mute)">${GS.pool(r).length} cầu thủ</small></td><td>${GS.RATES[r]}%</td></tr>`).join('')}</table>
      <h3 style="margin-top:14px">Bảo hiểm (Pity) <small>${pity}/${GS.PITY}</small></h3>
      <div class="bar"><i style="width:${pity / GS.PITY * 100}%"></i></div>
      <p style="font-size:13px;color:var(--mute)">Còn tối đa <b style="color:var(--ink)">${GS.PITY - pity}</b> lượt chắc chắn ra SSR hoặc UR. Quay x10 chắc chắn có ít nhất 1 SR trở lên. Cầu thủ trùng đổi thành Mảnh Đột Phá (R 5 • SR 10 • SSR 20 • UR 30).</p>
      ${b.featured ? `<p style="font-size:13px">Rate-Up: khi ra UR có <b>50%</b> là <b style="color:#facc15">${G.esc(G.CHAR[b.featured].name)}</b>.</p>` : ''}
      <h3 style="margin-top:6px;font-size:16px">UR có thể nhận</h3><p style="font-size:13px;color:var(--mute);margin:0">${GS.pool('UR').map(c => G.esc(c.name)).join(', ')}</p>`;
    const f = b.featured ? G.CHAR[b.featured] : null;
    const sc = f ? G.SCHOOLS[f.school] : null;
    const art = f ? `background:radial-gradient(circle at 80% 30%,${sc.accent || '#fff'}55,transparent 50%),linear-gradient(120deg,#1b1b1f,#3a3320 60%,${sc.accent})`
      : 'background:radial-gradient(circle at 75% 30%,#ff7a1a66,transparent 55%),linear-gradient(120deg,#16161c,#2a1a10 60%,#ff7a1a)';
    const can1 = S.tickets >= 1 || S.gems >= GS.COST1, can10 = S.tickets >= 10 || S.gems >= GS.COST10;
    this.$('g-main').innerHTML = `<div class="tabs">${GS.BANNERS.map(x => `<button class="tab ${x.id === b.id ? 'on' : ''}" data-b="${x.id}">${G.esc(x.name)}</button>`).join('')}</div>
      <div class="banner" style="isolation:isolate"><div class="art" style="${art}"><div class="stripes"></div></div>
        <div class="big-name">${f ? 'UR<br>RATE UP' : 'TUYỂN<br>TRẠCH'}</div>
        ${f ? this.rarity('UR') : '<span class="rar SSR">TOÀN QUỐC</span>'}
        <h2>${G.esc(b.name)}</h2><p style="margin:.3em 0 0;max-width:46ch">${G.esc(b.sub)}${f ? ` — <i>“${G.esc(f.quote)}”</i>` : ''}</p></div>
      <div class="pull">
        <button class="btn or" id="g1" ${can1 ? '' : 'disabled'}>Quay x1 • ${S.tickets >= 1 ? '1 Vé' : GS.COST1 + ' Kim Cương'}</button>
        <button class="btn or" id="g10" ${can10 ? '' : 'disabled'}>Quay x10 • ${S.tickets >= 10 ? '10 Vé' : GS.COST10 + ' Kim Cương'}</button>
      </div>
      <small style="color:var(--mute)">Đã quay ${S.record.pulls} lượt. Thắng trận Rank để nhận thêm Kim Cương & Vé.</small>`;
    this.$('g-main').querySelectorAll('.tab').forEach(t => t.onclick = () => { G.AudioManager.play('click'); this.gBanner = t.dataset.b; this.gacha(); });
    this.$('g1').onclick = () => this.doPull(1);
    this.$('g10').onclick = () => this.doPull(10);
  },
  doPull(n) {
    const r = G.GachaSystem.pull(this.gBanner, n);
    if (!r.ok) { this.toast(r.msg); return; }
    this.lastPull = n; this.app.playGacha(r.results);
    this.$('scr-gachaAnim').onclick = e => { if (!e.target.closest('button') && !e.target.closest('.card')) this.app.skipGacha(); };
  },
  gachaResults(res) {
    const el = this.$('gres'), S = G.SaveManager.data;
    const card = (r, i) => `<button class="card ${r.char.rarity}" style="--c:var(--${r.char.rarity});animation-delay:${i * 0.09}s" data-id="${r.char.id}">
      ${this.rarity(r.char.rarity)}${r.isNew ? '<span class="new">MỚI</span>' : ''}<b>${G.esc(r.char.name)}</b>
      <small>${r.char.pos.join('/')} • ${G.esc(G.SCHOOLS[r.char.school].name)}</small><br><small>${r.isNew ? 'Cầu thủ mới!' : '+' + r.shards + ' Mảnh Đột Phá'}</small></button>`;
    const best = this.app.gBest;
    const quote = id => `<p class="quote">“${G.esc(G.CHAR[id].quote)}”</p>`;
    if (res.length === 1) {
      const r = res[0];
      el.innerHTML = `<div class="solo">${this.rarity(r.char.rarity)}<h2>${G.esc(r.char.name)}</h2>
        <small>#${r.char.num} • ${r.char.pos.map(p => G.POS_NAME[p]).join(' / ')} • ${G.esc(G.SCHOOLS[r.char.school].full)}</small>${quote(r.char.id)}
        <p>${r.isNew ? '<b style="color:#ff8aa5">CẦU THỦ MỚI!</b>' : `Trùng — nhận <b>${r.shards}</b> Mảnh Đột Phá (hiện có ${S.owned[r.char.id].shards})`}</p>
        <div class="acts" style="justify-content:center"><button class="btn or" id="gr-again">Quay tiếp x1</button><button class="btn" id="gr-done">Xong</button></div></div>`;
    } else {
      el.innerHTML = `<div class="solo" id="gr-q">${this.rarity(best.char.rarity)} <b class="disp" style="font-size:26px">${G.esc(best.char.name)}</b>${quote(best.char.id)}</div>
        <div class="cards">${res.map(card).join('')}</div>
        <div class="acts" style="justify-content:center;margin-top:12px"><button class="btn or" id="gr-again">Quay tiếp x10</button><button class="btn" id="gr-done">Xong</button></div>`;
      el.querySelectorAll('.card').forEach(c => c.onclick = () => {
        const id = c.dataset.id, ch = G.CHAR[id]; G.AudioManager.play('click'); this.app.showGachaModel(id);
        this.$('gr-q').innerHTML = `${this.rarity(ch.rarity)} <b class="disp" style="font-size:26px">${G.esc(ch.name)}</b>${quote(id)}`;
      });
    }
    el.classList.add('on');
    this.$('gr-done').onclick = () => { G.AudioManager.play('click'); this.app.closeGacha(); };
    this.$('gr-again').onclick = () => { G.AudioManager.play('click'); this.doPull(this.lastPull); };
  },

  /* ---------------- Đội hình ---------------- */
  eligible(c, slot) { return slot === 'WS' ? c.pos.includes('WS') || c.pos.includes('OP') : c.pos.includes(slot); },
  roster() {
    const S = G.SaveManager.data, L = S.lineup, SS = G.SkillSystem;
    if (!this.rSel || !S.owned[this.rSel]) this.rSel = L.WS;
    const ids = Object.values(L), bonds = SS.activeBonds(ids);
    const owned = Object.keys(S.owned).map(id => G.CHAR[id]).sort((a, b) => G.RARITY[b.rarity].rank - G.RARITY[a.rarity].rank || SS.rating(b.id, S.owned[b.id].lv, S.owned[b.id].star) - SS.rating(a.id, S.owned[a.id].lv, S.owned[a.id].star));
    const sel = G.CHAR[this.rSel], o = S.owned[sel.id], fx = SS.bondFx(ids), st = SS.effStats(sel.id, o.lv, o.star, ids.includes(sel.id) ? fx : null);
    const sk = SS.skillOf(sel), GS = G.GachaSystem;
    const teamPow = ids.reduce((a, id) => a + SS.rating(id, S.owned[id].lv, S.owned[id].star), 0);
    const slotHtml = ['S', 'MB', 'WS', 'Li'].map(slot => {
      const c = G.CHAR[L[slot]], ow = S.owned[c.id];
      return `<button class="slot ${c.id === this.rSel ? 'sel' : ''}" data-id="${c.id}"><em>${slot === 'WS' ? 'WS/OP' : slot} • ${G.POS_NAME[slot]}</em>
        <b>${G.esc(c.name.split('•')[0])}</b>${this.rarity(c.rarity)} <small>Lv${ow.lv}</small></button>`;
    }).join('');
    const statRows = G.STAT_KEYS.map(k => `<div class="stat"><span>${G.STAT_NAMES[k]}</span><div class="bar"><i style="width:${Math.min(100, st[k] / 1.4)}%"></i></div><span>${st[k]}</span></div>`).join('');
    const lvCost = GS.levelCost(o.lv), starCost = GS.STAR_COST[o.star];
    const slotBtns = ['S', 'MB', 'WS', 'Li'].filter(s => this.eligible(sel, s)).map(s => `<button class="btn ${L[s] === sel.id ? '' : 'or'}" data-slot="${s}" ${L[s] === sel.id ? 'disabled' : ''}>${L[s] === sel.id ? 'Đang ở ' : 'Ra sân '}${s === 'WS' ? 'WS/OP' : s}</button>`).join('');
    this.$('r-left').innerHTML = `
      <div class="panel sec"><h3>Đội hình ra sân <small>Lực chiến ${teamPow}</small></h3><div class="slots">${slotHtml}</div></div>
      <div class="panel sec"><h3>Duyên đội hình <small>${bonds.length} đang kích hoạt</small></h3>
        ${G.BONDS.map(b => `<div class="bond ${bonds.includes(b) ? 'on' : ''}"><i></i><div><b>${G.esc(b.name)}</b><br><small style="color:var(--mute)">${G.esc(b.desc)}</small></div></div>`).join('')}</div>
      <div class="panel sec"><h3>${G.esc(sel.name)} <small>${sel.pos.map(p => G.POS_NAME[p]).join(' / ')}</small></h3>
        ${statRows}
        <p style="font-size:13px;margin:8px 0 0"><b style="color:${sk.color}">${sk.basic ? 'Tuyệt kỹ cơ bản' : 'Tuyệt kỹ'}: ${G.esc(sk.name)}</b> — <span style="color:var(--mute)">${G.esc(sk.desc)}</span></p>
        <div class="acts">
          <button class="btn" id="r-lv" ${o.lv >= 50 || S.gold < lvCost ? 'disabled' : ''}>Lên cấp ${o.lv}→${Math.min(50, o.lv + 1)} • ${lvCost} Vàng</button>
          <button class="btn" id="r-lv5" ${o.lv >= 50 || S.gold < lvCost ? 'disabled' : ''}>+5 cấp</button>
          <button class="btn" id="r-star" ${o.star >= 5 || o.shards < starCost ? 'disabled' : ''}>Đột phá ${o.star >= 5 ? 'tối đa' : o.star + '★→' + (o.star + 1) + '★ • ' + starCost + ' Mảnh'}</button>
        </div>
        <div class="acts">${slotBtns}</div>
        <small style="color:var(--mute)">Mảnh Đột Phá: ${o.shards}</small></div>
      <div class="panel sec"><h3>Kho cầu thủ <small>${owned.length}/${G.CHARACTERS.length}</small></h3>
        <div class="grid">${owned.map(c => { const w = S.owned[c.id], inl = Object.keys(L).find(k => L[k] === c.id);
          return `<button class="gc ${c.id === this.rSel ? 'on' : ''}" data-id="${c.id}">${inl ? `<span class="inl">${inl}</span>` : ''}${this.rarity(c.rarity)}<b>${G.esc(c.name.split('•')[0])}${c.school === 'national' ? ' ✦' : ''}</b>
          <small>${c.pos.join('/')} • Lv${w.lv} <span class="stars">${'★'.repeat(w.star)}</span></small></button>`; }).join('')}</div></div>`;
    this.$('r-name').innerHTML = `${this.rarity(sel.rarity)}<h2>${G.esc(sel.name)}</h2><div class="stars">${this.stars(o.star)}</div>
      <small>#${sel.num} • ${G.esc(G.SCHOOLS[sel.school].full)} • Lv ${o.lv} • Lực chiến ${SS.rating(sel.id, o.lv, o.star)}</small><p class="quote" style="margin:.3em 0 0">“${G.esc(sel.quote)}”</p>`;
    const L2 = this.$('r-left');
    L2.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { G.AudioManager.play('click'); this.rSel = b.dataset.id; this.roster(); this.app.showPreview(this.rSel); });
    L2.querySelectorAll('[data-slot]').forEach(b => b.onclick = () => this.assign(sel.id, b.dataset.slot));
    this.$('r-lv').onclick = () => { if (G.GachaSystem.levelUp(sel.id, 1)) { G.AudioManager.play('hype'); this.app.preview && this.app.preview.setExpression('happy'); } this.roster(); this.topbar(); };
    this.$('r-lv5').onclick = () => { if (G.GachaSystem.levelUp(sel.id, 5)) G.AudioManager.play('hype'); this.roster(); this.topbar(); };
    this.$('r-star').onclick = () => { if (G.GachaSystem.starUp(sel.id)) { G.AudioManager.play('gachaBoom', 0.5); this.toast(`${sel.name} đột phá ${S.owned[sel.id].star}★!`); this.app.court.fx.burst(new THREE.Vector3(-5.5, 1, 2.5), '#facc15', 80, 4, 1); } this.roster(); };
    if (!this.app.preview || this.app.preview.ch.id !== this.rSel) this.app.showPreview(this.rSel);
  },
  assign(id, slot) {
    const S = G.SaveManager.data, L = S.lineup, cur = Object.keys(L).find(k => L[k] === id), occupant = L[slot];
    if (cur) {
      if (!this.eligible(G.CHAR[occupant], cur)) { this.toast(`${G.CHAR[id].name.split('•')[0]} đang ở vị trí ${cur}; ${G.CHAR[occupant].name} không thể đổi sang ${cur}.`); return; }
      L[cur] = occupant;
    }
    L[slot] = id; G.SaveManager.save(); G.AudioManager.play('hype');
    const bonds = G.SkillSystem.activeBonds(Object.values(L)).map(b => b.name);
    this.toast(bonds.length ? 'Duyên kích hoạt: ' + bonds.join(', ') : 'Đã cập nhật đội hình');
    this.roster(); this.app.showPreview(id);
  },

  /* ---------------- HUD trận đấu ---------------- */
  set(id, html) { if (this.cache[id] !== html) { this.cache[id] = html; this.$(id).innerHTML = html; } },
  hud(m) {
    const H = m.teams[0], A = m.teams[1], pl = m.pl;
    const tm = (t, right) => { const num = `<span class="num" style="background:${t.idx === 0 ? 'var(--or)' : '#5eead4'}">${t.score}</span>`, nm = `<span>${G.esc(t.name)}${m.serving === t ? ' <small style="color:var(--or2)">●</small>' : ''}</span>`;
      return `<div class="tm">${right ? num + nm : nm + num}</div>`; };
    const dots = pl && pl.team ? `<div class="dots">${[0, 1, 2].map(i => `<i class="${i < pl.team.touches ? 'on' : ''}"></i>`).join('')}</div>` : '<div class="dots"><i></i><i></i><i></i></div>';
    this.set('h-score', `${tm(H)}<div class="mid">CHẠM ${m.target}${dots}</div>${tm(A, true)}`);
    const arm = H.armed ? `<b style="color:${H.armed.skill.color}">⚡ ${G.esc(H.armed.skill.name)}</b> <small>(${G.esc(H.armed.p.c.name.split(' ')[0])})</small>` : (H.hype >= 100 ? '<b style="color:#ffd54a">ĐẦY! Bấm K</b>' : '');
    this.set('h-hype', `<div class="lbl"><span>KHÍ THẾ ${Math.floor(H.hype)}%</span><span>${arm}</span></div><div class="bar"><i style="width:${H.armed ? 100 : H.hype}%"></i></div>`);
    this.$('h-hype').classList.toggle('full', H.hype >= 100 || !!H.armed);
    this.set('h-opp', `<b>${G.esc(A.name)}</b> • Khí thế ${A.armed ? '⚡' + G.esc(A.armed.skill.name) : Math.floor(A.hype) + '%'}<div class="bar"><i style="width:${A.armed ? 100 : A.hype}%"></i></div>`);
    this.set('h-bonds', H.bonds.map(b => `<span>Duyên: ${G.esc(b.name)}</span>`).join(''));
    const p = m.control;
    this.set('h-ctrl', m.auto ? '<b>CHẾ ĐỘ TỰ CHƠI</b>' : p ? `<b>${G.esc(p.c.name.split('•')[0])}</b> <small>• ${p.slot} • ${G.esc(p.skill.name)}</small><div class="hint">${this.hint(m)}</div>` : '');
    this.set('h-legend', `<kbd>WASD</kbd><span>Di chuyển / ngắm</span><kbd>J</kbd><span>Đỡ • Chuyền</span><kbd>Space</kbd><span>Đập • Chắn • Giao</span><kbd>Shift</kbd><span>Lăn cứu bóng</span><kbd>K</kbd><span>Tuyệt kỹ</span><kbd>Tab</kbd><span>Đổi người</span><kbd>P</kbd><span>Tạm dừng</span>`);
  },
  hint(m) {
    const h = this.hint0(m);
    if (!this.touchUI) return h;
    const map = { Space: 'NHẢY', J: 'ĐỠ', Shift: 'LĂN', K: 'TUYỆT KỸ', WASD: 'cần điều khiển' };
    return h.replace(/<kbd>([^<]+)<\/kbd>/g, (a, k) => `<kbd>${map[k] || k}</kbd>`).replace('SPACE/J', 'NHẢY/ĐỠ').replace('giữ ↑ công nhanh / ↓ biên cao', 'đẩy cần lên: công nhanh / xuống: biên cao');
  },
  hint0(m) {
    const p = m.control, pl = m.pl; if (!p) return '';
    if (m.phase === 'serve' && m.server === p) return 'AI giao bóng thay bạn — chuẩn bị phòng thủ!';
    if (m.phase === 'serve') return 'Đối thủ chuẩn bị giao bóng — đứng vào vị trí đỡ!';
    if (m.phase !== 'rally') return 'Chuẩn bị…';
    if (pl && pl.team === p.team && pl.assigned === p) {
      if (pl.n < 2) return 'Bạn đang tự động chạm bóng — chuẩn bị lên đà đập!';
      if (pl.n === 2) return '<kbd>Space</kbd> Nhảy khi vòng trắng khép • <kbd>WASD</kbd> ngắm hướng đập';
    }
    if (pl && pl.team !== p.team) return 'Bám theo chủ công đối thủ • <kbd>Space</kbd> Nhảy chắn đúng lúc họ đập';
    return 'Đồng đội đang xử lý bóng — chờ chuyền để lên đà đập • <kbd>K</kbd> Tuyệt kỹ khi đầy Khí Thế';
  },
  pop(text, pos, cls) {
    const v = pos.clone().project(this.app.camera); if (v.z > 1) return;
    const el = document.createElement('div'); el.className = 'pop ' + (cls || 'white'); el.textContent = text;
    el.style.left = ((v.x + 1) / 2 * G.View.w) + 'px'; el.style.top = ((1 - v.y) / 2 * G.View.h) + 'px';
    this.$('pops').appendChild(el); setTimeout(() => el.remove(), 1150);
  },
  banner(text, cls, sub) {
    const el = this.$('bigbanner'); el.className = cls === 'lose' ? 'lose' : '';
    el.querySelector('b').textContent = text; el.querySelector('small').innerHTML = sub ? G.esc(sub).replace(/&amp;/g, '&') : '';
    void el.offsetWidth; el.classList.add('show');
  },
  flash(color) { const f = this.$('flash'); f.style.background = color; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); },
  toast(msg) { const t = this.$('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(this._t); this._t = setTimeout(() => t.classList.remove('on'), 2400); },
  pauseMenu(on) { this.$('m-pause').classList.toggle('on', on); },

  /* ---------------- Tổng kết ---------------- */
  summary(res, info) {
    const A = this.app; A.screen = 'summary';
    document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === 'scr-summary'));
    const R = G.RankSystem, tA = R.TIERS[info.tierAfter], S = G.SaveManager.data;
    const row = (k, l) => `<tr><td>${l}</td><td><b>${res.stats[k]}</b></td><td>${res.opp[k]}</td></tr>`;
    const mvp = G.CHAR[res.mvp];
    const pct = info.tierAfter === R.TIERS.length - 1 ? 100 : Math.min(100, info.rpAfter / tA.need * 100);
    this.$('summ').innerHTML = `<div class="panel box">
      <h1 style="color:${res.win ? 'var(--or)' : '#5eead4'}">${res.win ? 'CHIẾN THẮNG!' : 'THẤT BẠI'}</h1>
      <p class="disp" style="font-size:26px;margin:.2em 0">${res.score[0]} – ${res.score[1]} <small style="font:600 14px 'Be Vietnam Pro';color:var(--mute)">vs ${G.esc(res.oppName)}</small></p>
      <p style="margin:.2em 0">MVP: ${this.rarity(mvp.rarity)} <b>${G.esc(mvp.name)}</b> — <i style="color:#ffe7c7">“${G.esc(mvp.quote)}”</i></p>
      <table><tr><th>Thống kê</th><th>Đội bạn</th><th>Đối thủ</th></tr>
      ${row('kills', 'Đập ghi điểm')}${row('blocks', 'Chắn bóng')}${row('aces', 'Giao bóng ăn điểm (Ace)')}${row('digs', 'Đỡ bóng thành công')}${row('saves', 'Lăn cứu bóng')}${row('errors', 'Lỗi')}</table>
      <div class="rw"><span class="chip"><i style="background:${tA.color}"></i>${info.rp >= 0 ? '+' : ''}${info.rp} RP</span><span class="chip"><i class="i-gold"></i>+${info.gold}</span><span class="chip"><i class="i-gem"></i>+${info.gems}</span></div>
      <div><small style="color:var(--mute)">${G.esc(tA.name)} • ${info.tierAfter === R.TIERS.length - 1 ? 'Bậc cao nhất' : info.rpAfter + ' / ' + tA.need + ' RP'}</small><div class="bar"><i style="width:${pct}%"></i></div></div>
      ${info.promoted ? `<div class="promo">THĂNG BẬC: ${G.esc(tA.name)}! Nhận ${info.promoted.reward.gems} Kim Cương + ${info.promoted.reward.tickets} Vé Chiêu Mộ. Đối thủ mới: ${G.esc(R.TIERS[info.tierAfter].opp.name)}</div>` : ''}
      <div class="acts"><button class="btn or" id="s-again">Đấu trận tiếp</button><button class="btn" id="s-lobby">Về sảnh</button><button class="btn" id="s-gacha">Chiêu mộ (${S.gems} KC)</button></div></div>`;
    this.$('s-again').onclick = () => { G.AudioManager.play('click'); A.startMatch(); };
    this.$('s-lobby').onclick = () => { G.AudioManager.play('click'); A.setScreen('lobby'); };
    this.$('s-gacha').onclick = () => { G.AudioManager.play('click'); A.setScreen('gacha'); };
    if (info.promoted) { G.AudioManager.play('fanfare'); this.flash('#ffd54a'); }
  },

  /* ---------------- Hướng dẫn & cài đặt ---------------- */
  help() {
    this.$('helpbox').innerHTML = `<h2>Cách chơi</h2>
      <p>Trận 4 đấu 4: <b>Chuyền hai (S) • Phụ công (MB) • Chủ công/Đối chuyền (WS/OP) • Libero (Li)</b>. Đội đầu tiên chạm ${this.app.debug && this.app.debug.fast ? 3 : 11} điểm (cách 2) thắng.</p>
      <div class="keys" style="display:grid;grid-template-columns:auto 1fr;gap:6px 12px;font-size:14px;color:var(--ink)">
      <kbd>WASD / ←↑↓→</kbd><span>Bạn chỉ điều khiển <b>Chủ công</b> (vòng sáng dưới chân); giao bóng, đỡ bước 1 và chuyền hai do đồng đội AI lo. Di chuyển chủ công. Khi đập/giao: di chuyển tâm ngắm đỏ.</span>
      <kbd>J / Z</kbd><span>Đỡ bóng chạm thứ 3 khi không đập được. Bấm khi <b>vòng trắng khép lại</b> = PERFECT.</span>
      <kbd>Space</kbd><span>Nhảy đập (đúng lúc vòng trắng khép) • Nhảy chắn khi đối thủ đập.</span>
      <kbd>Shift</kbd><span>Lăn người cứu bóng xa.</span>
      <kbd>K / X</kbd><span>Kích hoạt Tuyệt kỹ của cầu thủ đang điều khiển khi thanh Khí Thế đầy.</span>
      <kbd>P / Esc</kbd><span>Tạm dừng.</span></div>
      <p>Chuyền hai AI luôn chuyền cho bạn. Xếp đúng cặp vào sân để kích hoạt <b>Duyên</b>.</p>
      <p style="color:var(--mute);font-size:13px">Nhân vật, trường và câu thoại trong bản chơi thử này là sáng tác nguyên bản, được định nghĩa trong <code>js/CharacterData.js</code> để dễ thay đổi.</p>
      <div class="acts"><button class="btn or" data-close="1">Đã hiểu!</button></div>`;
    this.$('m-help').classList.add('on');
  },
  settings() {
    const S = G.SaveManager.data;
    this.$('setbox').innerHTML = `<h2>Cài đặt</h2>
      <div class="acts"><button class="btn" id="st-snd">Âm thanh: ${S.sound ? 'BẬT' : 'TẮT'}</button></div>
      <h3 style="margin:14px 0 6px">Nhập mã quà tặng</h3>
      <div class="codebox"><input id="st-code" type="text" maxlength="24" placeholder="Nhập mã…" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn or" id="st-redeem">Đổi mã</button></div>
      <p id="st-msg" style="min-height:1.4em;font-weight:800;margin:6px 0 10px"></p>
      <p style="color:var(--mute);font-size:13px">Tiến trình được tự động lưu trong trình duyệt này.</p>
      <div class="acts"><button class="btn" id="st-reset">Xoá dữ liệu & chơi lại từ đầu</button><button class="btn or" data-close="1">Đóng</button></div>
      <p id="st-confirm" style="display:none">Chắc chắn xoá toàn bộ tiến trình? <button class="btn" id="st-yes">Xoá</button></p>`;
    this.$('m-set').classList.add('on');
    this.$('st-snd').onclick = () => { S.sound = !S.sound; G.AudioManager.setEnabled(S.sound); G.SaveManager.save(); this.settings(); };
    const redeem = () => {
      const r = G.SaveManager.redeem(this.$('st-code').value), msg = this.$('st-msg');
      msg.style.color = r.ok ? '#4ade80' : '#ff6b6b'; msg.textContent = r.msg;
      if (r.ok) { this.$('st-code').value = ''; G.AudioManager.play('fanfare'); this.topbar(); this.toast(r.msg); }
    };
    this.$('st-redeem').onclick = redeem;
    this.$('st-code').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') redeem(); };
    this.$('st-reset').onclick = () => { this.$('st-confirm').style.display = 'block'; };
    this.$('st-yes').onclick = () => { G.SaveManager.reset(); this.$('m-set').classList.remove('on'); this.app.setScreen('lobby'); this.toast('Đã tạo dữ liệu mới • 3000 Kim Cương tân thủ'); };
  }
};
