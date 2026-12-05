# 0015. Máy chủ tin nhỏ cho trang Tin tức (thu hẹp 0002)

- Trạng thái: Chấp nhận
- Ngày: 2026-12-05

## Bối cảnh

Gói miễn phí của Cloudflare Workers cho 10 ms CPU mỗi lần gọi, nên máy chủ chỉ đọc 64 KB đầu mỗi feed và giữ kết quả vài phút. Người học muốn đọc tin giao thông mới ngay trên trang, lấy lúc mở trang. Kiểm ngày 05/12/2026: RSS của VnExpress, Tuổi Trẻ, Thanh Niên, Dân trí và VietNamNet không gửi `Access-Control-Allow-Origin`, nên trình duyệt không đọc thẳng được. Trang tĩnh (0002) không có chỗ nào chạy được việc đó.

## Quyết định

- Một Cloudflare Worker (`src/worker/`) đọc RSS các báo hộ trang mỗi khi trang gọi, giữ mỗi nguồn tối đa 10 phút. Người dùng chọn cách này thay cho GitHub Action định kỳ (tin trễ tới một giờ) hay proxy công cộng.
- Worker chỉ đọc nguồn trong `src/worker/sources.js`, chỉ trả lời origin trong đó, không nhận URL từ ngoài: không thành proxy mở.
- Chỉ trả tiêu đề, link ảnh nhỏ, đoạn mô tả báo tự đăng trong RSS (tối đa 200 ký tự), link và giờ đăng; không đọc hay lưu bài viết. Ảnh tải thẳng từ báo, không lưu lại.
- Trang vẫn là trang tĩnh; `config.json` › `news` là `null` thì không có tin tức. Worker lên Cloudflare bằng `.github/workflows/news-worker.yml` khi repo có `CLOUDFLARE_API_TOKEN` và `CLOUDFLARE_ACCOUNT_ID`.

## Hệ quả

Trang Cục CSGT từ chối kết nối từ nước ngoài (kiểm ngày 05/12/2026), nên Worker không đọc được nó; tin chỉ từ các báo, và việc theo dõi bộ câu hỏi cũng dò báo. Có một dịch vụ phải giữ (gói miễn phí của Cloudflare). Báo thấy địa chỉ IP của người học khi ảnh nhỏ tải; trang Quyền riêng tư nói điều này. Không có ô quảng cáo trên trang tin.

## Xem lại khi

Báo đổi điều khoản dùng RSS, hoặc gói miễn phí không đủ.
