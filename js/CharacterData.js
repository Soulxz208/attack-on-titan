/* CharacterData — trường, nhân vật, tuyệt kỹ, duyên đội hình.
   Toàn bộ dữ liệu ở dạng thuần (data-driven): muốn đổi nhân vật chỉ cần sửa mảng CHARACTERS,
   muốn thay mô hình bằng .glb chỉ cần thêm trường `model:'path.glb'` và nạp trong Chibi3DBuilder. */
window.G = window.G || {};

G.SCHOOLS = {
  hoshizora: { name: 'Hoshizora', full: 'THPT Hoshizora', jersey: '#17171c', trim: '#ff7a1a', num: '#ffffff', shorts: '#17171c',
    li: { jersey: '#ff7a1a', trim: '#17171c', num: '#17171c' } },
  seiran: { name: 'Seiran', full: 'Học viện Seiran', jersey: '#f4f7f6', trim: '#14b8a6', num: '#0f766e', shorts: '#0f766e',
    li: { jersey: '#14b8a6', trim: '#f4f7f6', num: '#ffffff' } },
  akaneko: { name: 'Akaneko', full: 'THPT Akaneko', jersey: '#c81e2c', trim: '#16161a', num: '#ffffff', shorts: '#16161a',
    li: { jersey: '#16161a', trim: '#c81e2c', num: '#ffffff' } },
  fukuhara: { name: 'Fukuhara', full: 'Học viện Fukuhara', jersey: '#f2f2f2', trim: '#16161a', accent: '#eab308', num: '#16161a', shorts: '#16161a',
    li: { jersey: '#eab308', trim: '#16161a', num: '#16161a' } },
  shiramine: { name: 'Shiramine', full: 'Học viện Shiramine', jersey: '#f5f3f7', trim: '#4c1d95', num: '#4c1d95', shorts: '#4c1d95',
    li: { jersey: '#4c1d95', trim: '#f5f3f7', num: '#ffffff' } },
  inazuma: { name: 'Inazuma', full: 'THPT Inazuma', jersey: '#141416', trim: '#f5f5f5', accent: '#dc2626', num: '#f5f5f5', shorts: '#141416',
    li: { jersey: '#f5f5f5', trim: '#dc2626', num: '#141416' } },
  national: { name: 'Quốc Gia', full: 'Đội Tuyển Quốc Gia', jersey: '#d7192d', trim: '#ffffff', num: '#ffffff', shorts: '#d7192d',
    li: { jersey: '#ffffff', trim: '#d7192d', num: '#d7192d' } },
  friendly: { name: 'Liên Trường', full: 'Đội Liên Trường', jersey: '#2563eb', trim: '#f8fafc', num: '#ffffff', shorts: '#1e3a8a',
    li: { jersey: '#f8fafc', trim: '#2563eb', num: '#2563eb' } }
};

G.RARITY = {
  R: { name: 'R', color: '#3b82f6', rank: 0, shard: 5 },
  SR: { name: 'SR', color: '#a855f7', rank: 1, shard: 10 },
  SSR: { name: 'SSR', color: '#f5b301', rank: 2, shard: 20 },
  UR: { name: 'UR', color: '#ff3d6e', rank: 3, shard: 30 }
};

G.POS_NAME = { S: 'Chuyền hai', MB: 'Phụ công', WS: 'Chủ công', OP: 'Đối chuyền', Li: 'Libero' };

