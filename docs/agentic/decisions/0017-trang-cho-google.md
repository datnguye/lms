# 0017. Trang tĩnh cho Google lúc build (thu hẹp 0002, 0007, 0009)

- Trạng thái: Chấp nhận
- Ngày: 2026-12-05

## Bối cảnh

SPA định tuyến bằng `#` nên Google chỉ thấy trang chủ. Người học tìm câu hỏi và hạng bằng trên Google; nội dung có sẵn trong `lms-data` nhưng không có URL nào cho nó.

## Quyết định

- `npm run site` đọc `lms-data` (`LMS_DATA`) và viết thêm HTML tĩnh cho từng câu của bộ 600, từng chương, từng hạng, cùng `sitemap.xml` và `robots.txt`. Hàm dựng là hàm thuần trong `src/site/`, test như `business/`.
- Trang cho Google không có JavaScript; học và thi vẫn là SPA. Mỗi trang dẫn vào đúng chỗ của SPA.
- Giao diện đã duyệt của trang cho Google là bản dựng thật, chụp bằng `npm run shots` (ảnh `google-*`, có kiểm bố cục và axe); mockup không có kịch bản cho chúng, vì một bản sao trong mockup sẽ lệch khỏi hàm dựng.
- Không dựng được (một module bị từ chối) thì phát hành dừng, site giữ bản cũ.
- Hình bộ câu được chép vào bản phát hành (`/hinh/`), nên trang cho Google không tải gì từ xa.
- Workflow phát hành chạy thêm mỗi ngày nhưng chỉ build khi `lms-data` có commit mới so với `data-version.txt` của site (một bước vài giây, không cần token giữa hai repo); sửa `lms-data` vẫn không cần phát hành tay, SPA vẫn đọc dữ liệu mới ngay ([0009](0009-data-repo.md)), trang cho Google theo kịp trong một ngày.

## Hệ quả

Bản phát hành có thêm khoảng 650 trang và vài MB hình. Build cần một bản `lms-data`. Đổi đường dẫn trang cho Google là mất thứ hạng tìm kiếm, nên đường dẫn coi như cố định. Trang không phụ thuộc ngày build: mỗi bộ luật ghi kèm khoảng ngày áp dụng, nên một luật tới ngày hiệu lực không cần build lại. GitHub tắt lịch chạy sau 60 ngày repo không có hoạt động; khi đó trang cho Google chỉ theo `lms-data` sau lần đẩy code hay chạy tay kế tiếp.

## Xem lại khi

Bộ câu mới thay bộ 600 (đánh số lại): cần trang và đường dẫn cho bộ mới, giữ trang cũ hay chuyển hướng.
