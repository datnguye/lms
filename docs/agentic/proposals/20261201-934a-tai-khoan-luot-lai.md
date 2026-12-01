# 20261201-934a. Tài khoản bằng số điện thoại, 1 lượt lái mỗi ngày, gói Pro

- Trạng thái: Nháp
- Tác giả: Dat Nguyen
- Mục đặc tả bị đụng: Nền tảng, Kiến trúc (`config.json`, `vendor/`, `data/account.js`), Trang (đầu trang, mục mới *Đăng nhập*, *Tài khoản*; *Sa hình*), Quyền riêng tư, An toàn

## Vấn đề

Sa hình tốn công dựng và duy trì hơn lý thuyết nhiều. Chủ trang muốn ai cũng thử được, nhưng ai luyện nhiều thì trả tiền: mỗi người được 1 lượt lái miễn phí mỗi ngày, gói Pro lái không giới hạn. Muốn đếm "mỗi người" thì phải biết người đó là ai, nên cần đăng nhập. Ở Việt Nam ai cũng có số điện thoại, không phải ai cũng nhớ mật khẩu.

## Sự thật đã kiểm chứng

Agent `fact-prober`, ngày 2026-12-01.

**Firebase** (firebase.google.com, cloud.google.com)

- Đăng nhập bằng số điện thoại (SMS OTP) chạy được với số Việt Nam. Dự án mới chặn SMS tới mọi vùng; phải thêm VN vào danh sách cho phép.
- Gửi SMS bắt buộc gói **Blaze** (gắn tài khoản thanh toán). Giá **US$0,13 mỗi SMS tới Việt Nam**; 10 SMS đầu mỗi ngày miễn phí. Gói Spark không gửi được SMS.
- Bản web cần reCAPTCHA (`RecaptchaVerifier`, ẩn được). Tên miền phải nằm trong *Authorized domains*; `localhost` không dùng được cho đăng nhập số điện thoại.
- Firebase Authentication **chỉ chạy ở trung tâm dữ liệu Mỹ**. Firestore đặt được ở `asia-southeast1` (Singapore), và không đổi được sau khi tạo.
- Deploy bất kỳ Cloud Function nào cũng cần Blaze. **Firestore security rules đủ để chặn 1 lượt mỗi ngày** mà không cần function: tài liệu `claims/{uid}_{ngày}` chỉ cho tạo, không cho sửa hay xóa; ngày lấy từ `request.time + 7 giờ`. Việt Nam không đổi giờ mùa hè. Đây là thiết kế từ các khối đã kiểm chứng, chưa chạy thử.
- Firebase JS SDK 13.4.0, giấy phép Apache-2.0, là ES module không cần build. Vendor được vào trang.

**Luật Việt Nam**

- Số điện thoại là **dữ liệu cá nhân cơ bản** (NĐ 356/2025 Điều 3 khoản 7).
- Đồng ý phải rõ ràng, riêng cho từng mục đích, lưu lại được. Im lặng không phải là đồng ý; **cấm đánh dấu sẵn** (Luật 91/2025 Điều 9; NĐ 356 Điều 6).
- Lưu trên đám mây nước ngoài là **chuyển dữ liệu xuyên biên giới**. Phải lập *hồ sơ đánh giá tác động chuyển dữ liệu xuyên biên giới* và gửi trong 60 ngày từ lần chuyển đầu (Luật 91/2025 Điều 20, 22; NĐ 356 Điều 17, 18). Miễn trừ cho hộ kinh doanh và doanh nghiệp siêu nhỏ **không** áp cho điều này (Điều 38). Cá nhân làm trang riêng có phải nộp không: chưa rõ.
- Bán gói Pro trên trang (có chức năng đặt hàng trực tuyến) là *nền tảng thương mại điện tử kinh doanh trực tiếp*: phải thông báo và được **UBND cấp tỉnh** xác nhận trước khi bán (Luật TMĐT 122/2025 Điều 14; NĐ 248/2026 Điều 23, 24; NĐ 52/2013 đã hết hiệu lực 01/07/2026). Chỉ áp khi có thanh toán, tức đề xuất sau.

## Đề xuất

