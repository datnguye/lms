# LMS: đặc tả sản phẩm

**Ôn thi bằng lái** (repo `lms-driver`) là một SPA tĩnh để học và thi thử lý thuyết. Mỗi **module** là một môn: **bộ câu hỏi**, **đề thi thử** rút đúng cấu trúc đề thật, **ôn tập**, và sau này **mô phỏng** sa hình ([tầm nhìn](../vision/vision.md)).

| Module | Tên | Bộ câu | Đề (tới 28/02/2027) | Từ 01/03/2027 |
|---|---|---|---|---|
| `b` | Thi sát hạch bằng lái xe hạng B (số sàn và số tự động thi chung lý thuyết) | 600 câu, 60 điểm liệt | 30 câu, 20 phút, đạt 27, 1 câu điểm liệt | 50 câu, 33 phút, đạt 45, bỏ điểm liệt; chưa công bố cấu trúc đề |
| `a1` | Thi sát hạch bằng lái xe máy hạng A1 | 250 câu chọn từ bộ 600, 20 điểm liệt | 25 câu, 19 phút, đạt 21, 1 câu điểm liệt | 40 câu, 27 phút, đạt 36, bỏ điểm liệt; chưa công bố cấu trúc đề |

## Nền tảng

- **SPA tĩnh**: HTML, CSS, ES module thuần, không build, chạy dưới mọi đường dẫn gốc của mọi static host ([0002](decisions/0002-static-spa.md)). Node ≥ 22.12 chỉ để test và công cụ dev.
- **Phát hành**: GitHub Pages tại <https://thibanglai.datnguye.me> khi `main` đổi và mọi kiểm tra xanh ([0007](decisions/0007-github-pages.md)). Dev: `npm start` phục vụ `src/web/` trên `127.0.0.1:4321`, dữ liệu từ bản clone `../lms-data`.
- **Dữ liệu** ở repo riêng [lms-data](https://github.com/datnguye/lms-data); trang nạp từ URL trong `src/web/config.json`, mặc định `https://raw.githubusercontent.com/datnguye/lms-data/main/` ([0009](decisions/0009-data-repo.md)). Câu hỏi nguyên văn bản chính thức của Cục CSGT ([0005](decisions/0005-official-question-bank.md)).
- **Tiến độ** chỉ trong `localStorage`; đáp án không rời trình duyệt ([0004](decisions/0004-progress-in-the-browser.md)).
- **Quảng cáo** Google AdSense khi `config.json` có `ads`, chỉ sau khi người học chọn ở **Thanh hỏi ý quảng cáo** ([0011](decisions/0011-adsense-with-consent.md)).
- **Giao diện**: tiếng Việt, Montserrat (400–800, đóng gói kèm, SIL OFL). Đỏ đen vintage, nhạt: đỏ son trầm trên nền đen ấm (tối) hoặc giấy ngà (sáng). Màu trạng thái luôn kèm chữ và ký hiệu (✓ ✕ ⚠ ⚑). Nút và nhãn dùng icon SVG nét (`ICON`, màu theo chữ), không dùng emoji. Giao diện đã duyệt: `docs/mockup/lms.html`.
- **Hình thương hiệu**: logo là con dê giơ tấm bằng lái, vẽ nét (`src/web/assets/brand/goat-licence.svg`, cũng là favicon). Thẻ module có huy hiệu mặt dê hai màu theo `art`: `car` (vô lăng, hai móng giữ lái) hoặc `motorbike` (mũ bảo hiểm, ghi-đông, hai móng giữ lái); vô lăng hay ghi-đông lắc nhẹ, đứng yên khi người dùng chọn giảm chuyển động.

## Kiến trúc

Ba lớp, phụ thuộc một chiều **trình bày → nghiệp vụ → dữ liệu** ([0010](decisions/0010-three-layers.md)):

```
src/web/
  index.html  config.json       trang; { "data": "<URL gốc của dữ liệu>", "site": "<địa chỉ in trên ảnh kết quả, ví dụ thibanglai.datnguye.me>" | null, "ads": { "client": "ca-pub-…", "slots": { "catalog": "…", "module": "…", "result": "…", "study": "…" } } | null }
  assets/                       style.css, fonts/, brand/
  presentation/                 app.js views.js format.js: DOM, định tuyến hash, sự kiện, đồng hồ
  business/                     exam.js catalog.js progress.js weak.js consent.js services.js: luật thi, tiến độ, câu hay sai, lựa chọn quảng cáo; không DOM
  data/                         repository.js storage.js load-error.js: fetch, Web Storage; không luật
lms-data/
  index.json                    danh sách id module
  <id>/                         module.json, questions.json, images/
```

Trình bày chỉ gọi nghiệp vụ qua `createServices`; chỉ `services.js` nối nghiệp vụ với dữ liệu, nhận `fetch`, `localStorage`, đồng hồ và `random` từ trang. Bản phát hành (`npm run site` → `_site/`) là nội dung `src/web/`, không kèm dữ liệu.

## Module

`lms-data/<id>/`, `id` là slug chữ thường:

- `module.json`: `order`, `art`, `name`, `short`, `summary`, `source`, `chapters` `[{ id, short, name }]`, `rules` (các **bộ luật thi**, xem dưới), `simulator` (tên mô phỏng hoặc `null`).
- `questions.json`: `[{ id, chapter, text, options, answer, critical, image }]`. `id` liên tục từ 1; `answer` là số thứ tự (từ 1) trong `options`; `image` là tệp trong `images/` (xuất ở 2x, hiển thị ở nửa kích thước điểm ảnh, không bao giờ phóng to) hoặc `null`. Câu lấy từ bộ khác giữ số gốc ở trường riêng (`source600` trong `a1`).

Một bộ luật thi: `{ id, name, effective, source, questions, minutes, passMark, criticalFails, draw }`. `effective` là ngày hiệu lực `YYYY-MM-DD`; `source` là văn bản ban hành; `criticalFails` nói sai câu điểm liệt có trượt không; `draw` là các lượt rút `{ chapter, count }` hoặc `{ from: "critical", count }`, hoặc `null` khi cơ quan chưa công bố cấu trúc đề. Luật đổi là thêm bộ mới, không sửa bộ cũ.

Trang kiểm tra mọi module khi nạp và **từ chối** module hỏng kèm lý do (`lms-data/<id>: câu 302 có answer 5 nhưng chỉ 2 đáp án`), không hiện nửa vời. `npm test` kiểm tra mọi module thật, kể cả tệp hình:

- `id` câu liên tục từ 1; 2 đến 4 đáp án; `answer` trong `options`; `chapter` có trong `chapters`; `image` có tệp.
- `rules` không rỗng, `id` duy nhất, `effective` tăng dần; `passMark` từ 1 đến `questions`; `minutes` > 0.
- Bộ có `draw`: tổng `count` bằng `questions`; có lượt `critical` thì `criticalFails`; mỗi lượt có đủ câu. Lượt `chapter` chỉ rút câu **không** điểm liệt, lượt `critical` rút từ mọi câu điểm liệt (Công văn 2262 không nói rõ; cách hiểu này giữ mỗi đề đúng một câu điểm liệt).

Thêm module là thêm thư mục và một dòng trong `index.json` của `lms-data`; không sửa code, không phát hành lại.

## Bộ luật thi theo ngày

Theo ngày hôm nay (đồng hồ trình duyệt):

- **Đang áp dụng**: bộ có `effective` gần nhất không sau hôm nay; mặc định khi thi. Mọi bộ đều chưa tới ngày: bộ sớm nhất, ghi *Chưa có hiệu lực*.
- **Sắp áp dụng**: bộ có `effective` sau hôm nay. Danh mục và trang module báo trước: *Từ 01/03/2027 đề thi đổi: 50 câu trong 33 phút, đạt từ 45, bỏ câu điểm liệt (Thông tư 108/2026/TT-BCA); chưa công bố cấu trúc đề.*
- **Hết hiệu lực**: bộ cũ hơn bộ đang áp dụng; chỉ để đọc lại lịch sử.

**Luyện theo** cho chọn bộ đang áp dụng hoặc bộ sắp áp dụng đã có `draw`; nhớ theo module, tự quay về bộ đang áp dụng khi lựa chọn không còn hợp lệ. Bộ đang áp dụng chưa có `draw`: **Thi đề mới** tắt, kèm *Cơ quan chưa công bố cấu trúc đề theo {tên bộ luật}*; ôn tập vẫn dùng được.

## Trang

Đầu mọi trang: logo và **Ôn thi bằng lái** (về danh mục), đường dẫn *Danh mục › tên module*, nút sáng/tối. Trong lúc nạp: logo nhún nhảy giữa màn hình và *Đang nạp đề…*.

### Quảng cáo

Chỉ khi `config.json` có `ads`; `ads: null` thì không có thanh hỏi ý, không ô quảng cáo, không tải gì của Google.

- **Thanh hỏi ý quảng cáo**: khi chưa chọn, một dải ngay dưới đầu trang, nằm trong dòng chảy của trang nên đẩy nội dung xuống chứ không che gì; **không hiện** ở trang thi và xem lại bài (ở đó không có quảng cáo, và người học cần tập trung): *Trang miễn phí nhờ quảng cáo của Google. Bạn chọn:* **Đồng ý quảng cáo phù hợp với tôi** / **Chỉ quảng cáo thông thường** / **Không hiện quảng cáo**, cùng cỡ, cùng kiểu, cùng mức nổi bật; link **Quyền riêng tư** nằm sau ba nút. Chưa chọn thì không yêu cầu quảng cáo nào.
- Lựa chọn lưu trong trình duyệt kèm thời điểm (`lms:consent`); **Cài đặt quảng cáo** (ở chân trang danh mục và trên trang **Quyền riêng tư**) mở lại thanh để đổi. *Chỉ quảng cáo thông thường* gửi yêu cầu không cá nhân hóa. Đổi sang lựa chọn hẹp hơn (*Không hiện quảng cáo*, hoặc từ phù hợp sang thông thường) thì trang tải lại để script đã chạy không còn trong trang.
- **Vị trí**: chỉ trang có nội dung chính là chữ của trang (chính sách AdSense *Google-served ads on screens without publisher-content* không cho quảng cáo trên màn hình không có nội dung, nội dung mỏng, đang dựng, hay chỉ để báo, điều hướng): **trang module** (có phần **Cách thi lý thuyết**) và **ôn tập** (câu hỏi kèm đáp án). Mỗi trang đó có đúng một ô, ở cuối trang ngay trên chân trang. **Không bao giờ** ở danh mục (chỉ là các thẻ dẫn vào module), trang kết quả (điểm và nút), trang thi, xem lại bài, hộp thoại, quyền riêng tư, màn hình nạp, và trạng thái trống hay lỗi (module không có, chương không có). Không Auto ads, anchor, vignette ([0011](decisions/0011-adsense-with-consent.md)). Ô và chân trang nằm ngoài phần nội dung được dựng lại, nên thao tác trong trang (đổi giao diện, hiện đáp án, đổi bộ luật, mở cài đặt) không tải lại quảng cáo.
- Mỗi ô: nhãn *Quảng cáo* phía trên, giữ sẵn chiều cao tối thiểu để trang không xô lệch, cách mọi nút và đáp án ít nhất 24px. Ô chưa có quảng cáo thì để trống trong khung giữ chỗ, không thông báo lỗi.
- Đổi trang: mỗi lần người học chuyển trang, ô của trang mới gửi đúng một yêu cầu; không tự làm mới theo thời gian, không tải lại khi trang dựng lại.
- `ads.txt` (`google.com, pub-9818368894527523, DIRECT, f08c47fec0942fa0`) nằm ở `src/web/ads.txt`, lên `thibanglai.datnguye.me/ads.txt`; `datnguye.me/ads.txt` chuyển hướng 301 tới đó (URL Mappings của Squarespace).

### Quyền riêng tư `#/privacy`

Tiếng Việt, đọc được không cần đồng ý: tiến độ và đáp án chỉ ở trong trình duyệt và trang không gửi đi; ảnh kết quả để chia sẻ được vẽ ngay trong trình duyệt, chỉ rời máy khi người học tự chia sẻ hay tải về; khi có quảng cáo, Google và đối tác dùng cookie, mã định danh để hiện và đo quảng cáo (cá nhân hóa chỉ khi đồng ý), kèm link [Cài đặt quảng cáo của Google](https://adssettings.google.com) và cách người học rút lại đồng ý (nút **Cài đặt quảng cáo** ngay trên trang này); dữ liệu và hình ở lms-data; liên hệ chủ trang qua GitHub. Khi có quảng cáo, trang này có nút **Cài đặt quảng cáo** của riêng nó.

### Danh mục `#/`

`index.html` có sẵn (không cần JavaScript) một đoạn giới thiệu: *Ôn thi bằng lái*, trang ôn thi lý thuyết hạng B và A1 miễn phí, không cần tài khoản, bộ câu hỏi chính thức giữ nguyên lời; ôn tập theo chương, thi thử đúng cấu trúc, xem lại bài; tiến độ chỉ ở trong trình duyệt. Trang dựng xong thì thay đoạn này, nhưng máy quét không chạy JavaScript vẫn thấy trang có nội dung.

Chân trang ghi công (bắt buộc theo giấy phép code), ở mọi trang trừ thi và xem lại bài: *Ôn thi bằng lái · © 2026 Dat Nguyen, maintainer of Ôn thi bằng lái · github.com/datnguye · Hình minh họa © datnguye (CC BY-ND 4.0)*, kèm link **Quyền riêng tư** và (khi có quảng cáo) **Cài đặt quảng cáo**.

Mỗi module một thẻ theo `order`: huy hiệu, tên, tóm tắt, số câu hỏi, đề bao nhiêu câu trong bao nhiêu phút, điểm đạt, số câu điểm liệt, dòng báo luật sắp áp dụng, nút **Lý thuyết**, nút **Sa hình** (tắt, *sắp có*, khi `simulator` là `null`). Module bị từ chối hiện kèm lý do; không có module nào thì một dòng nói thêm module vào `lms-data`.

### Trang module `#/m/<id>`

- **Bộ luật thi**: tên, ngày hiệu lực, trạng thái, **Luyện theo** khi có lựa chọn, và bốn con số: câu mỗi đề, thời gian, câu đúng để đạt, câu điểm liệt mỗi đề (hoặc *Không còn câu điểm liệt*).
- **Thi thử lý thuyết**: cách rút đề và luật trượt; **Thi đề mới** (*… theo luật mới* khi luyện bộ sắp áp dụng). Có đề chưa nộp và còn giờ: thêm **Làm tiếp đề đang thi**; **Thi đề mới** bỏ đề đó.
- **Lịch sử thi**, mới nhất trước: thời gian `dd/mm/yyyy hh:mm` (bấm để mở lại lần thi đó), bộ luật, `28/30`, **Làm trong** `mm:ss` (ẩn bộ luật và cột này trên màn hình hẹp), *✓ Đạt* hoặc *✕ Không đạt* kèm *Sai câu điểm liệt* / *Dưới {passMark} câu đúng*. Tiêu đề kèm tổng số: *Lịch sử thi (34 lần)*. Hiện 10 lần mới nhất; dưới bảng **Xem thêm 10 lần** (*Xem thêm {n} lần* khi còn ít hơn) nối 10 lần kế tiếp ngay tại chỗ, chuyển focus tới link của dòng đầu mới hiện và đọc *Đang hiện {đã hiện}/{tổng} lần thi*; hiện hết thì nút biến mất. Rời trang module rồi quay lại thì về 10 lần (không lưu). **Xóa lịch sử** hỏi lại và nói mất bao nhiêu bài; xóa luôn các lần luyện ở **Câu hay sai**. Trống: một dòng mời làm đề đầu tiên.
- **Câu hay sai**: *{n} câu bạn hay sai* kèm **Luyện câu hay sai** (tới `#/m/<id>/weak`); không còn câu nào thì *✓ Bạn đã thuộc mọi câu từng sai.*; chưa thi lần nào thì một dòng nói phân tích có sau bài thi đầu tiên.
- **Cách thi lý thuyết {tên ngắn}**: đoạn hướng dẫn viết từ chính bộ luật đang luyện: đề bao nhiêu câu rút từ bộ bao nhiêu câu (kèm số câu mỗi phần theo cấu trúc đề), bao nhiêu phút, đúng bao nhiêu câu là đạt, sai câu điểm liệt là trượt (khi bộ luật có); rồi bốn lời khuyên: ôn theo chương trước rồi thi thử, học thuộc các câu điểm liệt (khi bộ luật có điểm liệt; phần lớn là hành vi bị nghiêm cấm), xem lại câu sai sau mỗi đề (**Lịch sử thi** › **Chỉ câu sai**), canh giờ (thời gian trung bình mỗi câu, đánh dấu ⚑ câu chưa chắc).
- **Ôn tập theo chương**: mỗi chương với số câu và số câu trong đề, thêm dòng **Câu điểm liệt**; mỗi dòng có **Ôn tập**.

### Thi `#/m/<id>/exam`

**Thi đề mới** rút mỗi lượt `count` câu ngẫu nhiên không lặp, rồi trộn thứ tự cả đề để vị trí không lộ câu điểm liệt. Đề lưu `id` bộ luật và chấm theo đúng bộ đó. Trong lúc thi không có dấu hiệu câu điểm liệt nào.

- **Vừa khít cửa sổ** ở mọi cỡ: trang không cuộn. Câu dài tự co chữ, khoảng cách và hình (tới khoảng 78%) để hiện đủ mọi đáp án; vẫn không vừa thì khung câu hỏi cuộn, và một nút nổi *↓ Còn đáp án 4 bên dưới* ghi đúng các đáp án đang khuất (bấm để cuộn tới), tự ẩn khi đã thấy hết. Không đáp án nào được khuất mà không báo. Luôn thấy: module, *Câu 7/30*, *Đã trả lời 12/30*, đồng hồ `mm:ss` (còn 60 giây: chuyển đỏ, đọc *Còn 1 phút*), **← Câu trước**, **⚐ Đánh dấu** / **⚑ Bỏ đánh dấu**, **Câu sau →**, **Nộp bài** (trên thanh đầu, cạnh đồng hồ).
- **Điện thoại (rộng ≤520px, hoặc cao ≤500px khi xoay ngang)**: dành tối đa chỗ cho câu hỏi. Ẩn đầu trang; một hàng trên cùng: **‹ {tên ngắn module}** (về module), *12/30*, đồng hồ, **Nộp bài**. Khung câu hỏi tràn sát mép. Một thanh ở đáy: **←**, **⚐**/**⚑**, **→** (chỉ ký hiệu, kể cả ngay sau khi bấm đánh dấu hay bỏ đánh dấu; tên đầy đủ *Đánh dấu* / *Bỏ đánh dấu* vẫn đọc được bằng trình đọc màn hình, vùng bấm 44px, nút không lấn sang **←** hay **→**) rồi dải số câu cuộn ngang. Hình tối đa 20% chiều cao màn hình (bấm để phóng to).
- Câu hỏi: nội dung, hình, đáp án là radio đánh số; chọn lại thì đổi.
- **Phóng to hình** (ở thi, xem lại, ôn tập): bấm hình (biểu tượng kính lúp tròn ở mép góc trên bên phải, không che nội dung) mở hộp thoại hình to hết cỡ vừa màn hình, đúng tỉ lệ, khung ôm sát hình; trên màn hình rộng ≤520px hộp thoại gần như không có lề để hình phóng to luôn rộng hơn hình trong câu; **Đóng** hoặc Escape. Trên điện thoại chụm hai ngón để phóng thêm.
- **Danh sách câu**: mỗi ô có ký hiệu và chữ cho trình đọc màn hình (đã/chưa trả lời, đánh dấu, đang xem); bấm để nhảy. Màn hình hẹp: một dải số cuộn ngang.
- Phím tắt: `1`–`4`, `←` `→`, `F`.
- **Nộp bài**: hộp thoại nói số câu chưa trả lời (tính sai), thời gian còn lại, *nộp xong không sửa được*; **Làm tiếp** / **Nộp bài, xem kết quả**.
- **Hết giờ**: tự nộp, kể cả khi người học ở trang khác hay đã đóng trang (nộp khi trang mở lại, hoặc ở thao tác kế tiếp).
- Đề lưu sau mỗi thao tác; tải lại thì làm tiếp, đồng hồ theo giờ bắt đầu. Rời đề bằng link trong trang: hộp thoại **Rời bài đang thi?** (**Ở lại làm bài** / **Rời trang**); tải lại hay đóng tab: trình duyệt hỏi lại.

### Kết quả `#/m/<id>/h/<lần thi>`

Mỗi bài nộp là một **lần thi** lưu trong lịch sử (bộ luật, câu, câu điểm liệt của đề, đáp án, giờ bắt đầu, giờ nộp); `<lần thi>` là giờ bắt đầu. Nộp xong mở thẳng trang này.

- **Thời gian đã làm**: giờ nộp trừ giờ bắt đầu, không quá thời gian của bộ luật (bài tự nộp muộn vì trang đóng lúc hết giờ vẫn ghi đủ `20:00`), tính từ hai mốc đã lưu nên lần thi cũ cũng có.
- Chấm: đúng khi chọn bằng `answer`, bỏ trống là sai. **Đạt** khi đúng ≥ `passMark` và, nếu `criticalFails`, không sai câu điểm liệt nào **của đề** (câu rút từ lượt `critical`).
- *✓ ĐẠT* / *✕ KHÔNG ĐẠT*, `28/30 câu đúng`, *Làm trong 12:34* (**Thời gian đã làm**, `mm:ss`), và lý do: *Đúng 28/30 câu và không sai câu điểm liệt.* / *Sai câu điểm liệt (câu số 6)…* / *Đúng 24 câu, cần ít nhất 27.*; tự nộp vì hết giờ thì mở đầu *Hết giờ, bài đã tự nộp.*
- **Con dê** cạnh phán quyết: đạt thì dê cười (pháo giấy) kèm một câu chúc mừng hài hước, rớt thì dê mếu (giọt nước mắt) kèm một câu an ủi hài hước (trượt vì câu điểm liệt có bộ câu riêng). Câu được chọn ngẫu nhiên theo lần thi, mở lại cùng lần thi thì giữ nguyên câu; đứng yên khi người dùng chọn giảm chuyển động.
- Bảng **Câu sai**: số câu trong đề (bấm để mở câu đó khi xem lại), nội dung đầy đủ (*⚠ Điểm liệt* nếu có), đáp án đã chọn, đáp án đúng.
- **Xem lại bài**, **Thi đề mới** (khi bộ đang chọn có cấu trúc đề), **Về module**, **Chia sẻ ảnh kết quả** (icon máy ảnh). Lần thi sai ít nhất một câu: thêm **Ôn lại các câu sai** (tới **Câu hay sai**) dưới bảng **Câu sai**.
- **Chia sẻ ảnh kết quả**: vẽ trong trình duyệt một ảnh vuông 1080×1080 (canvas): *Lý thuyết · {tên ngắn module}*, *✓ ĐẠT* / *✕ KHÔNG ĐẠT*, `28/30 câu đúng`, tên bộ luật, đúng câu lý do như trên trang, ngày giờ của lần thi kèm *Làm trong 12:34*, **con dê và câu của nó** như trên trang (mặt dê cười hoặc mếu, câu trong bong bóng thoại), logo trang cạnh chữ *Ôn thi bằng lái* và dòng địa chỉ trang lấy từ `config.json` › `site` (*thibanglai.datnguye.me*; chữ in trên ảnh, không phải đường link bấm được; không có `site` thì ảnh không có dòng này). Ảnh không có câu hỏi hay đáp án. Hộp thoại xem trước ảnh (có `alt` nói kết quả) với **Tải ảnh** (icon tải xuống; tệp PNG) và, khi `navigator.canShare({ files })` đúng, **Chia sẻ ảnh** (icon chia sẻ; mở bảng chia sẻ của máy để chọn Facebook hay ứng dụng khác). Hộp thoại *Chia sẻ ảnh kết quả* ghi *Chọn Facebook (hoặc ứng dụng khác) trong bảng chia sẻ của máy.* khi chia sẻ được, còn không thì *Trình duyệt này không chia sẻ ảnh thẳng được: tải ảnh về rồi đăng lên Facebook như một ảnh bình thường.*; tiếp theo là *Ảnh ghi địa chỉ trang, không có câu hỏi hay đáp án.* và **Đóng**. Câu lý do in đủ, chữ tự nhỏ lại cho vừa ba dòng; tên module và bộ luật dài cũng tự nhỏ lại. Bảng chia sẻ báo lỗi (trừ khi người học tự đóng) thì đọc *Không mở được bảng chia sẻ; tải ảnh về để chia sẻ.* và chuyển focus tới **Tải ảnh**. Trình duyệt không tạo được tệp ảnh thì chỉ có **Tải ảnh**; không vẽ được hình con dê hay logo lên ảnh thì ảnh vẫn có đủ chữ.

### Xem lại bài `#/m/<id>/h/<lần thi>/review`

Cùng bố cục vừa khít như trang thi, mỗi lần một câu: *✓ Đúng* / *✕ Sai*, *⚠ Điểm liệt* nếu có, số câu trong bộ, nội dung, hình, đáp án với *✓ Đáp án đúng* và *✕ Bạn chọn*. **← Câu trước** / **Câu sau →** (và `←` `→`), lưới **Đúng sai từng câu** (✓ ✕ kèm chữ), điểm `28/30 đúng`, **Chỉ câu sai (n)** (tắt khi không sai câu nào; bật thì chỉ đi qua câu sai), **Về kết quả**.

### Ôn tập `#/m/<id>/study/<chương>` và `…/study/critical`

Thanh tiêu đề gọn (tên ngắn của chương, số câu, **Hiện mọi đáp án** / **Ẩn mọi đáp án**) cùng dải chuyển chương, dính đầu trang; tên đầy đủ của chương ở dưới. Mọi câu theo `id`: số trong bộ, nội dung, hình, đáp án ẩn (không có nút chọn). **Hiện đáp án** cho từng câu; lúc đó mới hiện *⚠ Điểm liệt* nếu có.

### Câu hay sai `#/m/<id>/weak`

Phân tích cá nhân từ **Lịch sử thi**, tính hoàn toàn trong trình duyệt; mỗi câu ghi *lần làm* và *lần sai* gộp từ các lần thi đã lưu (bỏ qua lần thi không còn hợp lệ) và các lần luyện ở trang này.

- **Câu hay sai**: mọi câu từng sai (chọn sai hoặc bỏ trống) ít nhất một lần mà **chưa thuộc**. **Thuộc** khi 2 lần trả lời gần nhất của câu đó (thi hay luyện, theo thời gian) đều đúng; sai lại thì quay về danh sách. Xếp theo số lần sai, rồi tỉ lệ sai, rồi lần sai gần nhất (mới trước). Mỗi câu: *Câu {id}*, *Sai {sai}/{làm} lần*, *⚠ Điểm liệt* nếu là câu điểm liệt, *Lần trước bạn chọn {n}* hoặc *Lần trước bạn bỏ trống*, nội dung nguyên văn và hình (bấm để phóng to). Đáp án là nút bấm: bấm một đáp án để **luyện lại**, đáp án hiện ngay *✓ Đáp án đúng* / *✕ Bạn chọn*, nút khóa lại, lần trả lời được lưu (`lms:<id>:drill`, câu đó, đáp án, thời điểm) và đọc *Đúng* / *Sai, đáp án đúng là {n}*. Câu vừa đủ thuộc ghi *✓ Đã thuộc*; danh sách giữ nguyên tới khi mở lại trang. Đầu trang: *{n} câu* và **Làm lại từ đầu** (xóa lựa chọn đang hiện trên trang, không xóa lần đã lưu).
- **Sai theo chương**: mỗi chương rồi dòng **Câu điểm liệt**: lần làm, lần sai, tỉ lệ sai (thanh ngang và `%`, chữ đọc được không cần màu), **Ôn tập** tới trang ôn chương đó. Chưa làm câu nào của chương: *—*.
- Chưa có lần thi nào: *Chưa có bài thi nào. Phân tích câu hay sai có sau bài thi đầu tiên.* kèm link về module. Có lịch sử mà không còn câu nào: *✓ Bạn đã thuộc mọi câu từng sai.* (bảng chương vẫn hiện).
- Không có ô quảng cáo ở trang này (`config.json` không có ô cho nó).

## An toàn

- Không có máy chủ của sản phẩm; `npm start` chỉ phục vụ trên `127.0.0.1`.
- Không tài nguyên từ xa ngoài URL dữ liệu trong `config.json`, và script Google AdSense chỉ sau khi người học đồng ý ([0011](decisions/0011-adsense-with-consent.md)). Code của trang không gửi đáp án hay tiến độ đi đâu (ảnh kết quả chỉ rời máy khi người học tự chia sẻ hay tải về); script quảng cáo là bên thứ ba duy nhất chạy trong trang.
- Nội dung câu hỏi tới HTML chỉ qua `escape()`.
