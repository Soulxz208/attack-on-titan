/* SaveManager — lưu tiến trình vào localStorage (an toàn khi bị chặn storage). */
G.SaveManager = {
  KEY: 'chibiVolley3D_save_v1',
  data: null,
  defaults() {
    const own = (lv, star) => ({ lv: lv || 1, star: star || 1, shards: 0 });
    return {
      v: 1,
      gems: 3000, gold: 2500, tickets: 0,
      owned: { hisashi: own(), shun: own(), kou: own(), mitsu: own(), kenta: own(3) },
      lineup: { S: 'hisashi', MB: 'shun', WS: 'kenta', Li: 'mitsu' },
      rank: { tier: 0, rp: 0, best: 0 },
      pity: { normal: 0, limited: 0 },
      record: { matches: 0, wins: 0, pulls: 0 },
      sound: true,
      seenHelp: false
    };
  },
  load() {
    let d = null;
    try { const raw = localStorage.getItem(this.KEY); if (raw) d = JSON.parse(raw); } catch (e) { d = null; }
    const def = this.defaults();
    this.data = d && typeof d === 'object' ? Object.assign(def, d) : def;
    // dọn dữ liệu hỏng / nhân vật đã bị xoá khỏi CharacterData
    Object.keys(this.data.owned).forEach(id => { if (!G.CHAR[id]) delete this.data.owned[id]; });
    ['S', 'MB', 'WS', 'Li'].forEach(slot => {
      const id = this.data.lineup[slot];
      if (!id || !this.data.owned[id]) this.data.lineup[slot] = def.lineup[slot];
      if (!this.data.owned[this.data.lineup[slot]]) this.data.owned[this.data.lineup[slot]] = { lv: 1, star: 1, shards: 0 };
    });
    // mở khoá toàn bộ nhân vật
    let added = false;
    G.CHARACTERS.forEach(c => { if (!this.data.owned[c.id]) { this.data.owned[c.id] = { lv: 1, star: 1, shards: 0 }; added = true; } });
    if (added) this.save();
    return this.data;
  },
  // mã quà tặng: mỗi mã dùng 1 lần cho mỗi dữ liệu lưu
  CODES: { SOULX: { gems: 100000 } },
  redeem(raw) {
    const code = String(raw || '').trim().toUpperCase(), d = this.data, gift = this.CODES[code];
    if (!code) return { ok: false, msg: 'Hãy nhập mã.' };
    if (!gift) return { ok: false, msg: 'Mã không hợp lệ.' };
    d.codes = d.codes || [];
    if (d.codes.includes(code)) return { ok: false, msg: 'Mã này đã được sử dụng.' };
    d.codes.push(code);
    if (gift.gems) d.gems += gift.gems; if (gift.gold) d.gold += gift.gold; if (gift.tickets) d.tickets += gift.tickets;
    this.save();
    return { ok: true, msg: `Đổi mã thành công: +${(gift.gems || 0).toLocaleString('vi-VN')} Kim Cương!` };
  },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { /* storage bị chặn: chơi tiếp không lưu */ } },
  reset() { try { localStorage.removeItem(this.KEY); } catch (e) {} this.load(); this.save(); }
};
