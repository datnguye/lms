# 20261201-bfdb. Chia sẻ ảnh kết quả thi

- Trạng thái: Chấp nhận
- Tác giả: Dat Nguyen
- Mục đặc tả bị đụng: Trang › Kết quả, Quyền riêng tư, An toàn

## Vấn đề

Thi thử đạt thì người học muốn khoe lên Facebook, thi trượt thì muốn than với bạn bè. Hiện họ phải chụp màn hình, cắt xén, rồi mới đăng. Chủ trang muốn họ chia sẻ được **một tấm ảnh** kết quả, gọn và đẹp (chia sẻ ảnh, không phải chia sẻ đường link), có in địa chỉ trang để người xem biết vào đâu ôn thi.

## Sự thật đã kiểm chứng

- Web Share API (`navigator.share({ files })`, kiểm trước bằng `navigator.canShare({ files })`) mở bảng chia sẻ của hệ điều hành với tệp ảnh. Có trên Chrome Android, Safari iOS và macOS, Chrome Windows/ChromeOS; Firefox máy tính không có `navigator.share` (MDN, bảng tương thích của "Navigator: share()"; theo hiểu biết của trang, chưa qua `fact-prober`). Code dùng `navigator.canShare?.(…)` nên trình duyệt thiếu API chỉ thấy nút tải ảnh.
- `HTMLCanvasElement.toBlob` và thuộc tính `download` của thẻ `<a>` cho phép vẽ và tải ảnh ngay trong trình duyệt, không cần máy chủ (MDN).
- Trang không gọi API của Facebook: người học tự chọn Facebook trong bảng chia sẻ của máy, hoặc tải ảnh rồi đăng như một ảnh bình thường.

## Đề xuất

- Trang **Kết quả** có thêm nút **📷 Chia sẻ ảnh kết quả**.
- Bấm thì vẽ trong trình duyệt một ảnh vuông 1080×1080 (canvas). Ảnh gồm: *Lý thuyết · {tên ngắn module}*, *✓ ĐẠT* / *✕ KHÔNG ĐẠT*, `28/30 câu đúng`, tên bộ luật, đúng câu lý do như trên trang, ngày giờ của lần thi, con dê và câu của nó như trên trang (mặt dê, bong bóng thoại), logo trang cạnh chữ *Ôn thi bằng lái* và dòng địa chỉ trang lấy từ `config.json` › `site` (*thibanglai.datnguye.me*, chữ in trên ảnh).
- Ảnh không có câu hỏi hay đáp án.
- Hộp thoại xem trước ảnh có `alt` nói kết quả, và hai nút:
  - **⬇ Tải ảnh**: tải tệp PNG `ket-qua-on-thi-bang-lai.png`.
  - **Chia sẻ ảnh**: chỉ hiện khi `navigator.canShare({ files })` đúng; mở bảng chia sẻ của máy.
- Trình duyệt không chia sẻ tệp được thì hộp thoại nói: *Trình duyệt này không chia sẻ ảnh thẳng được: tải ảnh về rồi đăng lên Facebook như một ảnh bình thường.*
- Ảnh chỉ rời máy khi người học tự chia sẻ hay tải về; trang không gửi gì đi.

## Thay đổi đặc tả

Áp vào `docs/agentic/spec.md`:

- *Kết quả*: dòng **📷 Chia sẻ ảnh kết quả**.
- *Quyền riêng tư*: ảnh kết quả được vẽ trong trình duyệt và chỉ rời máy khi người học tự chia sẻ hay tải về.
- *An toàn*: ngoại lệ của câu *code của trang không gửi đáp án hay tiến độ đi đâu*.

## Test

- Unit, `business/exam.js` › `resultReason`: một bảng trường hợp (đạt có và không có điểm liệt, trượt vì câu điểm liệt, trượt vì điểm, tự nộp vì hết giờ). Trang kết quả và ảnh dùng chung hàm này, nên câu lý do luôn giống nhau.
- E2E, `test/e2e/exam.e2e.mjs`:
  - nộp bài rồi bấm **📷 Chia sẻ ảnh kết quả**: thấy hộp thoại có ảnh PNG 1080×1080 và `alt` đúng kết quả;
  - **⬇ Tải ảnh** tải ra tệp PNG;
  - không có **Chia sẻ ảnh** khi `canShare` sai;
  - khi `canShare` đúng (giả lập): **Chia sẻ ảnh** gọi `navigator.share` với đúng một tệp `image/png`;
  - ảnh có dòng *thibanglai.datnguye.me* và không có `http` hay `www.`, kiểm qua dữ liệu vẽ được ghi lại.
- Mockup: kịch bản *Chia sẻ ảnh kết quả* (mở sẵn hộp thoại), và hai lượt chụp `share-pass`, `share-critical`.

## Chia việc

| Phần | Người làm | Đường dẫn | Sau |
|---|---|---|---|
| lý do | | `src/web/business/exam.js`, `test/web/business/exam.test.mjs` | — |
| ảnh và hộp thoại | | `src/web/presentation/share.js`, `views.js`, `app.js`, `src/web/assets/style.css`, `test/e2e/exam.e2e.mjs` | lý do |
| mockup | | `docs/mockup/lms.html`, `docs/mockup/tools/mockup-routes.mjs` | — |

**Đường nối:** `resultReason(rule, exam, result)` trả về chuỗi lý do; `shareCard(summary)` trả về một `<canvas>` 1080×1080, với `summary = { title, passed, score, rule, reason, when }`.

## Ngoài phạm vi

- Chia sẻ kết quả sa hình (sa hình chưa có).
- Đăng thẳng lên Facebook bằng API, hay chia sẻ đường link (ảnh chỉ in địa chỉ trang).
- Chọn mẫu ảnh, ảnh có câu sai.

## Câu hỏi mở

- Hình SVG (mặt dê, logo) vẽ lên canvas từ data URL và tệp cùng nguồn; trình duyệt nào khóa canvas vì SVG thì ảnh vẽ lại không có hình (đã có nhánh dự phòng).
