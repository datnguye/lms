# LMS

**Học để thi, thi như thật.** LMS là một SPA tĩnh để học và thi thử, chạy trên bất kỳ static host nào: mỗi môn là một module với bộ câu hỏi, đề thi thử rút đúng cấu trúc đề thật, phần ôn tập, và khi môn học cần tay chân thì một mô phỏng.

Module đầu tiên: **Thi sát hạch bằng lái xe hạng B**, dùng chung cho xe số sàn và số tự động, với bộ 600 câu chính thức (Cục CSGT, từ 01/06/2025), đề 30 câu trong 20 phút, trượt nếu sai câu điểm liệt hoặc đúng dưới 27 câu. Sa hình (xem sân, bảng lỗi và một lần thi tự động có hướng dẫn từng bài, không lái trên trang) đang ở đề xuất, chờ tới lượt lăn bánh.

> **Trạng thái:** hợp đồng, bộ câu hỏi và mockup bấm được đã có; `src/` được xây theo từng đề xuất. Chạy `npm run mockup-data` rồi mở `docs/mockup/lms.html` trong trình duyệt là thi thử được ngay, không cần chờ ai xây xong server.

## Tài liệu

- [Đặc tả](docs/agentic/spec.md), [ontology](docs/agentic/ontology.md), [quyết định](docs/agentic/decisions/README.md), [đề xuất](docs/agentic/proposals/)
- [Mockup](docs/mockup/lms.html), [tầm nhìn](docs/vision/vision.md)
- [Đóng góp](CONTRIBUTING.md)

## Nguồn dữ liệu

Dữ liệu nằm ở repo riêng [lms-data](https://github.com/datnguye/lms-data); trang nạp nó qua link raw đặt trong `src/web/config.json`. Câu hỏi, đáp án và hình trích trực tiếp từ bộ 600 câu chính thức của Cục Cảnh sát giao thông (xem [quyết định 0005](docs/agentic/decisions/0005-official-question-bank.md)). Montserrat đóng gói theo [SIL Open Font License](docs/mockup/fonts/OFL.txt).

## Giấy phép

Code: [Attribution Assurance License](LICENSE) (OSI), © 2026 Dat Nguyen ([datnguye](https://github.com/datnguye)). Dùng, sửa, bán thoải mái, nhưng sản phẩm dựa trên code này phải **hiện công khai** tên *Dat Nguyen*, *maintainer of Ôn thi bằng lái* và link <https://github.com/datnguye> ở chỗ người dùng thấy (ví dụ chân trang), như chính trang này đang làm. `LICENSE` được ký GPG (khoá `68A6A8F5962F1558`); kiểm bằng `curl -s https://github.com/datnguye.gpg | gpg --import && gpg --verify LICENSE`. Dữ liệu và hình ở [lms-data](https://github.com/datnguye/lms-data) theo CC BY-ND 4.0: được sao chép kèm ghi nguồn, không được gỡ watermark. Bản không watermark: ủng hộ $39 qua [BuyMeACoffee](https://www.buymeacoffee.com/datnguye).

