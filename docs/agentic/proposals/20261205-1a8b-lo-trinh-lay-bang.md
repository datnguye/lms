# 20261205-1a8b. Lộ trình lấy bằng

- Trạng thái: Chấp nhận
- Tác giả: Dat Nguyen
- Mục đặc tả bị đụng: "Module", "Trang module", "Lộ trình lấy bằng" (mới)

## Vấn đề

Người mới chưa biết chọn trường nào, nộp giấy gì, học bao lâu và thi mấy phần. Trang hiện bắt đầu từ lúc đã ngồi học.

## Sự thật đã kiểm chứng

Agent `fact-prober`, ngày 05/12/2026: 77 dữ kiện, 66 đã xác minh. Văn bản chính: Thông tư 108/2026/TT-BCA, Thông tư 12/2025/TT-BCA (nội dung thi tới 28/02/2027), Thông tư 14/2025/TT-BXD sửa đổi 2026, Nghị định 94/2026/NĐ-CP, Thông tư 154/2025/TT-BTC, Thông tư 36/2024/TT-BYT.

| Sự thật | Kết quả |
|---|---|
| Hạng B thi mấy phần | Lý thuyết, sa hình, đường trường; không còn mô phỏng từ 01/07/2026 |
| Giữ kết quả | Lý thuyết 1 năm; sa hình theo thời gian còn lại của lý thuyết |
| Đổi từ 01/03/2027 | Đề 50 câu; đường trường ít nhất 5 km, 12 bài; thực hành A1 còn 3 phút |
| Phí thi hạng B | 100.000 + 350.000 + 80.000 đồng |

**Chưa xác minh được, nên không đưa vào trang:** thi ở tỉnh khác nơi thường trú; một trang tra cứu trường cho cả nước; mức VNeID khi vào thi; lệ phí khi chỉ lấy bằng điện tử; học phí thị trường.

## Đề xuất

Trang **Lộ trình lấy bằng** cho hạng B (9 bước) và A1 (8 bước), dữ liệu ở `module.json` › `journey`.

## Thay đổi đặc tả

Mục "Lộ trình lấy bằng" mới; `journey` ở "Module"; ô đầu tiên của **Hướng dẫn** ở "Trang module".

## Test

- Unit: mục theo ngày (ẩn, hiện, sắp áp dụng), **Làm gì** và **Đạt khi** viết từ bộ luật; `catalog.test.mjs` từ chối `journey` sai cấu trúc
- E2E: từ trang module mở lộ trình, mở bước sa hình, sang thẻ bài
- Mockup: kịch bản *journey*, *journey-a1*, *journey-new-rule*, *journey-a1-new-rule*

## Chia việc

Một người làm: `src/web/business/journey.js`, `catalog.js`, `src/web/presentation/` và test; dữ liệu ở nhánh `feat/learn-from-zero` của `lms-data`.

**Đường nối:** `journeySteps(module, rule, simRule, today)` trả các bước với mục đã lọc theo ngày.

## Ngoài phạm vi

- Danh sách, so sánh hay giới thiệu trường.
- Đánh dấu bước đã làm xong.
- Cách chấm bài 10 với xe số tự động (xem `docs/vision/vision.md`).

## Câu hỏi mở

Không có.