/* Tuyệt kỹ: trig = hành động kích hoạt. mult = hệ số sức mạnh. */
G.SKILLS = {
  lightning_quick: { name: 'Công Nhanh Tia Chớp', trig: ['spike'], color: '#ff8a1f', mult: 1.55, desc: 'Đường công nhanh nhất sân. Mạnh tối đa khi cùng sân với Kuroda Ren.' },
  royal_toss: { name: 'Đường Chuyền Đế Vương', trig: ['set', 'serve'], color: '#3b82f6', mult: 1.5, desc: 'Chuyền chính xác tuyệt đối, chủ công +35% lực. Hoặc Nhảy Giao Bóng uy lực.' },
  cyclone_dig: { name: 'Lốc Xoáy Cứu Bóng', trig: ['dig'], color: '#facc15', mult: 1, desc: 'Lăn cứu bóng tầm xa, chuyển thẳng thành bước 1 hoàn hảo.' },
  read_block: { name: 'Chắn Đọc Bóng', trig: ['block'], color: '#fde047', mult: 1, desc: 'Mở rộng tường chắn gấp đôi, khóa góc đập đối thủ.' },
  ace_pierce: { name: 'Cú Đập Ace Xuyên Chắn', trig: ['spike'], color: '#f97316', mult: 1.6, desc: 'Cú đập xuyên thủng mọi hàng chắn.' },
  thunder_serve: { name: 'Giao Bóng Sấm Sét', trig: ['serve'], color: '#14b8a6', mult: 1.8, desc: 'Nhảy giao bóng tốc độ khủng khiếp, sát vạch cuối.' },
  owl_cross: { name: 'Đập Chéo Góc Cực Gắt', trig: ['spike'], color: '#eab308', mult: 1.6, desc: 'Cú đập chéo sân góc hẹp, gần như không thể đỡ.' },
  lefty_cannon: { name: 'Đại Bác Tay Trái', trig: ['spike', 'serve'], color: '#7c3aed', mult: 1.7, desc: 'Cú đập tay trái nặng xoáy, phá vỡ mọi đội hình phòng thủ.' },
  dual_serve: { name: 'Giao Bóng Song Thức', trig: ['serve'], color: '#dc2626', mult: 1.65, desc: 'Ngẫu nhiên Nhảy Bóng Bay hoặc Nhảy Xoáy — đối thủ không thể đoán.' },
  cat_reflex: { name: 'Phản Xạ Mèo Đen', trig: ['block', 'dig'], color: '#ef4444', mult: 1, desc: 'Chắn và cứu bóng bằng phản xạ thần tốc.' },
  pudding_brain: { name: 'Bộ Não Điều Phối', trig: ['set'], color: '#f59e0b', mult: 1.35, desc: 'Đọc trận đấu — đường chuyền tránh hoàn toàn hàng chắn.' },
  /* Tuyệt kỹ cơ bản theo vị trí cho thẻ không có tuyệt kỹ riêng */
  basic_spike: { name: 'Đập Toàn Lực', trig: ['spike'], color: '#f43f5e', mult: 1.3, desc: 'Dồn toàn lực vào một cú đập.' },
  basic_set: { name: 'Chuyền Chuẩn Xác', trig: ['set'], color: '#60a5fa', mult: 1.2, desc: 'Một đường chuyền hoàn hảo cho chủ công.' },
  basic_block: { name: 'Chắn Vững Chãi', trig: ['block'], color: '#a3e635', mult: 1, desc: 'Nhảy chắn với độ phủ rộng hơn.' },
  basic_dig: { name: 'Cứu Bóng Thần Tốc', trig: ['dig'], color: '#22d3ee', mult: 1, desc: 'Cứu một cú đập tưởng như chắc chắn ghi điểm.' }
};