- **Đăng nhập** `#/login`, bằng số điện thoại và mã OTP 6 số qua Firebase Authentication.
  - Hộp **đồng ý** không đánh dấu sẵn: lưu số điện thoại trên Google Firebase (máy chủ ở Mỹ) để đăng nhập và đếm lượt lái.
  - Chỉ cần đăng nhập để lái sa hình. Lý thuyết, ôn tập và trang sa hình (sơ đồ, bảng lỗi, lịch sử) vẫn mở, không cần tài khoản.
- **Lượt lái**: tài khoản miễn phí được **1 lượt mỗi ngày** theo giờ Việt Nam, dùng cho *Thi sa hình* hoặc *Luyện từng bài*.
  - Bấm bắt đầu là tạo `claims/{uid}_{YYYY-MM-DD}` trên Firestore, trong một transaction (mất mạng thì thất bại, không xếp hàng chờ); rules chỉ cho tạo một lần và kiểm ngày theo giờ máy chủ.
  - Tạo được thì lái. Đã có thì báo hết lượt.
- **Gói Pro**: trả một lần, lái không giới hạn trong **6 tháng**, không tự gia hạn.
  - Tài khoản Pro có `users/{uid}.proUntil`. Chỉ chủ trang ghi được, từ Firebase console; rules cấm trang ghi.
  - Có Pro thì không tạo tài liệu lượt.
  - Trang hiện *Gói Pro: sắp mở bán*. Mua và thanh toán là đề xuất sau.
- **Tài khoản** `#/account`: số điện thoại (che giữa), gói và hạn, lượt hôm nay, **Đăng xuất**, **Xóa tài khoản**.
  - **Xóa tài khoản** hỏi lại (và đòi mã OTP mới khi phiên đã cũ), rồi xóa `claims/{uid}_*`, `users/{uid}`, tài khoản Auth và `lms:account`. Rules cho chủ tài khoản xóa dữ liệu của chính mình.
- **Đầu trang** đọc bản nhớ `lms:account` (`{ phone, proUntil }`), nên trang lý thuyết không nạp Firebase.
- **Dữ liệu không đổi chỗ**:
  - Lịch sử sa hình, điểm và lỗi vẫn chỉ ở trình duyệt ([0004](../decisions/0004-progress-in-the-browser.md)).
  - Firestore chỉ biết *uid này đã dùng lượt ngày nào, chế độ nào*. Trang không gửi điểm hay đáp án đi đâu.
- **Rào mềm**: xe chạy và chấm trong trình duyệt, nên người rành kỹ thuật lách được giới hạn. Chấp nhận: giới hạn để chia công bằng, không để giữ bí mật. Sân nằm công khai ở lms-data.
- **Kỹ thuật** ([0013](../decisions/0013-tai-khoan-firebase.md)):
  - SDK vendor vào `src/web/vendor/firebase/` kèm giấy phép, chỉ nạp ở trang Sa hình, Lái, Kết quả sa hình, Đăng nhập và Tài khoản; script reCAPTCHA chỉ ở trang Đăng nhập.
  - `config.json` thêm `firebase` (cấu hình web của dự án) hoặc `null`. `null` thì sa hình lái không cần đăng nhập, không giới hạn: chỉ cho dev và test.
- **Việc của chủ trang, ngoài code**:
  - Bật Blaze, đặt ngân sách cảnh báo; cho phép vùng SMS chỉ VN; thêm `thibanglai.datnguye.me` vào *Authorized domains*.
  - Tạo Firestore ở `asia-southeast1`.
  - Lập hồ sơ chuyển dữ liệu xuyên biên giới trong 60 ngày từ khi mở đăng nhập; nhờ luật sư xác nhận.

## Thay đổi đặc tả

Áp vào `docs/agentic/spec.md`:

- Nền tảng: dòng *Tài khoản*.
- Kiến trúc: `config.json` › `firebase`, `vendor/firebase/`, `data/account.js`, `business/quota.js`.
- Trang: đầu trang có **Đăng nhập** hoặc số điện thoại đã che; mục mới *Đăng nhập* và *Tài khoản*; *Sa hình* thêm dòng lượt lái và luật bắt đầu một lượt.
- Quyền riêng tư: số điện thoại, nơi lưu (Mỹ), mục đích, cách xóa.
- An toàn: ngoại lệ tài nguyên từ xa cho Firebase và reCAPTCHA, chỉ ở các trang đó.

## Test

