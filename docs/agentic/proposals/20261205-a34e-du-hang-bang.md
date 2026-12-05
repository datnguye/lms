# 20261205-a34e. Danh mục đủ mọi hạng bằng

- Trạng thái: Chấp nhận
- Tác giả: Dat Nguyen
- Mục đặc tả bị đụng: "Danh mục"

## Vấn đề

Danh mục chỉ có hạng B và A1. Người học hạng khác không biết trang có định làm hạng của họ không, và khi đủ 15 hạng thì một danh sách dài sẽ khó tìm.

## Sự thật đã kiểm chứng

| Sự thật | Kết quả (05/12/2026) |
|---|---|
| Trang trắc nghiệm của Cục CSGT, <https://canhsatgiaothong.bocongan.gov.vn/trac-nghiem-gplx> | 15 hạng, chỉ là danh sách link, không tìm kiếm, không ghim |
| Phạm vi lái và tuổi của từng hạng, Luật 36/2024/QH15 Điều 57, 59 | Đọc bản hợp nhất chính thức 55/VBHN-VPQH: đủ 15 hạng khớp. B1 nay là mô tô ba bánh |
| Hạng cũ đổi sang hạng nào, Điều 89 | A2 → A, A3 → B1, B1 và B2 → B, D → D2, E → D, FB2 → BE, FC → CE, FD → D2E, FE → DE |

## Đề xuất

Danh mục hiện đủ 15 hạng, chia theo loại xe, có **tìm kiếm** và **ghim**. Hạng chưa có module ghi **Sắp có**.

## Thay đổi đặc tả

Mục "Danh mục".

## Test

- Unit: hạng nào học được, lọc không dấu, ghim và bỏ ghim, `classes.json` hỏng hoặc thiếu thì vẫn hiện các module đang có
- E2E: tìm "xe tải", ghim hạng C, tải lại vẫn còn ghim, mở hạng B
- Mockup: kịch bản *catalog*, *catalog-pins*, *catalog-search*, *catalog-none*

## Chia việc

Một người làm: `src/web/business/classes.js`, `src/web/data/repository.js`, `src/web/presentation/` và test; `classes.json` ở nhánh `feat/learn-from-zero` của `lms-data`.

**Đường nối:** `classList(classes, modules, pins)` trả các nhóm thẻ.

## Ngoài phạm vi

- Dữ liệu câu hỏi của 13 hạng còn lại.

## Câu hỏi mở

Không có.
