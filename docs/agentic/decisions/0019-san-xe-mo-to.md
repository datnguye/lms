# 0019. Sân xe mô tô: sơ đồ tĩnh có mốc từng bước, không khẩu lệnh (thu hẹp 0012)

- Trạng thái: Chấp nhận, thay một phần bởi [0020](0020-xe-may-chay.md) (đường đi mẫu và xe chạy)
- Ngày: 2026-12-05

## Bối cảnh

Sa hình ô tô ([0012](0012-sa-hinh-on-bang-the-bai.md)) đặt xe chạy trên một đường đi mẫu và phát khẩu lệnh thu sẵn, chép từ phụ đề video thi thật. Hạng A1, A thi trên sân xe mô tô: bốn hình đơn giản (hình số 8, vạch đường thẳng, đường có vạch cản, đường gồ ghề, QCVN 15:2026 2.1.13). QCVN 15:2026 2.3.2.1.6 bắt thiết bị thông báo bằng loa (lệnh xuất phát, kết thúc, từng lỗi, kết quả) nhưng không cho lời; thông tư cũng không. Không có nguồn chép được câu máy đọc khi thi xe mô tô.

## Quyết định

- Sân xe mô tô (`course.kind: "motorbike"`) là **sơ đồ tĩnh** vẽ từ các nét sơn theo kích thước QCVN của hạng, có chữ (vạch xuất phát, lối vào, lối ra, tên từng hình). Không có đường đi mẫu, không có xe chạy: với bốn hình đơn giản, một **vòng mốc** ở chỗ của từng bước là đủ để biết bước đó ở đâu.
- Không có khẩu lệnh (`voice: null`), không chọn hộp số.
- Bước và câu diễn tập nào chỉ đúng với một bộ luật (thông tư cũ, hay từ 01/03/2027) mang `rule`; thẻ bài chỉ hiện bước, diễn tập chỉ hỏi câu của bộ luật đang luyện.

## Hệ quả

Thêm hạng xe mô tô chỉ là dữ liệu: nét, chữ, thẻ bài, câu diễn tập. Người học không nghe được máy đọc; khi có nguồn lời máy đọc thì thêm `voice` và xem lại quyết định này.

## Xem lại khi

Có nguồn chép được lời máy đọc khi thi xe mô tô, hay bài sát hạch số 2 (từ 01/01/2028) cần đường đi có tình huống.
