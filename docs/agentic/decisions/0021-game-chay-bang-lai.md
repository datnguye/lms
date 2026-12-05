# 0021. Trò chơi là các trang canvas trong SPA, tự vẽ, nhạc tự soạn, không tài nguyên từ nơi khác

- Trạng thái: Chấp nhận
- Ngày: 2026-12-05

## Bối cảnh

Chủ dự án muốn một trò chơi luyện phản xạ trên đường (05/12/2026): con dê của logo cưỡi xe máy pixel chạy trên phố, đổi làn để chạy qua cổng của đáp án đúng, câu lấy từ bộ câu chính thức. Cùng ngày chủ dự án đòi bản hoàn thiện, không phải bản thử: bản đồ theo chương, **Thử thách hằng ngày**, **Ghép biển báo**, **Sa hình mini**, **Gara** và nhạc nền, gom dưới một trang **Trò chơi**. Trang hiện là SPA tĩnh, ES module thuần, không build ([0002](0002-static-spa.md)); tiến độ chỉ trong `localStorage` ([0004](0004-progress-in-the-browser.md)); câu hỏi và đáp án nguyên văn ([0005](0005-official-question-bank.md)); quảng cáo chỉ ở trang có nội dung chữ và không ở trang người học cần tập trung ([0011](0011-adsense-with-consent.md)); ba lớp ([0010](0010-three-layers.md)); phủ 100% hàm thuần, trang đo bằng hành trình E2E ([0008](0008-coverage-pure-e2e-page.md)).

Đã kiểm (đọc code và một lệnh node trên `../lms-data`): `canvas` 2D, `requestAnimationFrame`, Web Audio, Pointer Events, `visibilitychange` và `prefers-reduced-motion` có sẵn ở mọi trình duyệt trang hỗ trợ, không cần thư viện; `presentation/share.js` đã vẽ canvas, `presentation/sound.js` đã tổng hợp tiếng bằng Web Audio. Bộ `b` có 600 câu: 108 câu 2 đáp án, 326 câu 3, 166 câu 4 (17 trong 60 câu điểm liệt có 4 đáp án); 318 câu có hình; nội dung cộng đáp án dài 72 ký tự (p10), 212 (trung vị), 522 (p90), 991 (dài nhất); một đáp án dài tới 509 ký tự.

## Quyết định

