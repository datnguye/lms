# 0005. Dùng nguyên văn bộ 600 câu chính thức

- Trạng thái: Chấp nhận
- Ngày: 2026-12-01

## Bối cảnh

Người học thi đúng bộ câu do Cục Cảnh sát giao thông ban hành; một chữ sai hay một đáp án lệch là luyện sai. Bộ hiện hành là 600 câu theo Công văn 2262/CSGT-P5 (07/05/2025), áp dụng từ 01/06/2025 (mục III.1; Thông tư 12/2025 có hiệu lực từ 01/03/2025), 6 chương, 60 câu điểm liệt. Cấu trúc đề hạng B: 30 câu, 20 phút, đạt từ 27, sai câu điểm liệt là trượt; 1 câu điểm liệt + chương 1: 8, chương 2: 1, chương 3: 1, chương 4: 1, chương 5: 9, chương 6: 9.

Kiểm chứng ngày 2026-12-01:

- Nguồn: *600 câu hỏi dùng cho sát hạch lái xe cơ giới đường bộ*, Cục CSGT (2025), PDF có lớp chữ, đáp án đúng được gạch chân, đăng tại <https://csgt.bocongan.gov.vn/van-ban/bo-600-cau-hoi-dung-cho-sat-hach-lai-xe-co-gioi-duong-bo> (sha256 `6a6dab85…`). Danh sách 60 câu điểm liệt (Phụ lục 3) và nhóm 250 câu hạng A1, A (Phụ lục 1) theo Công văn 2262/CSGT-P5 trên cùng trang (sha256 `dcb0b424…`).
- Câu, đáp án (đọc từ nét gạch chân), chương (theo dải số chính thức) và hình (cắt từ trang PDF, xuất ở 2x) được trích trực tiếp từ PDF, không qua bên thứ ba.
- Đối chiếu với bản trích xuất trước đó: khớp 600 đáp án, 60 câu điểm liệt, 318 câu có hình; bản trước sai chữ ở câu 306 (thiếu "hai bánh"), 179, 204.
- Cấu trúc đề: [baoquocte.vn](https://baoquocte.vn/chi-tiet-cau-truc-de-thi-ly-thuyet-lai-xe-o-to-cac-hang-tu-ngay-162025-314282.html), [Công văn 2262](https://cdn.thuvienphapluat.vn/phap-luat/2022-2/LVPD/nam-2025/cong-van-2262.pdf).

## Quyết định

- Bộ câu trong `lms-data` giữ nguyên văn nội dung và đáp án, kể cả lỗi gõ dấu cách có sẵn trong bản chính thức. Không diễn đạt lại; sửa một câu phải dẫn nguồn chính thức trong commit hoặc PR.
- Báo sai từ người học được kiểm với PDF chính thức trước khi sửa.
- Văn bản hành chính của nhà nước không thuộc đối tượng bảo hộ quyền tác giả (Luật Sở hữu trí tuệ, Điều 15). `lms-data` phát hành phần trích xuất, cấu trúc và hình đã xử lý theo CC BY-ND 4.0: sao chép phải ghi nguồn; hình mang watermark `© datnguye` trong một dải dưới đáy (không che nội dung), gỡ watermark là chỉnh sửa nên không được phép; bản không watermark qua maintainer ($39, BuyMeACoffee). Code `lms` theo Attribution Assurance License: bản dựa trên code phải hiện công khai tên, chức danh và URL của tác giả.

## Hệ quả

Người học luyện đúng bộ thi thật. Khi cấu trúc đề đổi (Thông tư 108/2026/TT-BCA, từ 01/03/2027), đổi luật trong `module.json`, không đổi code ([0006](0006-dated-rule-sets.md)). Thông tư 108 giao Cục CSGT xây bộ câu hỏi mới (Điều 36 khoản 1 điểm b) nhưng chưa công bố; bộ 600 câu chưa có văn bản nào chấm dứt.

## Xem lại khi

Cục CSGT ban hành bộ câu mới, hoặc có bộ dữ liệu chính thức máy đọc được. Bộ luật Hình sự mới có hiệu lực từ 01/03/2027: giải thích của câu 22 (`explain.source`) đang dẫn Bộ luật Hình sự 2015, phải đổi số điều khi đó.
