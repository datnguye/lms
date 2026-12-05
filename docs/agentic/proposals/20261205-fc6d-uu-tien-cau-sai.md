# 20261205-fc6d. Đề mới ưu tiên câu hay sai và câu ít làm

- Trạng thái: Chấp nhận
- Tác giả: Dat Nguyen
- Mục đặc tả bị đụng: "Lý thuyết", "Thi"

## Vấn đề

Đề mới rút ngẫu nhiên hoàn toàn, nên người học gặp lại câu đã thuộc trong khi câu hay sai và câu chưa từng làm cứ trốn biệt.

## Sự thật đã kiểm chứng

Đọc `../lms-data/*/module.json` và `questions.json` ngày 05/12/2026, bộ `tt12-2025`:

| Module | Lượt rút (số câu rút / số câu có thể rút) |
|---|---|
| `b` | điểm liệt 1/60; chương 1: 8/133; 2: 1/23; 3: 1/47; 4: 1/37; 5: 9/185; 6: 9/115 |
| `a1` | điểm liệt 1/20; chương 1: 8/80; 2: 1/10; 3: 1/15; 4: 8/90; 5: 6/35 |

`weakReport()` đã tính **Câu hay sai** và lần làm từng câu từ lịch sử thi và các lần luyện lại; không cần lưu thêm gì.

## Đề xuất

Trong mỗi lượt rút của cấu trúc đề, **Thi đề mới** chọn **Câu hay sai** trước, rồi câu ít lần làm nhất (chưa làm là 0 lần). Câu ngang nhau thì ngẫu nhiên. Số câu mỗi chương, số câu điểm liệt, trộn thứ tự và chấm điểm giữ nguyên.

## Thay đổi đặc tả

Đoạn đầu mục "Thi" và câu về cách rút đề ở mục "Lý thuyết"; định nghĩa **Thi đề mới** trong ontology.

## Test

- Unit, `test/web/business/exam.test.mjs`: câu hay sai được rút trước; hết câu hay sai thì tới câu ít lần làm nhất; nhiều câu hay sai hơn số câu cần rút thì lấy câu ít lần làm hơn; ngang nhau thì đổi theo `random`; lượt điểm liệt cũng ưu tiên như vậy; các test về cấu trúc đề vẫn đạt
- Unit, `test/web/business/weak.test.mjs`: lần làm của mọi câu, kể cả câu chưa từng sai
- Unit, `test/web/business/progress.test.mjs`: `start` dùng lịch sử thi và các lần luyện lại
- E2E: trang lý thuyết hiện câu mô tả mới
- Mockup: câu mô tả ở **Thi thử lý thuyết**, kịch bản *module*

## Chia việc

Một người làm: `src/web/business/exam.js`, `weak.js`, `progress.js`, `src/web/presentation/views.js` và test của chúng.

**Đường nối:** `weakReport()` trả thêm `seen` (`Map` từ id câu tới lần làm); `drawExam(rule, questions, report, random)` nhận báo cáo đó.

## Ngoài phạm vi

- Công tắc bật tắt ưu tiên.
- Giới hạn số câu hay sai trong một đề.
- Thứ tự câu ở **Ôn tập** và **Câu hay sai**.

## Câu hỏi mở

Không có.
