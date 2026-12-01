# 0006. Luật thi là các bộ có ngày hiệu lực

- Trạng thái: Chấp nhận
- Ngày: 2026-12-01

## Bối cảnh

Luật thi lý thuyết đổi theo thông tư, và thường được công bố trước ngày áp dụng: Thông tư 108/2026/TT-BCA (ban hành 29/06/2026, hiệu lực 01/07/2026) thay Thông tư 12/2025/TT-BCA, nhưng giữ đề lý thuyết cũ tới 28/02/2027 (Điều 41 khoản 6). Từ 01/03/2027 (Điều 41 khoản 2) đề hạng B là 50 câu, 33 phút, đạt từ 45, không còn câu điểm liệt (Phụ lục III); cấu trúc đề theo chương và bộ câu hỏi mới chưa được công bố (kiểm chứng ngày 2026-12-01). Trong khoảng giữa, người học thi trước ngày đổi cần luật cũ, người thi sau cần luyện luật mới; lịch sử thi cũ phải vẫn đọc đúng.

## Quyết định

- `module.json` giữ `rules`: danh sách bộ luật, mỗi bộ có `id`, `effective` (ngày hiệu lực), `source` (văn bản ban hành) và các con số của nó. Không sửa bộ đã ban hành; luật mới là bộ mới.
- Bộ đang áp dụng được tính từ ngày hôm nay (đồng hồ trình duyệt, tiêm vào `now` trong test); không có cờ "đang dùng" nào để quên lật.
- Người học được chọn luyện theo bộ sắp áp dụng; mỗi đề và mỗi dòng lịch sử ghi `id` bộ luật của nó.
- Một bộ luật chỉ vào `rules` khi `fact-prober` đã kiểm chứng từ văn bản gốc. Con số đã có văn bản thì thêm ngay để báo trước; cấu trúc đề chưa công bố thì `draw: null`, không tự đoán. Luật trượt điểm liệt là `criticalFails` của từng bộ, vì luật mới bỏ nó.

## Hệ quả

Ngày luật đổi không cần ai deploy: trang tự chuyển. Thêm luật mới là một PR dữ liệu nhỏ, có test bảo đảm cấu trúc đề rút được từ bộ câu hiện có.

## Xem lại khi

Luật mới kèm bộ câu hỏi mới: khi đó bộ luật cần trỏ tới bộ câu của nó, và đó là một đề xuất riêng.
