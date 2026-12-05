# 0003. Module là một thư mục dữ liệu

- Trạng thái: Chấp nhận, thu hẹp bởi [0016](0016-bo-cau-goc.md)
- Ngày: 2026-12-01

## Bối cảnh

Module đầu tiên là bằng lái hạng B; sẽ còn nữa (hạng khác, môn khác). Đăng ký một module không được cần code. Luật thi còn đổi theo thông tư: từ 01/03/2027 đề lý thuyết hạng B là 50 câu trong 33 phút, đạt từ 45, bỏ câu điểm liệt (Thông tư 108/2026/TT-BCA Phụ lục III, Điều 41 khoản 2).

## Quyết định

- Module là `modules/<id>/` (trong repo dữ liệu riêng, nạp qua URL trong `config.json`, [0009](0009-data-repo.md)) gồm `module.json` (tên, chương, luật thi), `questions.json` và `images/`. Danh mục là các id trong `index.json` của dữ liệu (static host không liệt kê được thư mục) có `module.json` hợp lệ, theo `order`.
- Luật thi (số câu mỗi đề, cấu trúc đề theo chương, điểm đạt, thời gian, câu điểm liệt) là dữ liệu trong `module.json`, thành **các bộ luật có ngày hiệu lực** ([0006](0006-dated-rule-sets.md)). Code đọc, không bao giờ viết cứng một con số.
- Module có thể gọi tên một **mô phỏng**; bản thân mô phỏng là code trong `src/web/`, đặc tả bằng đề xuất riêng.
- Trang kiểm tra mọi module khi nạp, và `npm test` kiểm tra mọi module thật; module hỏng bị từ chối kèm lý do, không hiện nửa vời.

## Hệ quả

Thêm module, hay đổi luật thi khi thông tư đổi, là một pull request dữ liệu mà bộ nạp chứng minh hợp lệ. Lược đồ nằm trong đặc tả, nên đổi lược đồ là đổi đặc tả.

## Xem lại khi

Module cần soạn trên trang thay vì trong git.
