# 20261205-4eef. Học luật mới ngay từ bây giờ

- Trạng thái: Chấp nhận
- Tác giả: Dat Nguyen
- Mục đặc tả bị đụng: "Module", "Bộ luật thi theo ngày", "Trang module", "Lý thuyết", "Lộ trình lấy bằng"

## Vấn đề

Ai đăng ký học bây giờ có thể thi sau 01/03/2027, theo luật mới. Trang báo luật sẽ đổi nhưng không cho luyện, bắt đợi tới đúng ngày.

## Sự thật đã kiểm chứng

| Sự thật | Kết quả |
|---|---|
| Số câu, thời gian, điểm đạt từ 01/03/2027 | Có trong Thông tư 108/2026/TT-BCA (hạng B: 50 câu, 33 phút, đạt 45; A1: 40 câu, 27 phút, đạt 36) |
| Cấu trúc đề và bộ câu hỏi mới | Chưa công bố, tra ngày 05/12/2026 |

## Đề xuất

**Luyện theo** có **Luật hiện tại** và **Luật mới**, đổi lúc nào cũng được, đặt ở đầu các trang. Luật mới dùng cấu trúc **tạm tính**, luôn ghi rõ. Quyết định: [0014](../decisions/0014-luat-moi-tam-tinh.md).

## Thay đổi đặc tả

`provisional` và cách rút câu ở "Module"; **Luyện theo** ở "Bộ luật thi theo ngày"; vị trí nút ở "Trang module"; lời báo tạm tính ở "Lý thuyết".

## Test

- Unit, `exam.test.mjs`: bộ không có `criticalFails` rút cả câu điểm liệt trong chương
- Unit, `catalog.test.mjs`: cấu trúc tạm tính vẫn phải đủ số câu
- E2E: chọn **Luật mới**, đề có 50 câu và 33 phút; tải lại vẫn nhớ; đổi về **Luật hiện tại**
- Mockup: kịch bản *module-new-rule*, *journey-new-rule*

## Chia việc

Một người làm, cùng hai đề xuất còn lại. **Thứ tự phát hành:** trang thật đọc `lms-data` nhánh `main` lúc chạy, còn CI test với `main` của nó. Vì vậy đẩy `lms-data` trước, rồi đẩy `src/` ngay sau đó. Trong vài phút ở giữa, trang cũ cho chọn luật mới mà chưa ghi *tạm tính*.

**Đường nối:** không có giao diện mới; `selectedRule()` giữ nguyên.

## Ngoài phạm vi

- Bộ câu hỏi mới: thêm khi Cục CSGT công bố.

## Câu hỏi mở

Không có.
