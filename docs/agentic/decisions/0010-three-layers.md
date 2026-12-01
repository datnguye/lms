# 0010. Mã nguồn chia ba lớp: trình bày, nghiệp vụ, dữ liệu

- Trạng thái: Chấp nhận
- Ngày: 2026-12-01

## Bối cảnh

Toàn bộ trang từng nằm trong một `app.js`: DOM, luật thi, `fetch`, `localStorage` lẫn lộn. Luật thi và tiến độ người học chỉ được kiểm qua test trình duyệt, chậm và khó phủ hết nhánh.

## Quyết định

- `src/web/presentation/` (lớp trình bày): DOM, định tuyến, sự kiện, đồng hồ, dựng HTML. Chỉ gọi lớp nghiệp vụ.
- `src/web/business/` (lớp nghiệp vụ): bộ luật thi, rút đề, chấm điểm, kiểm tra module, tiến độ (thi, nộp, hết giờ, lịch sử, bộ luật đang luyện). Không đụng DOM; nhận dữ liệu và `now`, `random` qua tham số.
- `src/web/data/` (lớp dữ liệu): `fetch` JSON từ URL dữ liệu, đọc ghi JSON trong một Web Storage. Không có luật.
- Phụ thuộc đi một chiều: trình bày → nghiệp vụ → dữ liệu. `business/services.js` là nơi duy nhất nối nghiệp vụ với dữ liệu.
- Phủ 100% áp cho `business/` và `data/` ([0008](0008-coverage-pure-e2e-page.md)); `presentation/` đo bằng test E2E.

## Hệ quả

Luật thi và tiến độ có test đơn vị nhanh, phủ đủ nhánh; lớp trình bày mỏng. Đổi nơi lưu (ví dụ một máy chủ sau này) chỉ đụng lớp dữ liệu.

## Xem lại khi

Có máy chủ ứng dụng: lớp dữ liệu khi đó gọi API thay vì `fetch` tệp tĩnh.
