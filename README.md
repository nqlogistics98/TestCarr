# Đường Chiều — Chill Drive

Ngồi yên, xe tự lái, nghe nhạc. Mở `index.html` bằng Chrome/Edge/Safari/Firefox rồi bấm **Bắt đầu**.

- 12 bản đồ: Mỹ, Châu Âu, Nhật Bản, Iceland — mỗi nơi có ven biển, thành phố lớn và đồi núi
- Trời chụp thật, tự đổi theo vòng một ngày: ban ngày → hoàng hôn → chạng vạng → đêm trăng → bình minh
- 20 kiểu thời tiết, tự đổi theo khí hậu từng nước hoặc chọn tay:
  - Nắng và gió: trời quang, mây rải rác, nhiều mây, u ám, gió thu lá bay, gió hoa anh đào
  - Mưa: mưa phùn, mưa, mưa như trút, mưa giông có sét, cầu vồng sau mưa
  - Tuyết: tuyết nhẹ, tuyết rơi, bão tuyết, nắng trên tuyết
  - Sương và cát: sương sớm, sương mù, bão cát (vùng núi)
  - Trời đêm: đêm đầy sao, đêm cực quang (hai kiểu này tự chuyển sang ban đêm)
- Cây và cỏ 3D lay theo gió; mặt đường ướt, đọng vũng hoặc phủ tuyết theo thời tiết
- 3 kênh nhạc và âm thanh môi trường (mưa, gió, sấm, chim, dế, sóng biển) được tạo trực tiếp bằng WebAudio
  (không dùng file âm thanh nào)

| Phím | Chức năng |
|---|---|
| B | Chọn bản đồ, thời tiết và giờ |
| N | Sang nước tiếp theo |
| C | Đổi góc máy |
| T | Đổi thời gian |
| M | Đổi kênh nhạc |
| S | Tắt/bật tiếng |
| R | Đổi thời tiết |
| V | Tốc độ |
| Q | Đẹp / nhẹ máy |
| F | Toàn màn hình |

## Sửa code

`index.html` được tạo từ `src/`: `npm install && npm run build`.

Ảnh trời, bề mặt, lá cây và mô hình quét: [Poly Haven](https://polyhaven.com) (CC0). Tạo lại `assets/`
(sau proxy thì thêm `NODE_USE_ENV_PROXY=1`; các bước dựng ảnh lá cần Chromium của Playwright):

```sh
node tools/fetch-assets.mjs && node tools/process-assets.mjs   # bề mặt, đá, cỏ, dải phân cách
node tools/fetch-skies.mjs && node tools/process-skies.mjs     # ảnh trời (danh sách ở tools/sky-list.mjs)
node tools/impostors.mjs                                       # lá, vỏ cây cho thảm thực vật
```
