# 0013. Hỏi Google bằng một link người học tự bấm

- Trạng thái: Chấp nhận (thu hẹp [0004](0004-progress-in-the-browser.md): đáp án của một câu rời trình duyệt khi người học bấm **Hỏi Google** ở câu đó)
- Ngày: 2026-12-03

## Bối cảnh

Bộ câu hỏi chính thức không có lời giải thích. Người học phải chụp màn hình câu sai rồi tự viết lời nhắc cho một AI. [0004](0004-progress-in-the-browser.md) hứa đáp án không rời trình duyệt, còn [0002](0002-static-spa.md) không có máy chủ để gọi AI thay người học. Thử ngày 03/12/2026 trên Chrome máy tính đã đăng nhập Google: `lens.google.com/uploadbyurl` nhận cả hình lẫn lời nhắc, `google.com/search?q=` nhận lời nhắc dài nhất (câu 94), cả hai trả lời bằng AI ngay. Không dùng *AI Mode* (`udm=50`): bấm từ trang khác sang thì Google bắt đọc hết lời nhắc rồi xác nhận. Google không có tài liệu cho link kèm hình và đã yêu cầu Firefox bỏ `uploadByUrl` ([Mozilla 2056669](https://bugzilla.mozilla.org/show_bug.cgi?id=2056669)).

## Quyết định

- Trang chỉ dựng một link tới Google; không gọi API, không khóa, không script, không tải gì của Google trước khi người học bấm.
- Link chỉ mang câu đang xem (nội dung, đáp án, hình), đáp án đã chọn và đáp án đúng; không mang điểm, lịch sử hay địa chỉ trang (`noreferrer`).
- Trang **Quyền riêng tư** nói rõ điều này.

## Hệ quả

Người học có lời giải thích sau một lần bấm, trang vẫn tĩnh. Đổi lại: Google không công bố dạng link này và có thể đổi bất cứ lúc nào; lời giải thích là của Google, trang không kiểm được. Mới kiểm trên máy tính; trên điện thoại chưa đăng nhập Google thì chưa kiểm, nên thử trên máy thật khi đổi link.

## Xem lại khi

Link kèm hình thôi chạy, hoặc trang có lời giải thích riêng cho từng câu.
