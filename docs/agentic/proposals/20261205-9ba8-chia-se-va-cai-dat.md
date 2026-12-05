# 20261205-9ba8. Rủ bạn qua Zalo và cài lên điện thoại

- Trạng thái: Đã giao
- Tác giả: Claude, theo yêu cầu của chủ dự án (05/12/2026)
- Mục đặc tả bị đụng: "Trang module", "Trang cho Google", "Kiến trúc", "An toàn"

## Vấn đề

Học viên rủ nhau trong nhóm Zalo của lớp lái xe, nhưng trang không có cách gửi link nào, và link dán vào Zalo không có ảnh xem trước. Học viên ôn trên điện thoại lúc rảnh, có khi không có sóng, mà trang chỉ chạy khi có mạng và không cài lên màn hình chính được.

## Sự thật đã kiểm chứng

Agent `fact-prober`, 05/12/2026:

- Zalo đã gỡ tài liệu nút chia sẻ; script `sp.zalo.me/plugins/sdk.js` cần Official Account (`data-oaid`) và gửi thống kê mỗi lần bấm. Không có URL chia sẻ hay deep link được công bố.
- Zalo nhận chia sẻ chữ qua bảng chia sẻ của Android (`ACTION_SEND text/plain`), nên `navigator.share({ url })` tới được Zalo; WebView Android không có `navigator.share` (MDN browser-compat-data).
- Zalo đọc `og:url`, `og:title`, `og:description`, `og:image` (developers.zalo.me, *Hướng dẫn tạo liên kết để chia sẻ*); phần sau `#` không tới máy chủ nên link `#/…` chỉ xem trước như trang chủ.
- Chrome cài được khi có manifest với `name`/`short_name`, `start_url`, `display: standalone`, icon 192 và 512 px (web.dev, *install criteria*); Safari iOS 26 mở mọi trang thêm vào màn hình chính như web app (webkit.org).
- `raw.githubusercontent.com` gửi `access-control-allow-origin: *` (kiểm 05/12/2026), nên service worker lưu được dữ liệu; `<img>` cần `crossorigin` để không thành phản hồi mờ (opaque). Dữ liệu khoảng 10 MB, dưới mọi hạn mức.
- iOS: app trên màn hình chính có bộ nhớ riêng, không chung `localStorage` với Safari (WebKit bug 181849).

## Đề xuất

- **Rủ bạn ôn cùng** ở trang module: chia sẻ link trang hạng `https://{site}/hang/<id>/` (có ảnh xem trước) qua bảng chia sẻ của máy; máy không có thì chép link, không chép được thì hiện link để tự chép. Không dùng script của Zalo.
- Ảnh xem trước `assets/brand/og.png` (1200×630) cho trang chủ, trang hạng và câu không có hình.
- **Cài lên điện thoại**: `manifest.webmanifest`, icon PNG 180/192/512 (và maskable), `sw.js` ở gốc: mã trang và dữ liệu lấy mạng trước, mất mạng thì dùng bản đã lưu; hình lấy bản đã lưu trước. Bản phát hành điền danh sách tệp của trang vào `sw.js` để mở lần đầu xong là dùng không mạng được.

Quyết định mới [0018](../decisions/0018-dung-khong-mang.md).

## Thay đổi đặc tả

- Trang module: nút **Rủ bạn ôn cùng** và cách chia sẻ.
- Trang cho Google và trang chủ: `og:image` mặc định.
- Kiến trúc: `manifest.webmanifest`, `sw.js`, `npm run brand` dựng icon và ảnh xem trước.
- An toàn: service worker chỉ lưu trong máy, không gửi gì đi.

## Test

- Unit: `test/web/sw.test.mjs` (chạy `sw.js` trong `vm` với `caches`, `fetch` giả: cài đặt lưu danh sách tệp, mạng trước cho trang và JSON, bản lưu khi mất mạng, hình lấy bản lưu trước, bỏ qua yêu cầu không phải GET và nguồn lạ, xóa bộ lưu cũ khi đổi phiên bản); `test/web/manifest.test.mjs` (trường bắt buộc, icon có thật đúng kích thước).
- E2E: **Rủ bạn ôn cùng** gọi `navigator.share` với link trang hạng; không có thì chép link và báo *Đã chép link*.
- Mockup: nút ở kịch bản trang module.

## Chia việc

Một người.

**Đường nối:** `classLink(m, site)` → `{ title, text, url }`.

## Ngoài phạm vi

- Nút chia sẻ của Zalo (script bên thứ ba, cần Official Account).
- Chuyển tiến độ giữa Safari và app trên màn hình chính.
- Thông báo đẩy.

## Câu hỏi mở

Không có.
