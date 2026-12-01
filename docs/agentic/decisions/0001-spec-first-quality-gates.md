# 0001. Hợp đồng đi trước, mọi thay đổi qua cổng

- Trạng thái: Chấp nhận
- Ngày: 2026-12-01

## Bối cảnh

LMS chủ yếu do agent xây. Agent không có hợp đồng viết ra thì xây theo phỏng đoán; người duyệt không có hợp đồng thì duyệt theo sở thích. Với một công cụ luyện thi, phỏng đoán còn tệ hơn vô dụng: người học luyện với điểm đạt sai thì trượt bài thi thật.

## Quyết định

- Thay đổi trong `src/` đi kèm thay đổi hợp đồng (`docs/agentic/spec.md`, `ontology.md`, `decisions/` hoặc `proposals/`) và thay đổi test. `spec-guard` ép điều này ở Stop hook và CI.
- Phủ 100% dòng, nhánh và hàm trên `src/` và `.claude/hooks/`, bằng `node --test --experimental-test-coverage`.
- `node --check` sạch trên mọi script; theo luật import và phụ thuộc của `docs/agentic/practices/code.md`.
- Tiêu đề commit là một dòng conventional, chữ thường, tối đa 72 ký tự; chỉ thêm được dòng `Co-Authored-By:`. `commit-guard` ép điều này.
- Tài liệu hợp đồng viết bằng tiếng Việt; code, định danh và commit bằng tiếng Anh.

## Hệ quả

Mọi thay đổi đối chiếu được với một câu. Refactor thuần nói rõ trong PR và bỏ qua thay đổi hợp đồng.

## Xem lại khi

Các cổng chặn thay đổi tốt nhiều hơn thay đổi xấu.