/* stats: [Đập, Nhảy, Tốc độ, Đỡ bóng, Chuyền, Chắn] */
G.CHARACTERS = [
  // ---- Hoshizora (áo đen viền cam) ----
  { id: 'sora', name: 'Hayate Sora', school: 'hoshizora', num: 10, pos: ['MB', 'WS'], rarity: 'SSR', h: 1.28,
    hair: { style: 'spiky', c: '#ff8418', c2: '#ffb347' }, eye: '#8a4a12', eyeStyle: 'round', skin: '#ffe0c7',
    stats: [78, 98, 96, 45, 32, 55], skill: 'lightning_quick', hype: 1.1,
    quote: 'Chỉ cần có bạn chuyền, mình sẽ bay cao hơn bất kỳ ai!' },
  { id: 'ren', name: 'Kuroda Ren', school: 'hoshizora', num: 9, pos: ['S'], rarity: 'SSR', h: 1.6,
    hair: { style: 'bowl', c: '#16161e' }, eye: '#1d4ed8', eyeStyle: 'sharp', skin: '#ffe2cc',
    stats: [80, 76, 76, 72, 98, 70], skill: 'royal_toss',
    quote: 'Đường chuyền sẽ đến đúng chỗ. Việc của cậu là đập!' },
  { id: 'tetsu', name: 'Mori Tetsu', school: 'hoshizora', num: 4, pos: ['Li'], rarity: 'SSR', h: 1.3,
    hair: { style: 'spikeup', c: '#141418', c2: '#ffd43b' }, eye: '#5b3a1a', eyeStyle: 'round', skin: '#ffdcc0',
    stats: [30, 62, 92, 98, 60, 10], skill: 'cyclone_dig', hype: 1.2,
    quote: 'Đừng lo phía sau — chừng nào bóng chưa chạm sàn, mình còn đó!' },
  { id: 'aoi', name: 'Shirakawa Aoi', school: 'hoshizora', num: 11, pos: ['MB'], rarity: 'SSR', h: 1.82,
    hair: { style: 'neat', c: '#f1d27a' }, eye: '#a16207', eyeStyle: 'sharp', skin: '#ffe6d2', glasses: true,
    stats: [66, 70, 60, 62, 55, 97], skill: 'read_block',
    quote: 'Chỉ là bóng chuyền thôi mà... nhưng chắn được thì cũng vui.' },
  { id: 'kenta', name: 'Ishida Kenta', school: 'hoshizora', num: 1, pos: ['WS'], rarity: 'SR', h: 1.6,
    hair: { style: 'short', c: '#1c1c22' }, eye: '#4b3621', eyeStyle: 'default', skin: '#f9d6b8',
    stats: [70, 64, 66, 90, 55, 62], skill: null,
    quote: 'Phòng thủ vững thì đội mới bay cao được. Tập trung nào!' },
  { id: 'goro', name: 'Yamato Goro', school: 'hoshizora', num: 5, pos: ['WS'], rarity: 'SR', h: 1.62,
    hair: { style: 'bald', c: '#e9c3a3' }, eye: '#3f2a14', eyeStyle: 'fierce', skin: '#f6d1b1',
    stats: [82, 66, 70, 58, 40, 55], skill: null, hype: 1.35,
    quote: 'Hừ hừ! Cú đập này là dành cho cả khán đài!' },
  { id: 'ryo', name: 'Takeda Ryo', school: 'hoshizora', num: 3, pos: ['WS', 'OP'], rarity: 'SSR', h: 1.8,
    hair: { style: 'bun', c: '#5a3a24' }, eye: '#4b2e14', eyeStyle: 'gentle', skin: '#f3cdae', beard: true,
    stats: [95, 72, 62, 60, 42, 66], skill: 'ace_pierce',
    quote: 'Cứ chuyền cho mình... lần này mình sẽ đập xuyên qua!' },
  { id: 'yuki', name: 'Asano Yuki', school: 'hoshizora', num: 2, pos: ['S'], rarity: 'SR', h: 1.58,
    hair: { style: 'neat', c: '#c9ccd6' }, eye: '#6b4f2a', eyeStyle: 'gentle', skin: '#ffe4cf',
    stats: [55, 58, 64, 70, 84, 52], skill: null,
    quote: 'Mỗi đường chuyền là một lời nhắn gửi đồng đội.' },
  // R — năm nhất / dự bị
  { id: 'hisashi', name: 'Tadano Hisashi', school: 'hoshizora', num: 6, pos: ['S'], rarity: 'R', h: 1.55,
    hair: { style: 'short', c: '#3b2f2a' }, eye: '#3b2f2a', eyeStyle: 'default', skin: '#fbd9bd',
    stats: [45, 48, 52, 50, 62, 40], skill: null, quote: 'Mình sẽ cố hết sức để không làm ai thất vọng!' },
  { id: 'shun', name: 'Kobayashi Shun', school: 'hoshizora', num: 7, pos: ['MB'], rarity: 'R', h: 1.72,
    hair: { style: 'short', c: '#2a2a30' }, eye: '#2a2a30', eyeStyle: 'default', skin: '#f6d2b6',
    stats: [52, 55, 46, 40, 35, 60], skill: null, quote: 'Cao là lợi thế, mình sẽ tận dụng nó.' },
  { id: 'kou', name: 'Narita Kou', school: 'hoshizora', num: 8, pos: ['WS'], rarity: 'R', h: 1.6,
    hair: { style: 'spiky', c: '#4a3424', c2: '#6b4a32' }, eye: '#4a3424', eyeStyle: 'round', skin: '#fcdcc2',
    stats: [58, 55, 55, 48, 38, 45], skill: null, quote: 'Một ngày nào đó mình sẽ là chủ công số một!' },
  { id: 'mitsu', name: 'Ueno Mitsu', school: 'hoshizora', num: 12, pos: ['Li'], rarity: 'R', h: 1.45,
    hair: { style: 'short', c: '#5b4636' }, eye: '#5b4636', eyeStyle: 'gentle', skin: '#ffe0c9',
    stats: [28, 45, 60, 62, 48, 12], skill: null, quote: 'Đỡ bóng... mình đang luyện mỗi ngày!' },

  // ---- Seiran (trắng – xanh ngọc) ----
  { id: 'amano', name: 'Amano Kaito', school: 'seiran', num: 1, pos: ['S'], rarity: 'UR', h: 1.72,
    hair: { style: 'curly', c: '#8a5a3c' }, eye: '#7c4a2a', eyeStyle: 'gentle', skin: '#ffe2cc',
    stats: [88, 80, 78, 80, 96, 74], skill: 'thunder_serve',
    quote: 'Thiên tài à? Mình chỉ là người chưa bao giờ ngừng luyện tập thôi~' },
  { id: 'iwaki', name: 'Iwaki Hajime', school: 'seiran', num: 4, pos: ['WS'], rarity: 'SR', h: 1.68,
    hair: { style: 'spikeup', c: '#1d1d24', c2: '#1d1d24' }, eye: '#2b2b2b', eyeStyle: 'fierce', skin: '#f2c9a8',
    stats: [84, 70, 68, 72, 50, 64], skill: null, quote: 'Bớt nói nhảm đi, tập trung vào trận đấu!' },
  { id: 'kaneda', name: 'Kaneda Yutaro', school: 'seiran', num: 12, pos: ['MB'], rarity: 'SR', h: 1.76,
    hair: { style: 'short', c: '#e8d9b0' }, eye: '#3a2a1a', eyeStyle: 'default', skin: '#f9d8be',
    stats: [64, 72, 58, 46, 40, 76], skill: null, quote: 'Tầm cao này là để chắn bóng!' },
  { id: 'mizuno', name: 'Mizuno Hikaru', school: 'seiran', num: 13, pos: ['MB'], rarity: 'R', h: 1.7,
    hair: { style: 'neat', c: '#4b3b2b' }, eye: '#4b3b2b', eyeStyle: 'sleepy', skin: '#f9dcc4',
    stats: [50, 56, 50, 42, 40, 58], skill: null, quote: 'Ừm... tiết kiệm sức là chiến thuật đấy.' },
  { id: 'wada', name: 'Wada Shin', school: 'seiran', num: 2, pos: ['Li'], rarity: 'R', h: 1.5,
    hair: { style: 'bald', c: '#d9b597' }, eye: '#3a2a1a', eyeStyle: 'round', skin: '#f5cfae',
    stats: [26, 44, 58, 64, 44, 10], skill: null, quote: 'Đầu trọc nhưng tay đỡ chắc!' },

  // ---- Akaneko (đỏ – đen) ----
  { id: 'kurosawa', name: 'Kurosawa Jin', school: 'akaneko', num: 1, pos: ['MB'], rarity: 'SSR', h: 1.78,
    hair: { style: 'messy', c: '#18181f' }, eye: '#8b5a1a', eyeStyle: 'sleepy', skin: '#f7d6bc',
    stats: [74, 76, 66, 74, 55, 92], skill: 'cat_reflex',
    quote: 'Chắn bóng là trò chơi tâm lý. Và mình chưa thua bao giờ~' },
  { id: 'kotone', name: 'Kotone Nagi', school: 'akaneko', num: 5, pos: ['S'], rarity: 'SSR', h: 1.56,
    hair: { style: 'pudding', c: '#f2cf62', c2: '#2a2018' }, eye: '#c5a028', eyeStyle: 'cat', skin: '#fde7d6',
    stats: [45, 52, 62, 72, 94, 48], skill: 'pudding_brain',
    quote: 'Thắng nhanh rồi về chơi game... nghe hợp lý đấy.' },
  { id: 'hayama', name: 'Hayama Mori', school: 'akaneko', num: 3, pos: ['Li'], rarity: 'SR', h: 1.46,
    hair: { style: 'short', c: '#c8a37a' }, eye: '#6b4a2a', eyeStyle: 'default', skin: '#ffe2cc',
    stats: [26, 52, 76, 90, 56, 10], skill: null, quote: 'Bóng nào tới, mình đỡ bóng đó.' },
  { id: 'inuzuka', name: 'Inuzuka Taro', school: 'akaneko', num: 6, pos: ['WS'], rarity: 'R', h: 1.62,
    hair: { style: 'spiky', c: '#9ca3af', c2: '#d1d5db' }, eye: '#3f3f46', eyeStyle: 'round', skin: '#f5d0b4',
    stats: [60, 58, 62, 44, 36, 42], skill: null, quote: 'Chạy! Nhảy! Đập! Vui quá đi!' },

  // ---- Fukuhara (trắng – đen – vàng) ----
  { id: 'hoshino', name: 'Hoshino Raiden', school: 'fukuhara', num: 4, pos: ['WS'], rarity: 'UR', h: 1.74,
    hair: { style: 'horned', c: '#e5e7eb', c2: '#18181b' }, eye: '#f59e0b', eyeStyle: 'round', skin: '#ffe0c7',
    stats: [97, 84, 74, 60, 45, 70], skill: 'owl_cross', hype: 1.25,
    quote: 'HEY HEY HEY! Nhìn cú đập của mình này!!' },
  { id: 'akaba', name: 'Akaba Keiji', school: 'fukuhara', num: 5, pos: ['S'], rarity: 'SR', h: 1.66,
    hair: { style: 'short', c: '#22222a' }, eye: '#1e3a5f', eyeStyle: 'sleepy', skin: '#fbe0cb',
    stats: [55, 60, 62, 66, 86, 56], skill: null, quote: 'Bình tĩnh nào. Đội trưởng của chúng ta sẽ ổn thôi.' },
  { id: 'kohara', name: 'Kohara Aki', school: 'fukuhara', num: 7, pos: ['MB'], rarity: 'SR', h: 1.74,
    hair: { style: 'neat', c: '#d6b98c' }, eye: '#5a4630', eyeStyle: 'default', skin: '#f8d6ba',
    stats: [66, 70, 60, 50, 44, 74], skill: null, quote: 'Mình làm gì cũng được, cứ giao cho mình.' },
  { id: 'sakuma', name: 'Sakuma Jo', school: 'fukuhara', num: 9, pos: ['Li'], rarity: 'R', h: 1.48,
    hair: { style: 'spikeup', c: '#3f3f46', c2: '#3f3f46' }, eye: '#3f3f46', eyeStyle: 'default', skin: '#f9dbc3',
    stats: [24, 46, 62, 66, 46, 10], skill: null, quote: 'Libero là lá chắn cuối cùng!' },

  // ---- Shiramine (trắng – tím đậm) ----
  { id: 'ushio', name: 'Ushio Takeru', school: 'shiramine', num: 1, pos: ['OP', 'WS'], rarity: 'UR', h: 1.86,
    hair: { style: 'shortolive', c: '#5b5a2e' }, eye: '#4d4a1e', eyeStyle: 'sharp', skin: '#f1c9a6', lefty: true,
    stats: [99, 82, 70, 72, 40, 78], skill: 'lefty_cannon',
    quote: 'Sức mạnh tuyệt đối không cần chiến thuật.' },
  { id: 'kagura', name: 'Kagura Satoru', school: 'shiramine', num: 5, pos: ['MB'], rarity: 'SR', h: 1.84,
    hair: { style: 'spikeup', c: '#dc2626', c2: '#dc2626' }, eye: '#7f1d1d', eyeStyle: 'cat', skin: '#fde2cf',
    stats: [62, 72, 64, 48, 40, 84], skill: null, quote: 'Đoán xem mình sẽ chắn hướng nào nè~' },
  { id: 'shiraishi', name: 'Shiraishi Ken', school: 'shiramine', num: 10, pos: ['S'], rarity: 'SR', h: 1.64,
    hair: { style: 'neat', c: '#3a2f28' }, eye: '#3a2f28', eyeStyle: 'sharp', skin: '#fbdcc6',
    stats: [50, 56, 60, 62, 84, 54], skill: null, quote: 'Mọi đường chuyền đều phải hoàn hảo.' },
  { id: 'yamane', name: 'Yamane Hayato', school: 'shiramine', num: 14, pos: ['Li'], rarity: 'SR', h: 1.6,
    hair: { style: 'short', c: '#2d2d2d' }, eye: '#2d2d2d', eyeStyle: 'gentle', skin: '#f5d1b4',
    stats: [26, 50, 70, 88, 52, 10], skill: null, quote: 'Đỡ bóng chính xác là nền móng của chiến thắng.' },
  { id: 'kurata', name: 'Kurata Shin', school: 'shiramine', num: 8, pos: ['WS'], rarity: 'R', h: 1.7,
    hair: { style: 'bowl', c: '#2b2b33' }, eye: '#2b2b33', eyeStyle: 'fierce', skin: '#f8d8bf',
    stats: [64, 60, 56, 42, 36, 48], skill: null, quote: 'Mình sẽ vượt qua cả tiền bối!' },

  // ---- Inazuma (đen – trắng – đỏ) ----
  { id: 'miyabi', name: 'Miyabi Sou', school: 'inazuma', num: 7, pos: ['S'], rarity: 'UR', h: 1.74,
    hair: { style: 'sidepart', c: '#f5d76e', c2: '#8a6a2a' }, eye: '#6b4a1a', eyeStyle: 'sharp', skin: '#ffe3cd',
    stats: [84, 80, 76, 74, 97, 70], skill: 'dual_serve',
    quote: 'Chuyền đẹp tới mức này mà đập hỏng thì... cậu nghỉ đi nhé?' },
  { id: 'kitano', name: 'Kitano Shin', school: 'inazuma', num: 1, pos: ['WS'], rarity: 'SR', h: 1.68,
    hair: { style: 'neat', c: '#e5e7eb' }, eye: '#4b5563', eyeStyle: 'gentle', skin: '#fbe2cf',
    stats: [68, 62, 64, 84, 58, 60], skill: null, quote: 'Làm đúng việc mỗi ngày — đó là bí quyết.' },
  { id: 'sunagawa', name: 'Sunagawa Rin', school: 'inazuma', num: 10, pos: ['MB'], rarity: 'SSR', h: 1.8,
    hair: { style: 'short', c: '#4a3b2f' }, eye: '#6b5a2a', eyeStyle: 'sleepy', skin: '#f3cfb2',
    stats: [80, 76, 64, 56, 46, 86], skill: null, quote: 'Cú đập xoay người này... khó đỡ lắm đấy.' },
  { id: 'akane', name: 'Akane Michi', school: 'inazuma', num: 11, pos: ['Li'], rarity: 'SR', h: 1.55,
    hair: { style: 'spiky', c: '#3b2f2a', c2: '#5b4636' }, eye: '#3b2f2a', eyeStyle: 'round', skin: '#f9dac2',
    stats: [26, 50, 72, 88, 54, 10], skill: null, quote: 'Hàng thủ cứ để mình lo!' },
  { id: 'ochiai', name: 'Ochiai Ken', school: 'friendly', num: 3, pos: ['S'], rarity: 'R', h: 1.6,
    hair: { style: 'neat', c: '#7c4a2a' }, eye: '#7c4a2a', eyeStyle: 'default', skin: '#fbd9bd',
    stats: [42, 46, 50, 48, 58, 40], skill: null, quote: 'Liên trường cũng có thể làm nên bất ngờ!' },

  // ---- Bản Quốc Gia (UR) ----
  { id: 'sora_nat', name: 'Hayate Sora • Quốc Gia', base: 'sora', school: 'national', origin: 'hoshizora', num: 21, pos: ['WS', 'OP'], rarity: 'UR', h: 1.4,
    hair: { style: 'spiky', c: '#ff7a10', c2: '#ffb347' }, eye: '#8a4a12', eyeStyle: 'sharp', skin: '#f6cfac',
    stats: [92, 100, 99, 80, 60, 70], skill: 'lightning_quick', hype: 1.2,
    quote: 'Mình đã học cách bay — giờ là lúc chạm tới đỉnh cao nhất!' },
  { id: 'ren_nat', name: 'Kuroda Ren • Quốc Gia', base: 'ren', school: 'national', origin: 'hoshizora', num: 20, pos: ['S'], rarity: 'UR', h: 1.66,
    hair: { style: 'bowl', c: '#101018' }, eye: '#1d4ed8', eyeStyle: 'sharp', skin: '#ffe2cc',
    stats: [90, 82, 80, 80, 100, 80], skill: 'royal_toss',
    quote: 'Đế vương không còn đơn độc nữa. Cả đội — tiến lên!' }
];

