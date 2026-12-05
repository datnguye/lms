# 20261205-2b28. Trang tĩnh cho Google

- Trạng thái: Chấp nhận
- Tác giả: Claude, theo yêu cầu của chủ dự án (05/12/2026)
- Mục đặc tả bị đụng: "Kiến trúc", "Trang" (mục mới *Trang cho Google*), "An toàn"

## Vấn đề

Người học hay gõ thẳng câu hỏi hay tên hạng lên Google (*"hành vi nào dưới đây bị nghiêm cấm đáp án"*, *"thi thử bằng lái C1"*). Cả trang là một SPA định tuyến bằng `#`, nên Google chỉ thấy trang chủ: 600 câu, giải thích và 15 hạng không có trang nào hiện trong kết quả tìm kiếm.

## Sự thật đã kiểm chứng

- Google không đánh chỉ mục phần sau `#` thành trang riêng; mỗi URL cần đường dẫn thật và HTML có sẵn nội dung (tài liệu Google Search Central về JavaScript SEO và sitemap).
- GitHub Pages phục vụ `thu-muc/index.html` tại `thu-muc/` (đã có `.nojekyll`).
- Bộ 600 câu là văn bản công khai của Cục CSGT (quyết định 0005); hình minh họa © datnguye (CC BY-ND 4.0), ghi công ở chân trang.

## Đề xuất

Lúc build site (`npm run site`), đọc `lms-data` và viết thêm các **trang cho Google**: HTML tĩnh, không JavaScript, cùng `style.css`, mỗi trang có link vào đúng chỗ của trang học:

- `/cau-hoi/` bộ 600 câu theo chương; `/cau-hoi/chuong-<n>/` các câu của chương; `/cau-hoi/<số>/` một câu với hình, đáp án đúng, giải thích, hạng nào có câu này và hạng nào coi là câu điểm liệt.
- `/hang/` 15 hạng; `/hang/<id>/` một hạng: lái xe gì, đề hiện nay và từ khi luật đổi, các chương, danh sách câu điểm liệt.
- `sitemap.xml`, `robots.txt`; mỗi trang có `canonical`, `description`, thẻ Open Graph. Hình bộ câu được chép vào `/hinh/` để Google tìm được và trang không tải gì từ xa.
- Trang chủ thêm link tới `/hang/` và `/cau-hoi/` trong phần giới thiệu (người không chạy JavaScript và Google cũng thấy).
- Site ghi commit `lms-data` đã dùng vào `data-version.txt`; workflow chạy mỗi ngày và chỉ build khi `lms-data` có commit mới.

Quyết định mới [0017](../decisions/0017-trang-cho-google.md) thu hẹp 0002 và 0009.

## Thay đổi đặc tả

- Kiến trúc: thêm `src/site/` (hàm thuần dựng trang cho Google, dùng `format.js` và hàm thuần của `business/`); `npm run site` cần `lms-data`.
- Trang: mục *Trang cho Google* mô tả đường dẫn, nội dung, thẻ meta, link vào trang học.
- An toàn: nội dung tới HTML qua `esc()`; trang cho Google không có script và không tải gì từ xa.

## Test

- Unit, `test/site/pages.test.mjs`: đủ số trang và đường dẫn; trang câu có đáp án đúng, giải thích, hạng, câu điểm liệt theo hạng (B1 khác B), link trước/sau và vào trang học; trang hạng có luật hiện nay và luật mới; `sitemap.xml` liệt kê mọi trang; mọi chữ từ dữ liệu được escape; chạy trên dữ liệu thật thì không link nội bộ nào trỏ tới trang không có.
- Ảnh chụp và axe: `npm run shots` chụp ba trang mẫu (một hạng, một chương, một câu có hình).

## Chia việc

Một người.

**Đường nối:** `sitePages({ modules, classes, site })` → `[{ path, html }]`, `sitemap(paths, site, day)`.

## Ngoài phạm vi

- Giao diện sáng cho trang cho Google: trang không có script, dùng giao diện tối mặc định như trang chủ trước khi nạp.
- Đăng ký Google Search Console (chủ dự án tự làm bằng tài khoản của mình).
- Trang cho thẻ bài sa hình.

## Câu hỏi mở

Không có.