- **Các trang của SPA**: `#/m/<id>/play` (**Trò chơi**), `…/game` và `…/game/<map>`, `…/daily`, `…/signs`, `…/ride`, `…/garage`, cùng `index.html`, cùng định tuyến hash; không trang riêng, không build, không thư viện trò chơi. Vẽ bằng `canvas` 2D (hay HTML, SVG khi đủ) và `requestAnimationFrame`.
- **Nhạc tự soạn, tổng hợp tại chỗ**: nhạc nền là một vòng 8-bit viết riêng cho trang (nốt nằm trong code), phát bằng bộ dao động Web Audio; tiếng hiệu ứng cũng vậy. Không tệp âm thanh, không giai điệu của ai khác; chỉ phát sau thao tác của người học, tắt được.
- **Không tài nguyên từ nơi khác**: pixel art (đường, cảnh từng bản đồ, con dê, mọi xe, trang phục và vệt ở Gara, cổng, mũ, ngọn lửa của ảnh thử thách) do code của trang vẽ từ mảng điểm ảnh, không sprite hay font của bên thứ ba, không tệp âm thanh; hình câu hỏi và hình biển báo là hình của `lms-data` qua URL dữ liệu như mọi trang; sân của **Sa hình mini** vẽ từ `course.json` như **thẻ bài**.
- **Chữ của câu chỉ ở HTML** ([0005](0005-official-question-bank.md)): nội dung, hình và đáp án nguyên văn nằm trong **bảng câu hỏi** HTML trên vùng chơi, không bao giờ vẽ vào canvas; cổng trên đường chỉ mang số đáp án; thẻ chữ của **Ghép biển báo** là đáp án đúng nguyên văn trong HTML. Vì vậy không có chữ bị cắt, rút gọn hay viết lại cho vừa làn, và trình đọc màn hình đọc được câu. Canvas là trang trí (`aria-hidden`): mọi thao tác của trò chơi làm được bằng nút HTML và bàn phím.
- **Ba lớp** ([0010](0010-three-layers.md)): luật trò chơi (thứ tự câu, làn, thời gian đọc, mức, điểm, chuỗi, mũ, vật trên đường, khi nào hết lượt; bản đồ và về đích; câu của ngày bằng hạt giống và chuỗi ngày; cặp biển, lật, điểm ghép; xe sa hình và chấm lỗi; điều kiện mở món) là hàm thuần trong `business/game*.js`, `sign-match.js`, `ride-sim.js`, không DOM, không đồng hồ: thời gian đi vào bằng số giây trang truyền cho mỗi bước, `random` do trang truyền; phủ 100%. các tệp `presentation/` của trò chơi vẽ, nhận phím, vuốt và chạm, phát nhạc; đo bằng hành trình E2E ([0008](0008-coverage-pure-e2e-page.md)). Ghi câu trả lời và kỷ lục chỉ qua `services`.
- **Tiến độ trong trình duyệt** ([0004](0004-progress-in-the-browser.md)): mỗi câu trả lời là một lần **luyện lại** (`lms:<id>:drill`, như **Câu hay sai**), nên trò chơi đóng góp vào phân tích có sẵn mà không thêm khái niệm tiến độ; kỷ lục, thử thách, món đang dùng và lựa chọn ở một khóa `lms:<id>:game`, đi theo bản sao lưu. **Ghép biển báo** và **Sa hình mini** không ghi câu trả lời (ghép thẻ không phải trả lời câu, lái trên màn hình không phải bài thi). **Thử thách hằng ngày** giống nhau cho mọi người nhờ hạt giống từ module và ngày, không cần máy chủ; không có bảng xếp hạng. Không gửi gì đi, trừ ảnh thử thách người học tự chia sẻ; **Hỏi Google** ở màn hình hết lượt giữ đúng [0013](0013-hoi-google-bang-link.md).
- **Thu hẹp [0012](0012-sa-hinh-on-bang-the-bai.md) và [0020](0020-xe-may-chay.md)**: **Sa hình mini** cho người học đánh lái và chấm lỗi trên đường đi mẫu, điều 0012 bỏ (không có thi sa hình tự động) và 0020 không cần (đường mẫu là sơ đồ, trang không chấm). Phần này chỉ là trò chơi tập mắt trên sơ đồ 2D: đường mẫu vẫn là sơ đồ, không phải quỹ đạo đo; điểm không vào tiến độ sa hình, không vào **Diễn tập**, không nói người học lái được hay chưa; mọi trang sa hình khác giữ đúng 0012 và 0020.
- **Không quảng cáo** ([0011](0011-adsense-with-consent.md)): mọi trang trò chơi (cả **Trò chơi** và **Gara**) không có ô quảng cáo và không có thanh hỏi ý, ở mọi màn hình: lúc chạy người học cần tập trung (như trang thi), màn hình bắt đầu và hết lượt chủ yếu là nút điều hướng.

## Hệ quả

- Trò chơi thêm các tệp mã, không thêm phụ thuộc hay bước build; offline được như mọi trang ([0018](0018-dung-khong-mang.md)), vì không có tệp mới ngoài mã.
- Giữ chữ ngoài canvas làm bảng câu hỏi chiếm chỗ trên vùng chơi (tới 55% chiều cao, 68% trên điện thoại) và câu dài thì cuộn trong bảng; đổi lại không bao giờ phải cắt chữ của bộ câu.
- Bị cấm: vẽ chữ câu hỏi hay đáp án vào canvas, tải sprite, font, nhạc hay âm thanh từ nơi khác, dùng giai điệu không phải của trang, quảng cáo trên trang trò chơi, lưu lượt chạy ngoài `localStorage`.
- Phần hình (canvas) không có test đơn vị; luật trò chơi có, và hành trình E2E bắt phần nhìn thấy được trong HTML.

## Xem lại khi

Trò chơi cần hình hay âm thanh vẽ tay không làm được bằng code (khi đó cần tệp đóng gói kèm trang, có giấy phép), cần chế độ nhiều người, bảng xếp hạng hay so điểm thử thách giữa người học (cần máy chủ, trái [0002](0002-static-spa.md)), hay AdSense đổi chính sách về màn hình trò chơi.
