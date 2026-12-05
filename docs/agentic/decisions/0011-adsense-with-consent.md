# 0011. Quảng cáo Google AdSense, chỉ sau khi người học chọn

- Trạng thái: Chấp nhận (thay một phần [0002](0002-static-spa.md) và [0009](0009-data-repo.md), thêm ngoại lệ tài nguyên từ xa thứ hai; thu hẹp [0004](0004-progress-in-the-browser.md): lời hứa *đáp án không rời trình duyệt* áp cho code của trang)
- Ngày: 2026-12-01

## Bối cảnh

Trang miễn phí cần thu nhập. [0002](0002-static-spa.md) cấm tài nguyên từ xa (trừ URL dữ liệu) và [0004](0004-progress-in-the-browser.md) hứa đáp án không rời trình duyệt. Script quảng cáo không vendor được, chạy trong trang và gửi URL, cookie, mã định danh cho Google. Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (từ 01/01/2026) coi dữ liệu theo dõi hành vi trên mạng là nhạy cảm và không nhận im lặng là đồng ý. Kiểm chứng chi tiết: đề xuất 20261201-fc08 (đề xuất 20261201-fc08, đã gộp vào đặc tả).

## Quyết định

- Dùng Google AdSense, đơn vị quảng cáo thủ công; không Auto ads, anchor, vignette, bật lên.
- Bật bằng `config.json` (`ads` khác `null`); tắt là không tải gì của Google.
- Không yêu cầu quảng cáo nào trước khi người học chọn ở **Thanh hỏi ý quảng cáo**; *Không hiện quảng cáo* là một lựa chọn ngang hàng, không bị giấu.
- Quảng cáo không bao giờ ở trang thi, xem lại bài, hộp thoại; mỗi ô có nhãn *Quảng cáo* và giữ sẵn chiều cao.
- Có trang **Quyền riêng tư** nói rõ ai nhận dữ liệu gì, kèm nút đổi lựa chọn.
- Đổi sang lựa chọn hẹp hơn thì tải lại trang, vì script đã chạy không gỡ ra được.
- Code của trang vẫn không gửi đáp án hay tiến độ đi đâu; script AdSense là bên thứ ba duy nhất được chạy trong trang, và chỉ sau khi đồng ý.

## Hệ quả

Có thu nhập mà người học vẫn kiểm soát được. Đổi lại: thêm một phụ thuộc từ xa không kiểm soát được; `ads.txt` phải nằm trên Squarespace (`datnguye.me`), ngoài quy trình phát hành; người dùng EEA, Anh, Thụy Sĩ chỉ nhận quảng cáo hạn chế khi chưa có CMP được chứng nhận.

- *Auto ads* phải luôn tắt trong tài khoản AdSense: script đã tải vẫn ở trong SPA khi người học sang trang thi, và Auto ads sẽ tự đặt quảng cáo ở đó, trái quyết định này. Code không chặn được điều đó.

- Lần duyệt đầu (12/2026) AdSense báo *Google-served ads on screens without publisher-content*. Sửa: ô quảng cáo chỉ còn ở trang module (thêm phần **Cách thi lý thuyết**) và ôn tập; bỏ ở danh mục và trang kết quả (chủ yếu điều hướng), không bao giờ ở trạng thái trống hay lỗi; `index.html` có sẵn đoạn giới thiệu cho máy quét không chạy JavaScript. Sau đó chủ trang gửi yêu cầu duyệt lại trong AdSense.

## Xem lại khi

AdSense từ chối vì nội dung chép lại, có lưu lượng đáng kể từ EEA, hoặc luật sư kết luận khác về nghĩa vụ đồng ý.
