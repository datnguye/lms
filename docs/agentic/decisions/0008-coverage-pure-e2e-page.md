# 0008. Phủ 100% hàm thuần, trang đo bằng hành trình E2E

- Trạng thái: Chấp nhận (thu hẹp 0001)
- Ngày: 2026-12-01

## Bối cảnh

[0001](0001-spec-first-quality-gates.md) đòi phủ 100% `src/`. `node:test` chỉ đo tệp mà test import; `src/web/app.js` sống trong trình duyệt (DOM, `fetch`, `localStorage`), nên không nằm trong cổng phủ.

## Quyết định

- Lớp nghiệp vụ và lớp dữ liệu (`src/web/business/`, `src/web/data/`, [0010](0010-three-layers.md)): phủ 100% dòng, nhánh, hàm bằng `npm test`. Logic mới có thể tách khỏi DOM thì phải vào lớp nghiệp vụ.
- Lớp trình bày (`src/web/presentation/`) được đo bằng `npm run e2e` (Playwright với `npm start`): mỗi hành vi người học thấy trong đặc tả có ít nhất một bước E2E; CI chạy nó trước khi deploy.
- Đồng hồ trong E2E dùng `page.clock` hoặc sửa `startedAt` trong `localStorage`, không chờ thật.

## Hệ quả

Cổng phủ đo đúng chỗ luật thi nằm; trang được chứng minh bằng hành trình thật. `app.js` phải mỏng: hiển thị và điều hướng.

## Xem lại khi

Có cách đo phủ trong trình duyệt rẻ và ổn định.
