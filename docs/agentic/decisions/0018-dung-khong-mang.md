# 0018. Cài lên màn hình chính và dùng không cần mạng (thu hẹp 0002, 0009)

- Trạng thái: Chấp nhận
- Ngày: 2026-12-05

## Bối cảnh

Học viên ôn trên điện thoại, có lúc không có sóng. Trang tĩnh nạp dữ liệu lúc chạy từ raw GitHub ([0009](0009-data-repo.md)), nên mất mạng là không mở được.

## Quyết định

- Trang có `manifest.webmanifest` và icon PNG để cài lên màn hình chính.
- `sw.js` ở gốc site lưu trong máy: mã trang và JSON dữ liệu lấy mạng trước, mất mạng thì dùng bản đã lưu (nên dữ liệu mới vẫn tới ngay khi có mạng); hình lấy bản đã lưu trước. Bộ lưu đặt tên theo phiên bản bản phát hành (commit code và commit `lms-data`), nên hình mới tới khi dữ liệu đổi; phiên bản mới xóa bộ lưu cũ. Không tự `skipWaiting`: service worker mới chạy khi người học đóng hết tab cũ; vì mã lấy mạng trước nên code mới vẫn tới ngay lần mở có mạng.
- Không dùng script hay nút chia sẻ của Zalo: chia sẻ qua bảng chia sẻ của máy, link trỏ tới trang cho Google để có ảnh xem trước.

## Hệ quả

Mở trang một lần có mạng là lần sau dùng được khi mất mạng. Trên iOS, app trên màn hình chính có tiến độ riêng, không chung với Safari. Mỗi lần phát hành, hình được tải lại dần khi xem.

## Xem lại khi

Trang cần thông báo đẩy, hay đồng bộ tiến độ giữa các máy.
