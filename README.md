# Sunfall Deathmatch

Game bắn súng góc nhìn thứ nhất (FPS) 3D chạy trực tiếp trên trình duyệt điện thoại, dựng bằng Three.js (WebGL). Mở `index.html` là vào trận ngay, không cần cài đặt.

## Lối chơi
- Deathmatch tự do với 5 bot. Bot tự tìm đường (A* trên lưới bản đồ), nghe tiếng súng, săn người chơi và bắn cả nhau.
- Chết thì hồi sinh sau 2 giây ở điểm xa địch nhất, kèm 1,3 giây bảo vệ. Trận không bao giờ kết thúc.
- Hạ một mục tiêu thì được hồi đầy máu.

## Vũ khí
| | Đầu | Thân | Chân |
|---|---|---|---|
| Súng trường VX-7 (25 viên, 9,75 viên/giây) | **160** (hạ ngay) | 40 | 34 |
| Dao | 50 (đâm lưng 150) | | |

Súng có giật theo mẫu, độ loe đạn tăng khi chạy hoặc nhảy, ngắm ADS, thay đạn có hoạt ảnh tháo/lắp băng đạn, và hoạt ảnh xem súng. Dao có hai kiểu chém luân phiên, và nút MÚA DAO tung dao lộn hai vòng, bắt lại rồi xoay quanh lưỡi.

## Điều khiển
**Điện thoại (cầm ngang):** joystick bên trái · vuốt nửa phải để xoay camera · BẮN (giữ rồi kéo để vừa bắn vừa ngắm; có thêm nút bắn phụ bên trái) · NGẮM · NẠP · NHẢY · NGỒI · ĐỔI vũ khí · MÚA DAO. Chạm vào bảng điểm để mở bảng xếp hạng.

**Máy tính:** click để khóa chuột · WASD · chuột trái bắn · chuột phải ngắm · R nạp · Q/1/2/con lăn đổi vũ khí · Y múa dao · C ngồi · Space nhảy · Shift đi chậm · Tab bảng điểm.

## Hiệu năng
- Toàn bộ bản đồ tĩnh được gộp còn khoảng 15 draw call. Bóng đổ chỉ tính một lần. Bot dùng bóng tròn giả.
- Chế độ đồ họa **Tự động**: khi FPS dưới 47 thì hạ độ phân giải render (tối thiểu 0,6x), rồi mới tắt bóng đổ. Khi máy chạy ổn định trên 57 FPS thì nâng dần lên lại. Có thể chọn cố định Cao hoặc Thấp và chỉnh độ nhạy trong nút bánh răng.

## Chạy
Phục vụ thư mục này qua HTTP bất kỳ (ví dụ GitHub Pages, hoặc `python3 -m http.server`) rồi mở trên điện thoại. Three.js r128 được tải từ cdnjs, dự phòng jsDelivr, rồi đến bản kèm theo trong `lib/`.
