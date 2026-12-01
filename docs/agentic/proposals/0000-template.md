# YYYYMMDD-xxxx. Tiêu đề đề xuất

- Trạng thái: Nháp | Chấp nhận | Đã giao | Rút lại
- Tác giả:
- Mục đặc tả bị đụng: (ví dụ "Đề thi", "Kết quả")

## Vấn đề

Ai đang vướng, vướng gì? Một đoạn, bằng lời người dùng.

## Sự thật đã kiểm chứng

Dữ liệu thật cho thấy gì, và kiểm bằng cách nào (agent `fact-prober`, một tệp, một lệnh). Không giả định về luật thi, bộ câu hỏi hay thư viện.

## Đề xuất

Hành vi, bằng thuật ngữ ontology (`docs/agentic/ontology.md`). Thuật ngữ mới được thêm vào ontology trong đề xuất này.

## Thay đổi đặc tả

Câu chữ chính xác thêm vào hay đổi trong `docs/agentic/spec.md`. Đây là hợp đồng để duyệt phần cài đặt.

## Test

- Unit: module và trường hợp, `test/` phản chiếu `src/`
- E2E / Playwright: kiểm tra người dùng thấy được
- Mockup thể hiện thế nào (`docs/mockup/lms.html`)

## Chia việc

Khi nhiều người cùng xây: mỗi tệp thuộc một phần; tệp `src/` và test của nó cùng phần; đặc tả, ontology và quyết định không thuộc phần nào.

| Phần | Người làm | Đường dẫn | Sau |
|---|---|---|---|
| | | | — |

**Đường nối:** giao diện giữa các phần (tên export và hình dạng, kiểu thông điệp), chốt ở đây để mỗi phần xây theo.

## Ngoài phạm vi

## Câu hỏi mở
