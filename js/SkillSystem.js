/* SkillSystem — chỉ số hiệu lực (Level/Sao/Duyên), Duyên đội hình, Tuyệt kỹ & dải Cut-in anime. */
G.SkillSystem = {
  activeBonds(ids) {
    const set = new Set(ids);
    return G.BONDS.filter(b => {
      if (b.need) return b.need.every(group => group.some(id => set.has(id)));
      if (b.school) return ids.filter(id => G.CHAR[id] && G.CHAR[id].origin === b.school).length >= b.count;
      return false;
    });
  },
  bondFx(ids) {
    const fx = { pow: 0, jmp: 0, spd: 0, rcv: 0, set: 0, blk: 0, all: 0, hype: 0, quickBoost: 0 };
    this.activeBonds(ids).forEach(b => Object.keys(b.fx).forEach(k => fx[k] += b.fx[k]));
    return fx;
  },
  effStats(id, lv, star, fx) {
    const c = G.CHAR[id], out = {};
    const mul = (1 + (lv - 1) * 0.015) * (1 + (star - 1) * 0.07);
    G.STAT_KEYS.forEach((k, i) => {
      let v = c.stats[i] * mul;
      if (fx) v *= 1 + (fx[k] || 0) + (fx.all || 0);
      out[k] = Math.round(v);
    });
    return out;
  },
  rating(id, lv, star) {
    const s = this.effStats(id, lv || 1, star || 1);
    return Math.round(G.STAT_KEYS.reduce((a, k) => a + s[k], 0) * 2.2);
  },
  skillOf(c) {
    if (c.skill) return Object.assign({ id: c.skill }, G.SKILLS[c.skill]);
    const p = c.pos[0];
    const id = p === 'S' ? 'basic_set' : p === 'Li' ? 'basic_dig' : p === 'MB' ? 'basic_block' : 'basic_spike';
    return Object.assign({ id, basic: true }, G.SKILLS[id]);
  },
  /* Dải Cut-in tên chiêu thức */
  cutIn(char, skill, isEnemy) {
    const el = document.getElementById('cutin'); if (!el) return;
    el.className = 'cutin' + (isEnemy ? ' enemy' : '');
    el.style.setProperty('--sk', skill.color || '#ff7a1a');
    el.innerHTML = `<div class="ci-band"></div><div class="ci-lines"></div><div class="ci-text"><small>${isEnemy ? 'ĐỐI THỦ • ' : ''}${G.esc(char.name)}</small><b>${G.esc(skill.name)}</b></div>`;
    void el.offsetWidth; el.classList.add('show');
    clearTimeout(this._ci); this._ci = setTimeout(() => el.classList.remove('show'), 1500);
    G.AudioManager.play('skill');
  }
};
G.esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
