/* RankSystem — 6 bậc giải đấu, điểm Rank (RP), phần thưởng, đội hình & độ khó AI theo bậc. */
G.RankSystem = {
  TIERS: [
    { name: 'Tập Sự', en: 'Rookie', color: '#94a3b8', need: 100, reward: { gems: 300, tickets: 1 },
      opp: { name: 'Đội Liên Trường', school: 'friendly', lineup: [['ochiai', 'S'], ['mizuno', 'MB'], ['inuzuka', 'WS'], ['wada', 'Li']], lv: 1, star: 1 } },
    { name: 'Vòng Loại Tỉnh', en: 'Prefecture Qualifier', color: '#60a5fa', need: 120, reward: { gems: 500, tickets: 2 },
      opp: { name: 'THPT Akaneko', school: 'akaneko', lineup: [['kotone', 'S'], ['kurosawa', 'MB'], ['inuzuka', 'WS'], ['hayama', 'Li']], lv: 4, star: 1 } },
    { name: 'Tứ Kết Tỉnh', en: 'Quarterfinal', color: '#a78bfa', need: 140, reward: { gems: 700, tickets: 3 },
      opp: { name: 'Học viện Seiran', school: 'seiran', lineup: [['amano', 'S'], ['kaneda', 'MB'], ['iwaki', 'WS'], ['wada', 'Li']], lv: 9, star: 1 } },
    { name: 'Chung Kết Tỉnh', en: 'Prefecture Final', color: '#c084fc', need: 160, reward: { gems: 1000, tickets: 5 },
      opp: { name: 'Học viện Shiramine', school: 'shiramine', lineup: [['shiraishi', 'S'], ['kagura', 'MB'], ['ushio', 'WS'], ['yamane', 'Li']], lv: 16, star: 2 } },
    { name: 'Giải Quốc Gia', en: 'Nationals', color: '#f59e0b', need: 180, reward: { gems: 1500, tickets: 8 },
      opp: { name: 'Học viện Fukuhara', school: 'fukuhara', lineup: [['akaba', 'S'], ['kohara', 'MB'], ['hoshino', 'WS'], ['sakuma', 'Li']], lv: 24, star: 3 } },
    { name: 'Top 3 Toàn Quốc', en: 'National Ace', color: '#ff3d6e', need: 9999, reward: null,
      opp: { name: 'THPT Inazuma', school: 'inazuma', lineup: [['miyabi', 'S'], ['sunagawa', 'MB'], ['kitano', 'WS'], ['akane', 'Li']], lv: 34, star: 4 } }
  ],
  DIFF: [
    { err: 0.26, power: 0.8, speed: 0.86, react: 0.4, blockMul: 0.55 },
    { err: 0.18, power: 0.87, speed: 0.9, react: 0.32, blockMul: 0.72 },
    { err: 0.12, power: 0.93, speed: 0.95, react: 0.26, blockMul: 0.88 },
    { err: 0.08, power: 0.98, speed: 0.99, react: 0.21, blockMul: 1 },
    { err: 0.05, power: 1.03, speed: 1.03, react: 0.17, blockMul: 1.1 },
    { err: 0.02, power: 1.08, speed: 1.07, react: 0.13, blockMul: 1.2 }
  ],
  tier() { return this.TIERS[G.SaveManager.data.rank.tier]; },
  opponent() {
    const S = G.SaveManager.data, t = S.rank.tier, o = this.TIERS[t].opp;
    const bump = Math.floor(S.rank.rp / 40); // trong cùng bậc, đối thủ mạnh dần
    return { name: o.name, school: o.school, lineup: o.lineup.map(([id, slot]) => ({ id, slot, lv: Math.min(50, o.lv + bump * 2), star: o.star })) };
  },
  diff() { return this.DIFF[G.SaveManager.data.rank.tier]; },
  /* Cập nhật sau trận, trả về thông tin phần thưởng */
  applyResult(res) {
    const S = G.SaveManager.data, r = S.rank, t = r.tier, margin = res.score[0] - res.score[1];
    const out = { rpBefore: r.rp, tierBefore: t };
    let rp = res.win ? 30 + Math.min(10, margin * 2) : -12;
    if (t === this.TIERS.length - 1 && res.win) rp = 25;
    const gold = res.win ? 300 + t * 160 + res.stats.kills * 10 : 120 + t * 40;
    const gems = res.win ? 60 + t * 25 : 15;
    r.rp = Math.max(0, r.rp + rp);
    S.gold += gold; S.gems += gems; S.record.matches++; if (res.win) S.record.wins++;
    out.rp = rp; out.gold = gold; out.gems = gems;
    const need = this.TIERS[t].need;
    if (t < this.TIERS.length - 1 && r.rp >= need) {
      const rw = this.TIERS[t].reward; r.tier++; r.rp = 0; r.best = Math.max(r.best, r.tier);
      S.gems += rw.gems; S.tickets += rw.tickets; out.promoted = { tier: r.tier, reward: rw };
    }
    out.rpAfter = r.rp; out.tierAfter = r.tier;
    G.SaveManager.save(); return out;
  }
};
