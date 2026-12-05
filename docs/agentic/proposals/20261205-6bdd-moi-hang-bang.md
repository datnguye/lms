# 20261205-6bdd. Lý thuyết cho mọi hạng bằng

- Trạng thái: Đã giao
- Tác giả: Claude, theo yêu cầu của chủ dự án (05/12/2026)
- Mục đặc tả bị đụng: bảng module, "Kiến trúc", "Module", "Danh mục" (hạng có module bị từ chối là *Sắp có*)

## Vấn đề

Danh mục có 15 hạng nhưng chỉ B và A1 học được; 13 hạng còn lại ghi *Sắp có*. Người học hạng C, D hay xe kéo rơ moóc không có chỗ luyện, dù đề của họ rút từ cùng bộ 600 câu.

## Sự thật đã kiểm chứng

Agent `fact-prober`, 05/12/2026, trên bản gốc (Cục CSGT, chinhphu.vn, bocongan.gov.vn; mã băm khớp quyết định 0005):

- Công văn 2262/CSGT-P5 mục I.2: A dùng 250 câu Phụ lục 1 (như A1, 20 câu điểm liệt); B1 dùng 300 câu Phụ lục 2, 30 câu điểm liệt (16 câu điểm liệt khác của bộ 600 trong nhóm 300 là câu thường với B1); C1 đến DE dùng đủ 600 câu, 60 câu điểm liệt.
- Đề hiện nay (Thông tư 12/2025 Phụ lục II–VI, giữ tới 28/02/2027 theo Thông tư 108/2026 Điều 41 khoản 6; cấu trúc rút theo Công văn 2262 mục II): A 25 câu/19 phút/đạt 23; B1 25/19/23, một câu rút chung từ chương 3 và 4; C1 35/22/32; C 40/24/36; D1, D2, D, BE, C1E, CE, D1E, D2E, DE 45/26/41. Mỗi đề một câu điểm liệt.
- Từ 01/03/2027 (Thông tư 108/2026 Phụ lục I–V): A 40/27/36; B1 50/33/45; C1 60/40/54; C 70/47/63; D1, D2, D 80/53/72; xe kéo rơ moóc 90/60/81; bỏ điểm liệt; chưa công bố cấu trúc đề.
- 26 phút của C1E, CE: bản quét trên chinhphu.vn thiếu trang đầu Phụ lục VI; bản Công báo Số 473+474 ngày 15/3/2025 (congbao.chinhphu.vn), trang 15–16, ghi *Thời gian làm bài: 26 phút*, 45 câu, đạt 41.

## Đề xuất

Mỗi hạng là một module. Hạng dùng chung bộ câu với module khác ghi `bank` (id module có `questions.json` và `images/`), không chép câu hay hình. `pool` giữ một phần bộ câu (B1); `critical` là danh sách câu điểm liệt riêng của hạng, thay dấu điểm liệt của bộ câu gốc. Một lượt rút có thể lấy từ nhiều chương (`chapter: [3, 4]`). Luật mới của các hạng là **tạm tính** như B và A1 (quyết định 0014); A dùng đúng `draw` tạm tính của A1 vì cùng đề.

## Thay đổi đặc tả

- Bảng module: thêm 13 dòng (bộ câu, đề hiện nay, đề từ 01/03/2027) và đoạn *Từ 01/03/2027 mọi hạng bỏ điểm liệt … lượt cuối bù phần lệch; A dùng đúng `draw` tạm tính của A1.*
- Kiến trúc: *Trang tải `questions.json` của module `bank` khi module ghi `bank`*; cây `lms-data`: *questions.json và images/ (trừ module có `bank`)*.
- Module: *Ba trường không bắt buộc cho hạng dùng chung câu với module khác: `bank` …, `pool` …, `critical` … Câu của module giữ số của bộ câu gốc.*; `draw`: *`chapter` là một chương hoặc danh sách chương rút chung*.
- Kiểm tra: *`bank` là slug (chữ thường, số), và (chỉ `npm test` bắt) là module không có `bank` …; `pool` và `critical` là danh sách số không rỗng …*
- Danh mục: *chưa có, hoặc module bị từ chối, thì **Sắp có***.
- Quyết định mới [0016](../decisions/0016-bo-cau-goc.md), thu hẹp 0003.

## Test

- Unit: `test/web/business/catalog.test.mjs` (bộ câu gốc, `pool`, `critical`, lượt rút hai chương, các lỗi bị từ chối, mọi module thật đọc bộ câu gốc), `test/web/business/exam.test.mjs` (rút từ hai chương), `test/web/data/repository.test.mjs` (đọc `questions.json` của `bank`, mỗi lần nạp một lần), `test/web/business/progress.test.mjs` (module có `pool`: thi, trả lời, luyện và câu hay sai tìm câu theo số, không theo vị trí).
- E2E: *every class opens: its own exam from the bank it shares, with that bank's pictures* (C1 rút 35 câu; DE hiện hình từ `b/images/`); *b1 keeps the bank numbers…* (hướng dẫn và bảng chương ghi lượt chung chương 3, 4; trả lời được trong bài thi; chặng hiện đúng câu); hành trình danh mục chỉ giữ `b`, `a1` trong `index.json` để vẫn thử hạng *Sắp có*.
- Mockup: dữ liệu mockup không chép bộ câu; trang mockup lấy câu từ module gốc; kịch bản *Danh mục: chỉ B và A1 có dữ liệu* giữ thẻ *Sắp có*.

## Chia việc

Một người.

**Đường nối:** `ownQuestions(module, bank)` và `stepPool(rule, step, questions)`.

## Ngoài phạm vi

- Sa hình, ngày thi và lộ trình cho các hạng mới.
- Nội dung vận tải đường bộ mà Thông tư 108 thêm cho C1 trở lên: chưa có câu hỏi chính thức.

## Câu hỏi mở

Không có.
