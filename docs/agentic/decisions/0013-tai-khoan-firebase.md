# 0013. Tài khoản và lượt lái qua Firebase, không máy chủ riêng

- Trạng thái: Đề xuất
- Ngày: 2026-12-01
- Thay một phần [0002](0002-static-spa.md) (không máy chủ, không tài nguyên từ xa), [0004](0004-progress-in-the-browser.md) (không đăng nhập), [0011](0011-adsense-with-consent.md) (danh sách tài nguyên từ xa; quảng cáo không còn là bên thứ ba duy nhất chạy trong trang, vì có reCAPTCHA ở trang Đăng nhập)

## Bối cảnh

Sa hình cần đếm lượt lái theo người: miễn phí 1 lượt mỗi ngày, gói Pro không giới hạn trong 6 tháng. Đếm theo người cần đăng nhập, và người học Việt Nam quen đăng nhập bằng số điện thoại và mã OTP. Trang là SPA tĩnh trên GitHub Pages, không có máy chủ của mình.

Đã kiểm chứng ngày 2026-12-01 (agent `fact-prober`, tài liệu Firebase và văn bản luật):

- Firebase Authentication gửi OTP tới số Việt Nam, cần gói Blaze, US$0,13 mỗi SMS, 10 SMS đầu mỗi ngày miễn phí; bản web cần reCAPTCHA. Dịch vụ Auth chỉ chạy ở Mỹ.
- Firestore security rules đủ để chặn 1 lượt mỗi ngày mà không cần Cloud Functions.
- SDK là ES module, Apache-2.0, vendor được.
- Số điện thoại là dữ liệu cá nhân cơ bản; đồng ý phải rõ ràng, không đánh dấu sẵn; lưu ở Mỹ là chuyển dữ liệu xuyên biên giới, phải lập hồ sơ trong 60 ngày.

## Quyết định

- **Tài khoản bằng Firebase Authentication** (số điện thoại + OTP).
  - **Lượt lái bằng Firestore** ở `asia-southeast1`: `claims/{uid}_{YYYY-MM-DD}` chỉ cho tạo (ngày trong id khớp `request.time` + 7 giờ), không cho sửa; `users/{uid}.proUntil` chỉ chủ trang ghi; chủ tài khoản xóa được `claims` và `users` của mình khi xóa tài khoản.
  - Không Cloud Functions, không máy chủ riêng. `firestore.rules` nằm trong repo này, test bằng emulator.
- **SDK vendor** vào `src/web/vendor/firebase/`, kèm `LICENSE` và `NOTICE`, ghim phiên bản; không nạp từ gstatic.
  - Chỉ trang Sa hình, Lái, Kết quả sa hình, Đăng nhập và Tài khoản nạp SDK và gọi Firebase; script reCAPTCHA chỉ ở trang Đăng nhập.
  - Lý thuyết không gọi gì: đầu trang đọc bản nhớ `lms:account` trong trình duyệt.
- **Firebase chỉ biết hai điều**: số điện thoại, và uid nào đã dùng lượt ngày nào, chế độ nào.
  - Lịch sử, điểm, lỗi, đáp án vẫn ở trình duyệt. Trang không gửi chúng đi (trừ ảnh kết quả người học tự chia sẻ hay tải về).
- **Giới hạn lượt là rào mềm**: trang tự kiểm, nên người sửa được code thì lách được. Không dùng nó để giữ bí mật.
- `config.json` › `firebase: null` tắt mọi thứ trên: không đăng nhập, sa hình không giới hạn. Chỉ cho dev và test.

## Hệ quả

- Vẫn phát hành tĩnh lên GitHub Pages, không có máy chủ phải vận hành.
- Nhưng giờ có hóa đơn (SMS), một dự án Firebase phải giữ, dữ liệu cá nhân phải bảo vệ, và nghĩa vụ pháp lý của chủ trang: hồ sơ chuyển dữ liệu, đồng ý, xóa dữ liệu theo yêu cầu.
- `npm start` trên `127.0.0.1` cần số điện thoại thử của Firebase, vì không dùng được `localhost`.

## Xem lại khi

- Cần chấm điểm đáng tin (xếp hạng, chứng nhận cho trung tâm): khi đó cần chấm ở máy chủ.
- Có thanh toán: webhook cần một function, nghĩa là cần Cloud Functions.
- Chi phí SMS vượt doanh thu.
