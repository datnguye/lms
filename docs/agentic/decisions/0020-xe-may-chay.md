# 0020. Xe máy chạy trên sân xe mô tô theo đường đi mẫu (thay một phần 0019)

- Trạng thái: Chấp nhận
- Ngày: 2026-12-05

## Bối cảnh

[0019](0019-san-xe-mo-to.md) vẽ sân xe mô tô (hạng A1, A) là sơ đồ tĩnh: mỗi bước chỉ có một vòng mốc, *không có đường đi mẫu, không có xe chạy*. Lý do lúc đó: bốn hình đơn giản, vòng mốc là đủ biết bước ở đâu. Chủ dự án thấy không đủ (05/12/2026): người học hạng A1 muốn thấy xe đi qua hình số 8 và lượn qua vạch cản như xe ô tô chạy trên sân hạng B, vì chỗ khó của hai hình này là *đường đi*, không phải một điểm.

Sân ô tô đã có đủ máy móc: đường đi mẫu (`buildPath`, `pathIndex`, `poseAt`, [0012](0012-sa-hinh-on-bang-the-bai.md)), vị trí `at` của bước, xe chạy giữa hai bước bằng `requestAnimationFrame`, nhảy thẳng khi giảm chuyển động, **Tự chạy**. Đường của xe mô tô chỉ là vài cung tròn và đường cong, viết gọn được bằng path SVG mà `samplePath` đã đọc được (A, C, S, Q).

## Quyết định

- Thay câu *Không có đường đi mẫu, không có xe chạy* của 0019: sân xe mô tô có **đường đi mẫu** `path: { segments }`, mỗi bài một đoạn, mỗi đoạn là các mảnh `{ d }` (path SVG tuyệt đối, lấy mẫu 0,2 m). Mỗi bước và mỗi câu diễn tập có `at` như sân ô tô. Vòng mốc ở `mark` vẫn giữ.
- Dùng lại nguyên máy móc của sân ô tô: `buildPath` thêm mảnh `d` và không cần `route` khi sân không có tim đường; trang vẽ xe, cho xe chạy, nhảy khi giảm chuyển động và **Tự chạy** đúng như sân ô tô. Chỉ khác hình xe: **xe máy thi** nhìn từ trên (thân, hai bánh, ghi đông, mũ người lái), cùng nét và màu với xe ô tô.
- Đường đi mẫu của xe mô tô là **sơ đồ** theo kích thước QCVN 15:2026 trong `course.json`, không phải quỹ đạo đo trên sân thật; trang không chấm, nên không cần động học xe hai bánh. `npm test` giữ cho đường không cắt vạch giới hạn hay vạch cản.
- Phần còn lại của 0019 giữ nguyên: không khẩu lệnh (`voice: null`), không chọn hộp số, bước và câu theo bộ luật (`rule`).

## Hệ quả

- Thêm xe chạy cho hạng mô tô chủ yếu là dữ liệu trong `lms-data` (bốn đoạn path SVG mỗi hạng, `at` cho mỗi bước và câu); code chỉ đổi vài dòng và bớt các nhánh `isMotorbike` ở hình.
- Người học thấy chiều đi của hình số 8 và đường lượn qua vạch cản; nếu đường mẫu sai so với cách thi thật thì sai lan ra cả hình, nên chiều đi và lối vào phải kiểm bằng `fact-prober` trước khi viết dữ liệu.
- Diễn tập của sân xe mô tô cũng đặt xe ở `at` của câu, như sân ô tô.

## Xem lại khi

Có bản vẽ sân hay video chính thức cho thấy chiều đi khác với đường mẫu, hay bài sát hạch số 2 (từ 01/01/2028) cần đường đi có tình huống.
