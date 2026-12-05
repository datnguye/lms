# 0007. Phát hành lên GitHub Pages, tên miền riêng

- Trạng thái: Chấp nhận, thu hẹp bởi [0017](0017-trang-cho-google.md)
- Ngày: 2026-12-01

## Bối cảnh

Trang là SPA tĩnh ([0002](0002-static-spa.md)); cần một chỗ công khai, miễn phí, tự deploy khi `main` đổi. Người dùng trỏ tên miền phụ `thibanglai.datnguye.me` về đây.

## Quyết định

- Workflow `.github/workflows/pages.yml` (runner ghim `ubuntu-24.04`: `ubuntu-latest` là 26.04, Playwright 1.56.1 chưa hỗ trợ): mọi pull request và mọi push chạy `check`, `npm test` (100%), `npm run e2e`.
- Chỉ push lên `main` (hoặc chạy tay) mới deploy, và chỉ khi mọi kiểm tra xanh: `npm run site` dựng `_site/` (tệp `CNAME` lấy từ `site` trong `src/web/config.json`) (nội dung `src/web/`, `CNAME`, `.nojekyll`), rồi force-push thành một commit duy nhất lên nhánh **`gh-pages`**.
- GitHub Pages phục vụ từ nhánh `gh-pages`, thư mục gốc, tên miền `thibanglai.datnguye.me` (tệp `CNAME` nằm trên `gh-pages`, không nằm trên `main`).

## Hệ quả

Ngày luật đổi trang tự chuyển ([0006](0006-dated-rule-sets.md)); đổi dữ liệu là merge vào `main`. Cấu hình Pages: nguồn là nhánh `gh-pages` thư mục `/`, *Custom domain* `thibanglai.datnguye.me`, bản ghi DNS `CNAME thibanglai → datnguye.github.io`. Nhánh `gh-pages` chỉ chứa bản phát hành mới nhất; lịch sử nằm ở `main`.

## Xem lại khi

Cần máy chủ (tài khoản, đồng bộ) hoặc GitHub Pages không còn đủ (dung lượng, băng thông).
