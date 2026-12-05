# 20261205-693f. Theo dõi bộ câu hỏi mới

- Trạng thái: Chấp nhận
- Tác giả: Dat Nguyen
- Mục đặc tả bị đụng: "Theo dõi bộ câu hỏi" (mới)

## Vấn đề

Thông tư 108/2026 giao Cục CSGT xây bộ câu hỏi mới cho đề từ 01/03/2027, nhưng chưa công bố ngày. Không ai muốn ngày nào cũng vào kiểm tra tay.

## Sự thật đã kiểm chứng

Ngày 05/12/2026: <https://csgt.bocongan.gov.vn/van-ban> là một bảng, mỗi dòng có số thứ tự, số hiệu, ngày đăng `dd/mm/yyyy` và link tới trang văn bản. Bộ 600 câu đăng 05/05/2026; chưa có bộ câu hỏi mới.

## Đề xuất

Workflow chạy mỗi ngày, mở issue khi có văn bản mới về bộ câu hỏi, bộ đề hay cấu trúc đề.

## Thay đổi đặc tả

Mục "Theo dõi bộ câu hỏi".

## Test

- Unit, `test/tools/question-bank.test.mjs`: đọc bảng mẫu, lọc theo tên và ngày, bỏ CAND, không mở trùng issue, trang lỗi thì báo lỗi

## Chia việc

Một người làm: `tools/question-bank.mjs`, `.github/workflows/question-bank.yml` và test.

**Đường nối:** `newDocuments(html, since)` trả `[{ title, code, date, url }]`.

## Ngoài phạm vi

- Tự cập nhật `lms-data`: bộ câu hỏi mới cần người kiểm chứng.

## Câu hỏi mở

Không có.
