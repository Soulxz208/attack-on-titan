/* GachaSystem — 2 banner, tỷ lệ minh bạch, bảo hiểm Pity 50, x10 đảm bảo SR+, quy đổi trùng thành Mảnh Đột Phá. */
G.GachaSystem = {
  RATES: { UR: 1.5, SSR: 8.5, SR: 30, R: 60 },
  PITY: 50, COST1: 150, COST10: 1500,
  BANNERS: [
    { id: 'normal', name: 'Tuyển Trạch Toàn Quốc', sub: 'Banner thường • toàn bộ cầu thủ', featured: null, color: '#ff7a1a' },
    { id: 'limited', name: 'Banner Giới Hạn: Cú Đêm Thức Giấc', sub: 'Rate-Up UR Hoshino Raiden (50% khi ra UR)', featured: 'hoshino', color: '#eab308' }
  ],
  STAR_COST: [0, 10, 20, 40, 70],
  pool(r) { return G.CHARACTERS.filter(c => c.rarity === r); },
  rollRarity(minRank) {
    const R = this.RATES; let x = Math.random() * 100;
    let r = x < R.UR ? 'UR' : x < R.UR + R.SSR ? 'SSR' : x < R.UR + R.SSR + R.SR ? 'SR' : 'R';
    if (minRank === 2 && G.RARITY[r].rank < 2) r = Math.random() < R.UR / (R.UR + R.SSR) ? 'UR' : 'SSR';
    if (minRank === 1 && G.RARITY[r].rank < 1) { const t = R.UR + R.SSR + R.SR; x = Math.random() * t; r = x < R.UR ? 'UR' : x < R.UR + R.SSR ? 'SSR' : 'SR'; }
    return r;
  },
  pickChar(r, banner) {
    if (r === 'UR' && banner.featured && Math.random() < 0.5) return G.CHAR[banner.featured];
    const p = this.pool(r); return p[Math.floor(Math.random() * p.length)];
  },
  /* Quay n lượt; trả về {ok, results:[{char, isNew, shards}], cost} */
  pull(bannerId, n) {
    const S = G.SaveManager.data, banner = this.BANNERS.find(b => b.id === bannerId);
    let useTickets = S.tickets >= n, cost = n === 10 ? this.COST10 : this.COST1 * n;
    if (!useTickets && S.gems < cost) return { ok: false, msg: 'Không đủ Kim Cương!' };
    if (useTickets) S.tickets -= n; else S.gems -= cost;
    const out = [];
    for (let i = 0; i < n; i++) {
      S.pity[bannerId] = (S.pity[bannerId] || 0) + 1;
      let min = 0;
      if (S.pity[bannerId] >= this.PITY) min = 2;
      let r = this.rollRarity(min);
      if (n === 10 && i === 9 && !out.some(o => G.RARITY[o.char.rarity].rank >= 1) && G.RARITY[r].rank < 1) r = this.rollRarity(1);
      if (G.RARITY[r].rank >= 2) S.pity[bannerId] = 0;
      const c = this.pickChar(r, banner);
      const own = S.owned[c.id];
      let res;
      if (own) { const sh = G.RARITY[c.rarity].shard; own.shards += sh; res = { char: c, isNew: false, shards: sh }; }
      else { S.owned[c.id] = { lv: 1, star: 1, shards: 0 }; res = { char: c, isNew: true, shards: 0 }; }
      out.push(res);
    }
    S.record.pulls += n;
    G.SaveManager.save();
    return { ok: true, results: out, usedTickets: useTickets };
  },
  levelCost(lv) { return 60 + lv * 45; },
  levelUp(id, times) {
    const S = G.SaveManager.data, o = S.owned[id]; let done = 0;
    for (let i = 0; i < (times || 1); i++) {
      if (o.lv >= 50) break; const c = this.levelCost(o.lv);
      if (S.gold < c) break; S.gold -= c; o.lv++; done++;
    }
    G.SaveManager.save(); return done;
  },
  starUp(id) {
    const S = G.SaveManager.data, o = S.owned[id];
    if (o.star >= 5) return false; const c = this.STAR_COST[o.star];
    if (o.shards < c) return false; o.shards -= c; o.star++; G.SaveManager.save(); return true;
  }
};
