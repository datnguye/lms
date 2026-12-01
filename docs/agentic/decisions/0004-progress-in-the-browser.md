# 0004. Tiến độ người học nằm trong trình duyệt

- Trạng thái: Chấp nhận
- Ngày: 2026-12-01

## Bối cảnh

Bản đầu mỗi trình duyệt một người học, không tài khoản. Lịch sử thi và câu sai quan trọng với người học, không với máy chủ.

## Quyết định

- Đề đang làm, lịch sử thi (mỗi lần thi lưu đủ đề và đáp án để xem lại) và bộ luật đang luyện nằm trong `localStorage`, theo id module. Lịch sử từng câu (ôn câu hay sai) để sau, qua một đề xuất riêng.
- Đáp án không rời trình duyệt; chấm điểm chạy trong trang, theo luật của module.
- **Xóa lịch sử** xóa lịch sử của module sau khi xác nhận.

## Hệ quả

Không đăng nhập, không dữ liệu cá nhân trên máy chủ. Xóa dữ liệu trang hay đổi máy là mất lịch sử.

## Xem lại khi

Một trung tâm đào tạo muốn xem kết quả học viên.
