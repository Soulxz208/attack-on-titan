# ATTACK ON TITAN 3D – PIXEL CHIBI

Mini game 3D (Three.js, không cần build) – điều khiển Levi chibi bằng ODM Gear, săn Titan trong thành phố có tường thành bao quanh.

## Chạy
Mở `index.html` qua một web server tĩnh bất kỳ, ví dụ:

```bash
npx http-server -p 8080 .
# rồi mở http://<ip-máy>:8080 trên iPhone / Android (nên xoay ngang)
```
Có thể deploy thẳng lên GitHub Pages. Three.js r160 được kèm sẵn trong `vendor/`, chạy được offline.

## Điều khiển
| Mobile | Bàn phím / chuột | Chức năng |
|---|---|---|
| Joystick trái | WASD | Di chuyển / lái khi đang đu dây |
| Vuốt nửa phải | Chuột (bấm để khoá chuột) | Xoay camera |
| **MÓC** (giữ) | Chuột phải / F | Bắn 2 dây theo tâm ngắm, thả nút để nhả dây |
| **◀ / ▶** (giữ) | Q / E | Móc 1 dây bên trái / phải để đu vòng quanh nhà |
| **GAS** (giữ) | Shift | Xả gas tăng tốc (nhấn = bùng tốc đột ngột) |
| **NHẢY** | Space | Nhảy; trên không = nhào lộn |
| **CHÉM** | Chuột trái / J | Chém (trên không = xoay chém) |
| **THAY** | R | Thay lưỡi kiếm mới |
| **KHOÁ** | T | Khoá gáy Titan – khi khoá, MÓC sẽ kéo Levi thẳng tới gáy |

Tâm ngắm chuyển **vàng** khi móc được vào nhà, **đỏ** khi móc được vào Titan.
Hòm tiếp tế (cờ xanh) ở quảng trường và trên vài mái nhà: hồi GAS, lưỡi kiếm, máu.

## Cơ chế
- ODM: dây có ràng buộc độ dài (đu như con lắc) + cuộn dây kéo về điểm móc, joystick tạo lực ngang để bay vòng; GAS tăng tốc theo hướng camera/điểm móc.
- Titan: AI lang thang → phát hiện → đuổi theo → vồ/quét/với lên cao; quay đầu nhìn Levi; bị chắn quá lâu sẽ phá sập nhà.
- Chém trúng gáy = tiêu diệt (máu, hit-stop, Titan ngã, bốc hơi). Chém thân chỉ làm Titan khựng lại và làm cùn kiếm.

## Cấu trúc
- `index.html`, `style.css` – HUD + nút cảm ứng
- `js/game.js` – toàn bộ game (thành phố, Levi, Titan, ODM, hiệu ứng, âm thanh tổng hợp)
- `vendor/three.min.js` – Three.js r160 (MIT, xem `vendor/three.LICENSE`)