G.CHAR = {};
G.CHARACTERS.forEach(c => { G.CHAR[c.id] = c; if (!c.origin) c.origin = c.school; });

/* Duyên đội hình (Bond) */
G.BONDS = [
  { id: 'freak', name: 'Bộ Đôi Kỳ Quái', need: [['sora', 'sora_nat'], ['ren', 'ren_nat']], desc: 'Mở khóa Công Nhanh Tia Chớp tối đa (+40% lực), +5% Nhảy.',
    fx: { jmp: 0.05, quickBoost: 0.4 } },
  { id: 'catwall', name: 'Mèo Đỏ Phòng Ngự', need: [['kurosawa'], ['kotone']], desc: '+15% Đỡ bóng & Chắn cho toàn đội.', fx: { rcv: 0.15, blk: 0.15 } },
  { id: 'hoshi4', name: 'Tinh Thần Hoshizora', school: 'hoshizora', count: 4, desc: '4 cầu thủ Hoshizora: +10% tốc độ nạp Khí Thế.', fx: { hype: 0.1 } },
  { id: 'backline', name: 'Bức Tường Hậu Phương', need: [['tetsu'], ['kenta']], desc: '+10% Đỡ bóng toàn đội.', fx: { rcv: 0.1 } },
  { id: 'nation', name: 'Song Tinh Quốc Gia', need: [['sora_nat'], ['ren_nat']], desc: '+8% toàn bộ chỉ số.', fx: { all: 0.08 } },
  { id: 'seiran2', name: 'Song Sát Seiran', need: [['amano'], ['iwaki']], desc: '+10% Đập & Chuyền.', fx: { pow: 0.1, set: 0.1 } },
  { id: 'owl', name: 'Cú Đêm Fukuhara', need: [['hoshino'], ['akaba']], desc: '+12% Đập, +10% Khí Thế.', fx: { pow: 0.12, hype: 0.1 } }
];

/* Câu thoại khi chiêu mộ thành công theo phẩm chất (bổ sung câu riêng của nhân vật) */
G.STAT_KEYS = ['pow', 'jmp', 'spd', 'rcv', 'set', 'blk'];
G.STAT_NAMES = { pow: 'Đập', jmp: 'Nhảy', spd: 'Tốc độ', rcv: 'Đỡ bóng', set: 'Chuyền', blk: 'Chắn' };
