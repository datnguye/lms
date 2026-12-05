# 0009. Dữ liệu module nằm ở repo riêng, trang nạp qua link raw đặt trong cấu hình

- Trạng thái: Chấp nhận (thay một phần 0002: dữ liệu được nạp từ xa), thu hẹp bởi [0017](0017-trang-cho-google.md)
- Ngày: 2026-12-01

## Bối cảnh

Dữ liệu (câu hỏi, hình, luật thi) đổi theo nhịp khác code: thông tư mới, sửa một câu, thêm module. Hình nặng (hàng MB). Gắn dữ liệu vào code (thư mục trong repo, hay submodule) buộc mỗi lần đổi dữ liệu phải phát hành lại trang.

Kiểm chứng ngày 2026-12-01: `curl -I -H 'Origin: …' https://raw.githubusercontent.com/datnguye/lms-data/main/index.json` trả `access-control-allow-origin: *` và `cache-control: max-age=300`.

## Quyết định

- Dữ liệu module nằm ở <https://github.com/datnguye/lms-data> (public): `index.json` và mỗi module một thư mục.
- Trang đọc `config.json` cạnh `index.html`: `{ "data": "<URL gốc của dữ liệu>" }`, mặc định `https://raw.githubusercontent.com/datnguye/lms-data/main/`. Mọi `index.json`, `module.json`, `questions.json` và hình đều nạp tương đối với URL đó. Đổi nguồn (nhánh, tag, commit, máy chủ khác) là sửa một dòng cấu hình.
- Bản phát hành của LMS chỉ chứa `src/web/`; không đóng gói dữ liệu.
- Dev và test dùng bản clone `lms-data` cạnh repo (`../lms-data`, hoặc biến `LMS_DATA`): `npm start` phục vụ nó ở `/data/` và trỏ `config.json` vào đó; test E2E không chạm mạng. CI checkout `lms-data` để `npm test` kiểm tra mọi module thật.

## Hệ quả

- Đổi dữ liệu trên `main` của `lms-data` lên trang trong khoảng 5 phút (cache của raw), không cần phát hành lại.
- Đổi lại: dữ liệu hỏng đẩy lên `main` cũng lên ngay. Trang vẫn kiểm tra từng module khi nạp và từ chối module hỏng kèm lý do; muốn chặn trước thì trỏ `config.json` vào một tag hay commit đã qua CI thay vì `main`.
- Trang cần mạng tới `raw.githubusercontent.com`; đây là ngoại lệ duy nhất cho luật "không tài nguyên từ xa" của 0002.

## Xem lại khi

Cần chặn dữ liệu hỏng trước khi lên trang, hoặc raw GitHub giới hạn lưu lượng.
