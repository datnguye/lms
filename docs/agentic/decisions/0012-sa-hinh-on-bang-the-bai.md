# 0012. Ôn sa hình bằng thẻ bài, diễn tập và hình 2D, không 3D

- Trạng thái: Chấp nhận, thu hẹp bởi [0019](0019-san-xe-mo-to.md)
- Ngày: 2026-12-03

## Bối cảnh

Bản 3D đã làm thử (chưa phát hành), nhưng chủ trang (người đang ôn thi hạng B số sàn) thấy nó tốn kém và không thuyết phục. Xe và sân dựng trên web không giống sân thật, nên xem xe ảo tự chạy không làm bớt bỡ ngỡ. Học viên cần ba thứ: biết trước từng việc sẽ xảy ra, biết tay chân phải làm gì ở từng bài, và quen với việc nghe khẩu lệnh rồi phản ứng. Bản 3D còn nặng thêm khoảng 420 KB, phải vẽ được bằng WebGL 2, cần đường lui khi WebGL lỗi, và cần thêm code cho buồng lái, gương, góc nhìn.

## Quyết định

- Bỏ trang **Thi sa hình tự động** và mọi thứ 3D: three.js vendor, `drive-3d.js`, `drive-page.js`, `drive.js`. Không vendor thư viện vẽ nào nữa.
- Sa hình gồm ba phần, đều dựng từ dữ liệu:
  - **Thẻ bài**: một trang cho mỗi bài. Có hình 2D (SVG) thu gần vào bài, xe đặt theo từng **bước** trên đường đi mẫu tính sẵn từ `course.json`, cùng các bước số sàn hoặc số tự động, mốc căn tham khảo, lỗi hay mắc và bảng lỗi.
  - **Diễn tập**: trang phát khẩu lệnh hoặc tiếng máy rồi hỏi *Bạn làm gì tiếp?*. Chọn sai bị trừ đúng lỗi của bộ luật sa hình đang luyện; gặp lỗi đình chỉ thì báo trượt, nhưng vẫn cho làm tiếp để học.
  - **Ngày thi**: những việc cần biết cho cả buổi thi.
- Đường đi mẫu (các đoạn và quỹ đạo tìm trước) giữ ở `business/` dưới dạng hàm thuần. Xe chạy giữa hai bước bằng `requestAnimationFrame` trên SVG; khi người học chọn giảm chuyển động thì xe nhảy thẳng tới bước mới.

## Hệ quả

- Trang nhẹ, chạy được trên mọi máy, không cần WebGL; mã sa hình chỉ còn hàm thuần và DOM.
- Mất góc nhìn từ ghế lái. Cảm giác tay chân vẫn phải tập trên xe gắn cảm biến thật (xe chip); trang nói rõ điều này.
- Nội dung (bước, mốc, câu diễn tập) là dữ liệu trong `lms-data`, sửa không cần phát hành lại trang. Mỗi câu dựa vào quy định phải qua `fact-prober`; câu theo cách trường dạy ghi là *tham khảo*.
