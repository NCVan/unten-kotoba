# Kuruma Kotoba — くるまことば

Web tĩnh học từ vựng lái xe ô tô ở Nhật cho người Việt: **1690 từ, 27 chủ đề**, trong đó 241 từ có hình biển báo.
Mỗi từ có chữ Nhật, cách đọc hiragana và nghĩa tiếng Việt.

- **Từ vựng**: danh sách đầy đủ, tìm kiếm bằng tiếng Nhật / hiragana / katakana / tiếng Việt (gõ có dấu hoặc không dấu), lọc theo chủ đề, nghe phát âm, bấm vào biển báo để phóng to.
- **Nhóm học**: bấm nút đánh dấu cạnh mỗi từ để thêm vào nhóm đang chọn, nút `+` để chọn nhiều nhóm hoặc tạo nhóm mới. Đổi tên, xóa, xuất/nhập nhóm ra file `.json`.
- **Flashcard**: học theo nhóm hoặc theo chủ đề, mặt trước tiếng Nhật hoặc tiếng Việt, trộn thẻ, đánh dấu “đã nhớ / chưa nhớ” (từ chưa nhớ được đưa lại cuối lượt). Phím tắt: `Space` lật, `1` chưa nhớ, `2` đã nhớ, `←` thẻ trước, `S` nghe. Trên điện thoại: vuốt phải = đã nhớ, vuốt trái = chưa nhớ.

Nhóm và tiến độ lưu trong `localStorage` của trình duyệt (không cần server).

## Cấu trúc

```
index.html            trang duy nhất (điều hướng bằng #/list, #/groups, #/cards)
css/app.css           giao diện
js/app.js             toàn bộ logic, không thư viện, không bước build
data/vocab.json       DỮ LIỆU GỐC — sửa / thêm từ ở đây
data/vocab.csv        bản xuất cho Excel (sinh từ vocab.json)
assets/signs/         hình biển báo SVG + CREDITS.json (nguồn, giấy phép)
scripts/              công cụ Node (chỉ dùng khi sửa dữ liệu, web không cần)
```

### Định dạng `data/vocab.json`

Mỗi chủ đề có `id`, `ja`, `kana`, `vi` và `items`. Mỗi từ là một mảng:

```json
["駐車禁止", "ちゅうしゃきんし", "Cấm đỗ xe", "316", "ghi chú (tùy chọn)"]
```

Cột thứ 4 là mã hình: web hiển thị `assets/signs/<mã>.svg`. Bỏ trống nếu không có hình.
Nhóm học lưu theo khóa `<id chủ đề>:<từ tiếng Nhật>`, nên đổi nghĩa/cách đọc không làm mất nhóm, còn đổi chữ Nhật thì từ đó sẽ rời khỏi nhóm.

Sau khi sửa dữ liệu:

```bash
node scripts/fetch-signs.mjs
```

```bash
node scripts/check-signs.mjs
```

```bash
node scripts/export-csv.mjs
```

`fetch-signs.mjs` tải các biển còn thiếu từ Wikimedia Commons (tên file `Japan road sign <mã>.svg`), `check-signs.mjs` in bảng đối chiếu tên ↔ file và báo file lỗi, `export-csv.mjs` cập nhật bản Excel. Hình mã `g-…` do `scripts/draw-guide-signs.mjs` vẽ (biển chỉ dẫn đơn giản hóa, dấu hiệu 若葉, 仮免許練習中).

## Chạy thử trên máy

`fetch` không đọc được file khi mở `index.html` trực tiếp, nên cần một server tĩnh:

```bash
python -m http.server 8000
```

rồi mở http://localhost:8000

## Đưa lên GitHub Pages

```bash
git init
```

```bash
git add index.html css js data assets scripts README.md .nojekyll .gitignore
```

```bash
git commit -m "Kuruma Kotoba: từ vựng lái xe ô tô ở Nhật"
```

Tạo repo trên GitHub, rồi:

```bash
git remote add origin https://github.com/<tên-bạn>/<tên-repo>.git
```

```bash
git push -u origin main
```

Vào **Settings → Pages → Build and deployment → Source: Deploy from a branch**, chọn `main` / `/ (root)`, bấm Save. Sau 1–2 phút web chạy ở `https://<tên-bạn>.github.io/<tên-repo>/`.

## Nguồn hình

Biển báo lấy từ Wikimedia Commons: phần lớn thuộc phạm vi công cộng, 6 hình kết hợp biển chính + biển phụ theo CC BY-SA 4.0 (ghi trong `assets/signs/CREDITS.json`). Nội dung từ vựng nên đối chiếu thêm với giáo trình của trường lái (教本) trước khi thi.

