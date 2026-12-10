# Chibi Spike 3D

Game bóng chuyền 3D phong cách anime chibi, góc nhìn từ trên cao, chạy trực tiếp trên trình duyệt (Three.js + HTML/CSS/JS, không cần build).

## Chạy thử

Mở `index.html` qua một web server tĩnh, ví dụ:

```bash
python3 -m http.server 8000
# rồi mở http://localhost:8000
```

Hoặc bật **GitHub Pages** (Settings → Pages → Deploy from branch → `main` / root) để chơi trên điện thoại qua Safari/Chrome.

Thêm `?fast` vào URL để chơi trận ngắn 3 điểm.

## Điều khiển

| Phím | Hành động |
|---|---|
| WASD / mũi tên | Di chuyển chủ công (lên = tiến về lưới), ngắm khi đập |
| J / Z | Đỡ bóng, chuyền bóng |
| Space | Nhảy đập, nhảy chắn, giao bóng |
| Shift | Lăn cứu bóng |
| K / X | Tuyệt kỹ (khi đầy Khí Thế) |
| P / Esc | Tạm dừng |

Trên điện thoại có cần điều khiển ảo và nút cảm ứng.

## Tính năng

- Nhân vật Chibi 3D dựng bằng code (toon shading, viền anime, biểu cảm khuôn mặt vẽ canvas).
- Trận 4v4, chu trình 3 chạm, chắn bóng, cứu bóng, Tuyệt kỹ với cut-in và camera điện ảnh.
- Leo Rank 6 bậc, Gacha (UR 1.5% / SSR 8.5% / SR 30% / R 60%, Pity 50), Đội hình & Duyên, Lên cấp / Đột phá sao.
- Tiến trình lưu trong `localStorage`.

## Cấu trúc

```
index.html            giao diện & CSS
js/CharacterData.js   trường, nhân vật, tuyệt kỹ, duyên
js/SaveManager.js     lưu tiến trình
js/AudioManager.js    âm thanh Web Audio
js/Chibi3DBuilder.js  dựng nhân vật 3D chibi
js/Court3DScene.js    nhà thi đấu, lưới, bảng điểm, hiệu ứng
js/BallPhysics3D.js   vật lý bóng
js/SkillSystem.js     chỉ số, duyên, tuyệt kỹ
js/TeamAI.js          điều khiển trận đấu & AI
js/GachaSystem.js     gacha
js/RankSystem.js      rank
js/UI.js              màn hình & HUD
js/main.js            renderer, camera, vòng lặp
```

Nhân vật và trường trong game là sáng tác nguyên bản.
