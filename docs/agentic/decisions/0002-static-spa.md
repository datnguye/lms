# 0002. Một SPA tĩnh, không máy chủ

- Trạng thái: Chấp nhận
- Ngày: 2026-12-01

## Bối cảnh

Luyện thi lý thuyết chỉ cần đọc dữ liệu (module, câu hỏi, hình), rút đề và chấm điểm, tất cả làm được trong trình duyệt. Không cần cơ sở dữ liệu, tài khoản, hay máy chủ ứng dụng; người dùng muốn trang luyện thi là SPA tĩnh.

## Quyết định

- Sản phẩm là SPA tĩnh: `src/web/` (`index.html`, `app.js`, `style.css`, `exam.js`, `catalog.js`) cạnh `modules/`. Định tuyến bằng hash nên chạy trên mọi static host (GitHub Pages, Nginx, S3) và từ `npm start`.
- HTML, CSS, ES module thuần; không build, không TypeScript, không framework, không phụ thuộc runtime. Thư viện trình duyệt (ví dụ engine 3D của mô phỏng) được vendor vào `src/web/vendor/` kèm giấy phép, sau khi có quyết định gọi tên nó.
- Logic (rút đề, chấm điểm, kiểm tra module) là hàm thuần không đụng DOM, test bằng `node:test`.
- Node ≥ 22.12 chỉ để test và công cụ dev (`npm start` là máy chủ tĩnh dev trên `127.0.0.1`).
- Không tài nguyên từ xa: font và hình giao diện đi cùng trang. Ngoại lệ duy nhất là dữ liệu module, nạp từ URL trong `config.json` ([0009](0009-data-repo.md)).

## Hệ quả

Triển khai là chép hai thư mục. Không có gì phải vận hành, và không có gì để tấn công ngoài một trang tĩnh. Đổi lại: không đồng bộ tiến độ, và mọi đáp án đúng nằm trong `questions.json` ai cũng đọc được (đây là bộ đề công khai, nên chấp nhận).

## Xem lại khi

Người học cần tài khoản, đồng bộ giữa thiết bị, hoặc một trung tâm cần xem kết quả.
