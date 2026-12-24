# Đường Chiều — Chill Drive

Ngồi yên, xe tự lái, nghe nhạc. Mở `index.html` bằng Chrome/Edge/Safari/Firefox rồi bấm **Bắt đầu**.

- 12 bản đồ: Mỹ, Châu Âu, Nhật Bản, Iceland — mỗi nơi có ven biển, thành phố lớn và đồi núi
- Hoàng hôn → đêm trăng → bình minh → ban ngày, có thể bật mưa
- 3 kênh nhạc được tạo trực tiếp bằng WebAudio (không dùng file nhạc nào)

| Phím | Chức năng |
|---|---|
| B | Chọn bản đồ |
| N | Sang nước tiếp theo |
| C | Đổi góc máy |
| T | Đổi thời gian |
| M | Đổi kênh nhạc |
| S | Tắt/bật tiếng |
| R | Mưa |
| V | Tốc độ |
| Q | Đẹp / nhẹ máy |
| F | Toàn màn hình |

## Sửa code

`index.html` được tạo từ `src/`: `npm install && npm run build`.

Ảnh trời, bề mặt và mô hình quét: [Poly Haven](https://polyhaven.com) (CC0). Tải lại bằng
`node tools/fetch-assets.mjs && node tools/process-assets.mjs && node tools/impostors.mjs`
(sau proxy thì thêm `NODE_USE_ENV_PROXY=1`).
