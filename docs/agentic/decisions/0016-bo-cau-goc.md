# 0016. Hạng dùng chung bộ câu gốc (thu hẹp 0003)

- Trạng thái: Chấp nhận
- Ngày: 2026-12-05

## Bối cảnh

Công văn 2262/CSGT-P5 cho 11 hạng ô tô dùng đủ bộ 600 câu, hạng A dùng 250 câu của A1, hạng B1 dùng 300 câu chọn từ bộ 600 với 30 câu điểm liệt riêng. Chép `questions.json` và `images/` (khoảng 6 MB) cho mỗi hạng làm repo dữ liệu phình gấp nhiều lần và để các bản chép lệch nhau khi sửa một câu.

Luật thi của các hạng lấy từ Thông tư 12/2025 Phụ lục II–VI và Thông tư 108/2026 Phụ lục I–V. Riêng 26 phút của C1E, CE: bản quét trên chinhphu.vn thiếu trang đầu Phụ lục VI; bản Công báo Số 473+474 ngày 15/3/2025 (congbao.chinhphu.vn), trang 15–16, ghi *Thời gian làm bài: 26 phút*, 45 câu, đạt 41.

## Quyết định

- Module có thể ghi `bank`: id một module có `questions.json` và `images/` riêng (không có `bank`). Trang đọc câu và hình từ đó, không chép.
- `pool` giữ một phần bộ câu gốc; `critical` là danh sách câu điểm liệt của hạng, thay dấu `critical` của bộ câu gốc. Câu giữ số của bộ câu gốc.
- Câu chữ, đáp án, giải thích và hình chỉ có một chỗ ở bộ câu gốc ([0005](0005-official-question-bank.md)); luật thi vẫn là dữ liệu riêng của từng module ([0006](0006-dated-rule-sets.md)).
- `draw` tạm tính của các hạng ([0014](0014-luat-moi-tam-tinh.md)) làm tròn từng lượt theo tỉ lệ (số .5 về số chẵn: hạng C có chương 5 là 24,5 thành 24), lượt cuối bù phần lệch để tổng đúng số câu.

## Hệ quả

Thư mục module có `bank` chỉ có `module.json`. Sửa một câu ở bộ câu gốc là sửa cho mọi hạng đọc nó. Tiến độ vẫn theo từng module, nên học hạng C không tính vào hạng B.

## Xem lại khi

Cơ quan ban hành bộ câu riêng cho một hạng (Thông tư 108 thêm nội dung vận tải cho C1 trở lên): hạng đó có `questions.json` của mình.
