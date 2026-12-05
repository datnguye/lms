# LMS

**Học để thi, thi như thật.** LMS là một SPA tĩnh để học và thi thử, chạy trên bất kỳ static host nào: mỗi môn là một module với bộ câu hỏi, đề thi thử rút đúng cấu trúc đề thật, phần ôn tập, và khi môn học cần tay chân thì một mô phỏng.

Đủ **15 hạng bằng** của luật, từ xe máy A1 tới xe kéo rơ moóc DE, mỗi hạng một module với bộ câu chính thức (Cục CSGT, từ 01/06/2025) và đề thi thử đúng cấu trúc của hạng đó, cả luật hiện nay lẫn luật từ 01/03/2027 (tạm tính tới khi cơ quan công bố cấu trúc đề). Các hạng ô tô đọc chung bộ 600 câu của hạng B, nên không ai phải chép 600 câu tới 13 lần. Hạng B, A1 và A có thêm sa hình (*Beta*): thẻ bài và diễn tập (hạng B thêm trang ngày thi); trang không bắt bạn lái xe bằng chuột, chuyện đó để dành cho sân tập.

Thấy câu nào có vấn đề thì bấm **Báo lỗi câu hỏi** ở trang xem lại bài, hoặc **Góp ý** ở chân trang: cả hai mở một Google Form, hạng và số câu điền sẵn, đáp án của bạn thì không. Thi đạt mà thấy trang có ích thì có thêm lời mời một ly cà phê qua mã VietQR, không mời cũng chẳng sao, con dê vẫn chúc mừng bạn như thường.

> **Trạng thái:** đã phát hành tại <https://thibanglai.datnguye.me>. Chạy `npm run mockup-data` rồi mở `docs/mockup/lms.html` trong trình duyệt là xem được giao diện đã duyệt.

## Tài liệu

- [Đặc tả](docs/agentic/spec.md), [ontology](docs/agentic/ontology.md), [quyết định](docs/agentic/decisions/README.md), [đề xuất](docs/agentic/proposals/)
- [Mockup](docs/mockup/lms.html), [tầm nhìn](docs/vision/vision.md)
- [Đóng góp](CONTRIBUTING.md)

## Nguồn dữ liệu

Dữ liệu nằm ở repo riêng [lms-data](https://github.com/datnguye/lms-data); trang nạp nó qua link raw đặt trong `src/web/config.json`. Câu hỏi, đáp án và hình trích trực tiếp từ bộ 600 câu chính thức của Cục Cảnh sát giao thông (xem [quyết định 0005](docs/agentic/decisions/0005-official-question-bank.md)). Montserrat đóng gói theo [SIL Open Font License](docs/mockup/fonts/OFL.txt).

## Giấy phép

Code: [Attribution Assurance License](LICENSE) (OSI), © 2026 Dat Nguyen ([datnguye](https://github.com/datnguye)). Dùng, sửa, bán thoải mái, nhưng sản phẩm dựa trên code này phải **hiện công khai** tên *Dat Nguyen*, *maintainer of Ôn thi bằng lái* và link <https://github.com/datnguye> ở chỗ người dùng thấy (ví dụ chân trang), như chính trang này đang làm. `LICENSE` được ký GPG (khoá `68A6A8F5962F1558`); kiểm bằng `curl -s https://github.com/datnguye.gpg | gpg --import && gpg --verify LICENSE`. Dữ liệu và hình ở [lms-data](https://github.com/datnguye/lms-data) theo CC BY-ND 4.0: được sao chép kèm ghi nguồn, không được gỡ watermark. Bản không watermark: ủng hộ $39 qua [BuyMeACoffee](https://www.buymeacoffee.com/datnguye).