- Unit:
  - `business/quota.js` (bảng trường hợp): khóa ngày theo giờ Việt Nam ở 23:59 và 00:00; Pro còn hạn, hết hạn, đúng giây hết hạn; chưa đăng nhập; `firebase: null`.
  - `data/account.js`, với Firebase giả tiêm vào: tạo lượt thành công; đã có tài liệu nên hết lượt; mất mạng thì báo lỗi, không tính lượt.
- Rules: `firestore.rules` test bằng Firebase emulator. Tạo lần hai cùng ngày bị chặn; id sai ngày bị chặn; sửa lượt bị chặn; xóa lượt của người khác bị chặn, của mình thì được; trang ghi `proUntil` bị chặn; đọc `users` của người khác bị chặn. Đây là công cụ dev mới, cần Java cho emulator; xem câu hỏi mở.
- E2E (Playwright, Firebase giả qua `config.firebase` trỏ tới stub cục bộ):
  - Chưa đăng nhập mà bấm **Thi sa hình** thì sang **Đăng nhập**.
  - Gửi mã khi chưa đồng ý thì báo lỗi.
  - Đăng nhập xong, lái một lượt; quay lại thì nút tắt, kèm *Lượt mới lúc 00:00*.
  - Pro thì lái nhiều lượt.
  - **Xóa tài khoản** hỏi lại.
- Mockup: kịch bản *Sa hình: chưa đăng nhập*, *Sa hình: hết lượt hôm nay*, *Đăng nhập: số điện thoại*, *Đăng nhập: mã OTP*, *Tài khoản*, *Lái: luyện ghép ngang* (tài khoản Pro).

## Chia việc

| Phần | Người làm | Đường dẫn | Sau |
|---|---|---|---|
| lượt | | `src/web/business/quota.js`, `test/web/business/quota.test.mjs` | — |
| firebase | | `src/web/data/account.js`, `src/web/vendor/firebase/`, `firestore.rules`, `test/web/data/account.test.mjs` | — |
| nối | | `src/web/business/services.js` (`services.account`), `src/web/data/storage.js` (`lms:account`, `lms:phone-consent`) | lượt, firebase |
| trang | | `src/web/presentation/` (đăng nhập, tài khoản, đầu trang, nút lái), `test/e2e/account.spec.mjs` | nối; sa hình (20261201-e4a8) |

**Đường nối:**

- `createAccount(firebase, config)` trả về `{ user(): null | { uid, phone, proUntil }, sendCode(phone, recaptchaElementId), verify(code), signOut(), remove(), claimDrive(mode) → 'ok' | 'used' | 'offline' }`; trình bày gọi qua `services.account`, không import SDK.
- `quotaState(user, usedToday, nowMs)` trả về `'guest' | 'free' | 'used' | 'pro'`.

## Ngoài phạm vi

- Thanh toán và mua gói Pro: cổng thanh toán, hóa đơn, thông báo website TMĐT với UBND tỉnh, thuế. Để đề xuất sau.
- Đồng bộ lịch sử sa hình giữa thiết bị.
- Đăng nhập bằng Zalo, Google, email.
- Chặn gian lận thật sự (chấm điểm trên máy chủ).
- Chống lạm dụng SMS ngoài những gì Firebase làm sẵn (giới hạn theo IP, reCAPTCHA).

## Câu hỏi mở

- **Chi phí SMS**: US$0,13 mỗi mã, trừ 10 mã miễn phí mỗi ngày. 1.000 lượt đăng nhập mới mỗi ngày là khoảng US$129 mỗi ngày. Có cần giữ đăng nhập lâu (Firebase giữ phiên mặc định) và đặt trần ngân sách không?
- Lượt miễn phí có tính cả *Luyện từng bài* không? Đề xuất đang tính cả hai, theo "lái 1 lần".
- Cá nhân làm trang có phải nộp hồ sơ chuyển dữ liệu xuyên biên giới không? Cần luật sư.
- Test rules bằng Firebase emulator thêm Java vào máy dev. Chấp nhận, hay chỉ test bằng tay trước khi phát hành?
- Thời điểm đồng ý chỉ lưu trong trình duyệt (`lms:phone-consent`) có đủ *lưu lại được* theo NĐ 356 Điều 6 không, hay phải ghi cả vào Firestore cạnh tài khoản? Cần luật sư.
