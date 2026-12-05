# 20261205-693f. Theo dõi bộ câu hỏi mới

- Trạng thái: Chấp nhận
- Tác giả: Dat Nguyen
- Mục đặc tả bị đụng: "Theo dõi bộ câu hỏi" (mới)

## Vấn đề

Thông tư 108/2026 giao Cục CSGT xây bộ câu hỏi mới cho đề từ 01/03/2027, nhưng chưa công bố ngày. Không ai muốn ngày nào cũng vào kiểm tra tay.

## Sự thật đã kiểm chứng

Ngày 05/12/2026: <https://csgt.bocongan.gov.vn/van-ban> là một bảng, mỗi dòng có số thứ tự, số hiệu, ngày đăng `dd/mm/yyyy` và link tới trang văn bản. Bộ 600 câu đăng 05/05/2026; chưa có bộ câu hỏi mới.

Sau khi gộp, ngày 05/12/2026: chạy trên GitHub, `fetch` tới trang CSGT lỗi `ETIMEDOUT` (IPv4) và `ENETUNREACH` (IPv6); Worker trên Cloudflare cũng không đọc được. Từ Việt Nam thì đọc bình thường. Người dùng chọn dò tin trên các báo thay cho trang CSGT.

## Đề xuất

Workflow chạy 6 giờ một lần, dò RSS các báo, mở issue khi có bài về bộ câu hỏi, bộ đề hay cấu trúc đề sát hạch.

## Thay đổi đặc tả

Mục "Theo dõi bộ câu hỏi".

## Test

- Unit, `test/scripts/question-bank.test.mjs`: lọc bài theo chủ đề (bảng tiêu đề thật hay gặp) và 14 ngày, một feed lỗi không chặn feed khác, một link một lần, không mở trùng issue, feed lỗi thì báo lỗi, tiêu đề dài, `@`

## Chia việc

Một người làm: `.github/scripts/question-bank.mjs`, `.github/workflows/question-bank.yml` và test.

**Đường nối:** `bankNews(items, now)` lọc tin đã đọc bằng `parseFeed()` của máy chủ tin.

## Ngoài phạm vi

- Tự cập nhật `lms-data`: bộ câu hỏi mới cần người kiểm chứng.

## Câu hỏi mở

Không có.
