# LMS: đặc tả sản phẩm

**Ôn thi bằng lái** (repo `lms-driver`) là một SPA tĩnh để học và thi thử lý thuyết, và làm quen với bài thi sa hình. Mỗi **module** là một môn: **bộ câu hỏi**, **đề thi thử** rút đúng cấu trúc đề thật, **ôn tập**, và khi module có, **sa hình**: sân sát hạch dựng lại 3D, các bài và bảng lỗi theo luật, và một lần **thi sa hình tự động** để xem xe làm từng bài đúng chuẩn, nghe máy chấm và cảm biến báo. Người học không lái trên trang: kỹ năng lái tập trên xe gắn cảm biến thật ở sân tập.

| Module | Tên | Bộ câu | Đề (tới 28/02/2027) | Từ 01/03/2027 |
|---|---|---|---|---|
| `b` | Thi sát hạch bằng lái xe hạng B (số sàn và số tự động thi chung lý thuyết) | 600 câu, 60 điểm liệt | 30 câu, 20 phút, đạt 27, 1 câu điểm liệt | 50 câu, 33 phút, đạt 45, bỏ điểm liệt; chưa công bố cấu trúc đề |
| `a1` | Thi sát hạch bằng lái xe máy hạng A1 | 250 câu chọn từ bộ 600, 20 điểm liệt | 25 câu, 19 phút, đạt 21, 1 câu điểm liệt | 40 câu, 27 phút, đạt 36, bỏ điểm liệt; chưa công bố cấu trúc đề |

| Module | Sa hình (tới 28/02/2027, Thông tư 12/2025) | Từ 01/03/2027 (Thông tư 108/2026) |
|---|---|---|
| `b` | Sân mẫu loại 2, 11 bài liên hoàn, 18 phút, 100 điểm, đạt từ 80; số sàn hoặc số tự động | Cùng 11 bài và con số; thêm 3 lỗi chung −5; ngã tư dừng cách vạch tới 1000 mm; luật đèn vàng |
| `a1` | Chưa có | Chưa có |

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
  index.html  config.json       trang; { "data": "<URL gốc của dữ liệu>", "site": "<địa chỉ in trên ảnh kết quả, ví dụ thibanglai.datnguye.me>" | null, "ads": { "client": "ca-pub-…", "slots": { "catalog": "…", "module": "…", "result": "…", "study": "…", "sim": "…" } } | null }
  assets/                       style.css, fonts/, brand/
  presentation/                 app.js views.js format.js: DOM, định tuyến hash, sự kiện, đồng hồ
  presentation/sound.js         khẩu lệnh (tệp MP3 thu sẵn, dự phòng Web Speech `vi`), chuông, tút, còi (Web Audio)
  presentation/share.js         ảnh kết quả 1080×1080 (canvas), tải về, Web Share
  business/autopilot.js         đường đi, các bước và thẻ hướng dẫn của lần thi tự động, tính từ course.json (hàm thuần)
  presentation/sim.js           sa hình: chạy lần thi tự động, đặt xe và camera, vẽ 3D
  vendor/three/                 three.js (MIT), chỉ trang Thi sa hình tự động nạp
  business/                     exam.js catalog.js progress.js consent.js services.js: luật thi, tiến độ, lựa chọn quảng cáo; không DOM
  data/                         repository.js storage.js load-error.js: fetch, Web Storage; không luật
lms-data/
  index.json                    danh sách id module
  <id>/                         module.json, questions.json, images/, course.json và voice/*.mp3 (khi có sa hình)
```

Trình bày chỉ gọi nghiệp vụ qua `createServices`; chỉ `services.js` nối nghiệp vụ với dữ liệu, nhận `fetch`, `localStorage`, đồng hồ và `random` từ trang. Bản phát hành (`npm run site` → `_site/`) là nội dung `src/web/`, không kèm dữ liệu.

## Module

`lms-data/<id>/`, `id` là slug chữ thường:

- `module.json`: `order`, `art`, `name`, `short`, `summary`, `source`, `chapters` `[{ id, short, name }]`, `rules` (các **bộ luật thi**, xem dưới), `simulator` (**sa hình**, xem dưới, hoặc `null`).
- `questions.json`: `[{ id, chapter, text, options, answer, critical, image }]`. `id` liên tục từ 1; `answer` là số thứ tự (từ 1) trong `options`; `image` là tệp trong `images/` (xuất ở 2x, hiển thị ở nửa kích thước điểm ảnh, không bao giờ phóng to) hoặc `null`. Câu lấy từ bộ khác giữ số gốc ở trường riêng (`source600` trong `a1`).

Một bộ luật thi: `{ id, name, effective, source, questions, minutes, passMark, criticalFails, draw }`. `effective` là ngày hiệu lực `YYYY-MM-DD`; `source` là văn bản ban hành; `criticalFails` nói sai câu điểm liệt có trượt không; `draw` là các lượt rút `{ chapter, count }` hoặc `{ from: "critical", count }`, hoặc `null` khi cơ quan chưa công bố cấu trúc đề. Luật đổi là thêm bộ mới, không sửa bộ cũ.

Trang kiểm tra mọi module khi nạp và **từ chối** module hỏng kèm lý do (`lms-data/<id>: câu 302 có answer 5 nhưng chỉ 2 đáp án`), không hiện nửa vời. `npm test` kiểm tra mọi module thật, kể cả tệp hình:

- `id` câu liên tục từ 1; 2 đến 4 đáp án; `answer` trong `options`; `chapter` có trong `chapters`; `image` có tệp.
- `rules` không rỗng, `id` duy nhất, `effective` tăng dần; `passMark` từ 1 đến `questions`; `minutes` > 0.
- Bộ có `draw`: tổng `count` bằng `questions`; có lượt `critical` thì `criticalFails`; mỗi lượt có đủ câu. Lượt `chapter` chỉ rút câu **không** điểm liệt, lượt `critical` rút từ mọi câu điểm liệt (Công văn 2262 không nói rõ; cách hiểu này giữ mỗi đề đúng một câu điểm liệt).

### Sa hình của module

`simulator`: `{ name, course, voice, rules }`. `course` là tên tệp sân (`course.json`); `rules` là các **bộ luật sa hình**, theo ngày như bộ luật thi và cùng `id` với bộ luật thi cùng văn bản (nên **Luyện theo** dùng chung): `{ id, name, effective, source, minutes, start, passMark, speedLimit, stopTolerance, amber, general, extra, exercises, automatic }`; `extra`: lỗi chung chỉ bộ luật đó có (Thông tư 108: xi nhan khi rẽ, chuyển làn và dừng xe sai chỗ, ngoài khu vực bài).

- `minutes`: tổng thời gian (18); `start`: điểm khởi đầu (100); `passMark`: điểm đạt (80); `speedLimit`: km/h (24); `stopTolerance`: khoảng cách tối đa từ vạch tới mũi xe khi dừng, mm, chung và theo bài (`{ default: 500, crossroads: 1000 }` theo cột *Yêu cầu đạt được* của Thông tư 108; cột *Các bước thực hiện* của chính thông tư này vẫn ghi 500 mm, trang theo 1000 mm); `amber`: luật đèn vàng ở ngã tư, `go` (Thông tư 12/2025: *đèn xanh hoặc vàng được phép đi*) hoặc `stopUnlessPastLine` (Thông tư 108: vàng mà xe đã qua vạch dừng thì đi, chưa tới vạch thì phải dừng; cột *Các bước* của thông tư còn ghi cả *xanh hoặc vàng được phép đi*, trang theo dòng sau, chặt hơn). Đèn xét đúng lúc mũi xe qua vạch dừng: đỏ là *Vượt đèn đỏ* (−10); vàng mà chưa tới vạch theo Thông tư 108 là *Đi khi đèn vàng mà chưa tới vạch dừng*, trang trừ như vượt đèn đỏ (−10; văn bản chỉ nêu điểm cho đèn đỏ, cách hiểu của trang). Bài 5 tính *Quá 20 giây từ đèn xanh chưa qua vạch cuối* (−5) và *Quá 30 giây…* (đình chỉ) từ lần đèn xanh bật gần nhất: xe chưa qua vạch dừng mà đèn chuyển vàng hay đỏ thì đếm lại từ lần xanh sau (cách hiểu của trang).
- `exercises`: 11 **bài sát hạch** theo số thứ tự chính thức `{ id, no, name, limitSeconds | null, faults }`; `general`: **lỗi chung**.
- Một **lỗi**: `{ id, text, points, every, limit, exempt }`. `id` là khóa ổn định của lỗi (`stall`, `rpm`, `speed`, `line`, `rollback`, `startTimeout`, …), dùng để ghép câu máy đọc; mọi con số của luật nằm ở dữ liệu, không ở code ([0003](decisions/0003-modules-are-folders.md)). `points` là số điểm bị trừ, hoặc `null` khi lỗi **đình chỉ**. `every`: `once` (trừ mỗi lần xảy ra) hoặc `3s`, `5s`, `120s` (trừ ngay khi lỗi bắt đầu, rồi trừ tiếp sau mỗi khoảng đó khi lỗi còn kéo dài, như *cứ 03 giây trừ 01 điểm*). `limit`: ngưỡng của lỗi, `{ seconds }`, `{ mm }`, `{ rpm }`, `{ m }` hoặc `{ kmh }` (ví dụ tụt dốc `{ mm: 500 }`, vòng tua `{ rpm: 4000 }`, xuất phát `{ seconds: 20 }` và `{ seconds: 30 }`, tắt xi nhan `{ m: 5 }`). `exempt`: các bài lỗi chung không áp (quá tốc độ: `[10]`). `text` chép ý văn bản gốc, ngắn như thiết bị đọc: *Đè vạch*, *Tụt dốc quá 50 cm*.
- `simulator.voice` (chung cho mọi bộ luật của module; tên tệp âm thanh suy từ khóa, xem *Danh mục tệp khẩu lệnh*): **khẩu lệnh** của máy chấm, chép từ phụ đề video thi thật tại TP.HCM và miền Nam (câu chỉ nghe ở một nguồn ghi rõ trong dữ liệu, trường `single`): `{ welcome, start, next, names, clips, faults, pass, fail }`; `welcome` chứa `{number}` (*Xe số {number}, xin chào mừng…*). `next` là mẫu *Bài thi tiếp theo, bài thi {name}.*; `names` là tên bài **như máy đọc** (khác tên trong văn bản ở vài chỗ: *đường hẹp vuông góc*, *trên đường thẳng*); `clips` là các câu lỗi máy đọc theo **khóa câu** (`line`: *Bánh xe đè vạch.*, `stopShort`: *Dừng xe chưa đến vị trí.*, `timeout30`: *Đã quá 30 giây.*, `speedChange`: *Không đạt tốc độ đúng quy định.*); `faults` ghép `id` lỗi với khóa câu (nhiều lỗi dùng chung một câu, ví dụ mọi lỗi quá 30 giây dùng `timeout30`). Lỗi không có khóa câu thì máy không đọc, chỉ hiện chữ trên sân. Máy không đọc số điểm bị trừ.
- `automatic`: các bài **không chấm** với xe số tự động kèm lý do (`{ "10": "QCVN 15:2026 2.1.15.11 không bố trí bài này cho xe số tự động; thông tư không nói cách chấm, nên trang không chấm (cách hiểu của trang)" }`). Hai thông tư vẫn ghi xe số tự động thi liên hoàn 11 bài.

`course.json` (đơn vị mét, gốc ở góc trên trái, trục y hướng xuống): `{ name, note, type, size, car, order, lanes, kerbs, exercises, signs, hazards }`.

- `type`: loại sân (`2`); `note`: dòng hiện dưới sơ đồ (*Sân mẫu loại 2 theo QCVN 15:2026, không phải sơ đồ của một trung tâm cụ thể.*).
- `order`: thứ tự đi các bài trên sân này (`no`), vì luật chỉ cố định bài 1 đầu và bài 11 cuối; sân mẫu đi theo số thứ tự chính thức.
- `car`: xe sát hạch `{ length, width, wheelbase, track, tyre, turnRadius, number }`; `number` là số xe (sân mẫu: 17), điền vào `{number}` của `voice.welcome`.
- `lanes`: tim đường một chiều theo thứ tự đi, đoạn thẳng và cung, có bề rộng và độ cao `z`; `kerbs`: mép bó vỉa (đa giác). Góc cua nối các bài (ngoài vùng bài) là cung tròn, sân mẫu dùng bán kính tim đường 6 m (lựa chọn của trang: QCVN 15:2026 chỉ quy định làn rộng tối thiểu 3,5 m, không quy định góc cua ngoài bài; góc vuông chỉ có ở bài 4 theo Hình 10). Mỗi đoạn tim đường có `laneCount` (1 hoặc 2, mặc định 1): đường nối giữa các bài là **đường hai làn cùng chiều**, mỗi làn 3,9 m, vạch phân làn đứt nét trắng (vạch 3 m, cách 3 m); xe thi đi làn phải, tim đường là tim làn phải; làn trái mở ra hoặc thu lại dần trên 8 m. Đoạn trong bài (dốc, vệt bánh xe và vuông góc, ngã tư, quanh co, khu ghép dọc) là một làn theo kích thước của bài. Đè hay vượt vạch phân làn đứt nét không phải lỗi đè vạch; mép ngoài của làn trái mới là vạch giới hạn (QCVN 15:2026 2.1.3 cho đi trên làn thuận chiều và không vi phạm vạch phân làn; số làn, bề rộng 3,9 m và kiểu vạch đứt là lựa chọn của trang, theo Hình 14 vẽ đường nhiều làn bên hốc ghép ngang). `branches`: đoạn đường chính không nằm trên tuyến thi (sân mẫu: đường hai làn chạy thẳng qua phía ngoài khu ghép dọc rồi nhập lại ngay trước bài 8).
- `exercises`: mỗi bài một vùng (đa giác), các vạch của nó (dừng, xuất phát, kết thúc, vạch giới hạn, vệt bánh xe là 2 vạch dọc song song bên phải làn, nơi đỗ; bài 5 có thêm `exit`, **vạch cuối ngã tư**) và, với bài 5, chu kỳ đèn. Vạch giới hạn trắng rộng 0,1 m; vạch xuất phát, kết thúc, vạch dừng rộng 0,2 m hết lòng đường; chữ *XUẤT PHÁT* / *KẾT THÚC* sơn trước vạch (QCVN 15:2026 2.1.9 cho vạch giới hạn; vạch 0,2 m lấy theo đoạn sau Hình 5 thuộc sân hạng A1/A, dùng cho sân B là cách hiểu của trang). Mỗi bài 2 tới 10 có **vạch vào bài** `start: [x1, y1, x2, y2]` ngang hết lòng đường: **bánh trước** qua vạch là vào bài (tiếng *tính tong*, máy đọc *Bài thi tiếp theo…*, đồng hồ thiết bị đổi bài, giới hạn thời gian của bài bắt đầu). Vạch vào bài 2, 3, 5, 6, 7, 8, 9 sơn **vàng** rộng 0,3 m; ở bài 2, 3, 5, 9 vạch vàng nằm trước vạch dừng 3,5 m, nên bánh sau vừa qua vạch vàng là mũi xe tới vạch dừng (người học dùng để căn). Bài 4 và 10 không sơn vạch (vạch cảm biến ẩn ở đầu bài). QCVN và các thông tư không nói tới vạch vàng; cách kẻ theo hướng dẫn của các trường ở miền Nam (Hoàng Gia Bình Chánh TP.HCM, Củ Chi, Sông Tiền: bánh trước qua vạch vàng thì có *tính tong*, đã vào bài và bắt đầu tính giờ) và lời chủ trang thi ở TP.HCM; bề rộng vạch và vị trí ở bài 6, 7, 8 là lựa chọn của trang.
- **Nơi đỗ** (bài 7, 8) nằm **bên phải làn theo chiều xe chạy** (2.1.15.7, 2.1.15.8). Bài ghép có `bays: [[x1, y1, x2, y2], …]` (các **chuồng** liền nhau) và `examBay` (số thứ tự trong `bays` của **chuồng thi**, chuồng được chấm; viền vàng trên sơ đồ, số bài sơn trong chuồng). Sân mẫu có 3 chuồng ghép dọc, 3 chuồng ghép ngang (lựa chọn của trang; quy chuẩn chỉ định kích thước một chuồng). **Khu ghép xe** của bài là `zone: [[x1, y1, x2, y2], …]` (sân mẫu: bài 7 là khoảng sân trước các chuồng cộng các chuồng; bài 8 là cả hốc ghép ngang). Vạch chuồng sơn **vàng**; trong chuồng có thêm một **vạch vàng ngang** (ghép dọc: cách đáy chuồng 1,8 m; ghép ngang: cách đầu chuồng phía sau 1,9 m). Tiếng tút khi **bánh sau lùi qua vạch vàng trong chuồng**, cả thân xe trong chuồng thi và xe song song với chuồng (lệch dưới 4°), như các trường dạy (*lùi tới khi bánh sau qua vạch vàng, nghe tít thì dừng*). Ranh giới bị chấm là **ống hơi** đen nằm sát mép trong hai bên và đáy chuồng (ghép ngang: hai đầu và đáy hốc), bắt đầu cách miệng chuồng 0,8 m (lựa chọn của trang): bánh xe cán ống hơi là *Đè vạch* (−5 mỗi lần, lại −5 nếu còn đè sau 5 giây), không phải lên vỉa hè; cán vạch vàng không bị trừ. Vị trí vạch vàng trong chuồng và ngưỡng 4° là lựa chọn của trang. Rời bài (mũi xe đi quá chuồng thi 14 m) mà chưa có tiếng tút: nếu có lúc cả thân xe nằm trong khu ghép (chạy hay đứng đều tính) là *Cả xe trong khu ghép xe nhưng không có tín hiệu kết thúc* (−5); nếu chưa lần nào là *Hết bài mà còn một phần thân xe ngoài khu ghép xe* (đình chỉ), theo văn bản: lỗi tính khi kết thúc bài, không phải khi hết giờ (cách đo là cách hiểu của trang). Ghép dọc có `backup: [x1, y1, x2, y2]`, **khoảng lùi** (`Ed`) để quay đầu xe. Sân mẫu đặt bài 7 thành một **khu ghép dọc** riêng theo Hình 13: một làn cụt rộng 9,4 m có bó vỉa, tách khỏi đường chính bằng dải phân cách, các chuồng mở ra phía bên phải; xe đánh lái rẽ phải từ đường chính vào khu, qua vạch vàng, tiến quá chuồng thi, lùi vào chuồng, tiến ra qua **vạch kết thúc bài** (vạch trắng 0,2 m cuối khu) rồi rẽ trái nhập lại làn phải của đường chính. Bài 7 kết thúc khi mũi xe qua vạch kết thúc bài đó, bài 8 khi mũi xe đi quá chuồng thi 14 m. Với bài 7, *cả xe trong khu ghép* nghĩa là cả thân xe trong khu và có ít nhất một góc xe trong một chuồng (chạy dọc khu thì chưa tính). Ghép ngang là hốc lõm bên phải đường hai làn (Hình 14). Bề rộng 9,4 m (≥ `1,2·length`), dải phân cách và lối nhập là lựa chọn của trang.
- `signs: [{ no, kind, x, y }]`: **biển báo** của bài `no`, `kind` thuộc danh sách cố định (`stop`, `pedestrian`, `slopeUp`, `slopeDown`, `straight`, `junction`, `signals`, `parking`, `railNoBarrier`, `railCross`, `gearUp`, `gearDown`, `gearEnd`), theo 2.1.15.x: bài 2 *Dừng lại*, *Đường người đi bộ cắt ngang*; bài 3 *Dừng lại*, *Dốc lên nguy hiểm*, *Dốc xuống nguy hiểm*; bài 5 *Hướng đi phải theo*, *Đường giao nhau*, *Giao nhau có tín hiệu đèn* (đèn và vạch đi bộ là của bài, không phải biển); bài 7, 8 *Nơi đỗ xe*; bài 9 *Giao nhau với đường sắt không có rào chắn*, *Nơi đường sắt giao vuông góc với đường bộ*, *Dừng lại*; bài 10 ba biển phụ *Bắt đầu tăng số, tăng tốc độ*, *Bắt đầu giảm số, giảm tốc độ*, *Kết thúc giảm số, giảm tốc độ*. Sân mẫu đặt biển bên phải đường, trước vị trí của nó (lựa chọn của trang). Hình biển theo quy chuẩn báo hiệu đường bộ; mã biển chưa ghi trong dữ liệu.
- `hazards`: vị trí có thể bật **tình huống nguy hiểm** (3 với sân loại 2, 5 với loại 1).

Kiểm tra khi nạp và trong `npm test` (module sai thì bị từ chối kèm lý do, như bộ câu hỏi):

- `simulator.rules` cùng luật về `id` và `effective` như `rules`; 11 bài, `no` từ 1 tới 11; mỗi lỗi có `id` duy nhất trong bài, `text`, `every` hợp lệ, và `limit` khi lỗi có ngưỡng; `voice.names` có mỗi `no` 2–11, khóa của `voice.faults` là `id` lỗi có trong bộ luật.
- Mỗi kích thước bài khớp công thức QCVN 15:2026 với `car` của sân, sai số 5%: vệt bánh xe rộng `tyre + 0,2` dài `length`; vuông góc sâu `1,5·length`, dài `2·length`, rộng `2,2·width`; quanh co rộng `2,2·width`, bán kính ngoài `turnRadius + 1,2`; mọi chuồng ghép dọc `length + 1` × `width + 0,6` và khoảng lùi sâu ≥ `1,2·length`; mọi chuồng ghép ngang `1,5·length` × `1,25·width`; `examBay` nằm trong `bays`; dốc dài 15 m, 10%, vạch dừng cách chân ≥ 6 m; đường sắt vạch dừng cách ray ≥ 5 m; đoạn thay đổi số thẳng ≥ 100 m với ba biển 20/25/25 m; làn ≥ 3,5 m.
- `order` là một hoán vị của 1–11, bắt đầu bằng 1, kết thúc bằng 11; tuyến liền một vòng, đi qua vùng các bài đúng `order`; số vị trí tình huống nguy hiểm khớp `type`; mỗi biển có `no` từ 1 tới 11 và `kind` trong danh sách; mỗi bài có đủ biển 2.1.15.x của nó. *Không đúng trình tự bài* (đình chỉ) là đi tới vạch vàng của một bài đứng sau bài kế tiếp trong `order` (ví dụ đi thẳng đường chính, bỏ khu ghép dọc, tới vạch vàng bài 8).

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

- **Thanh hỏi ý quảng cáo**: khi chưa chọn, một dải ngay dưới đầu trang, nằm trong dòng chảy của trang nên đẩy nội dung xuống chứ không che gì; **không hiện** ở trang thi, xem lại bài và Thi sa hình tự động (ở đó không có quảng cáo, và người học cần tập trung): *Trang miễn phí nhờ quảng cáo của Google. Bạn chọn:* **Đồng ý quảng cáo phù hợp với tôi** / **Chỉ quảng cáo thông thường** / **Không hiện quảng cáo**, cùng cỡ, cùng kiểu, cùng mức nổi bật; link **Quyền riêng tư** nằm sau ba nút. Chưa chọn thì không yêu cầu quảng cáo nào.
- Lựa chọn lưu trong trình duyệt kèm thời điểm (`lms:consent`); **Cài đặt quảng cáo** (ở chân trang danh mục và trên trang **Quyền riêng tư**) mở lại thanh để đổi. *Chỉ quảng cáo thông thường* gửi yêu cầu không cá nhân hóa. Đổi sang lựa chọn hẹp hơn (*Không hiện quảng cáo*, hoặc từ phù hợp sang thông thường) thì trang tải lại để script đã chạy không còn trong trang.
- **Vị trí**: mỗi trang được phép có đúng một ô, ở cuối trang ngay trên chân trang: danh mục, trang module, trang kết quả, ôn tập, trang Sa hình. **Không bao giờ** ở trang thi, xem lại bài, trang Thi sa hình tự động, hộp thoại hay màn hình nạp. Ô và chân trang nằm ngoài phần nội dung được dựng lại, nên thao tác trong trang (đổi giao diện, hiện đáp án, đổi bộ luật, mở cài đặt) không tải lại quảng cáo.
- Mỗi ô: nhãn *Quảng cáo* phía trên, giữ sẵn chiều cao tối thiểu để trang không xô lệch, cách mọi nút và đáp án ít nhất 24px. Ô chưa có quảng cáo thì để trống trong khung giữ chỗ, không thông báo lỗi.
- Đổi trang: mỗi lần người học chuyển trang, ô của trang mới gửi đúng một yêu cầu; không tự làm mới theo thời gian, không tải lại khi trang dựng lại.
- `ads.txt` (`google.com, pub-9818368894527523, DIRECT, f08c47fec0942fa0`) nằm ở `src/web/ads.txt`, lên `thibanglai.datnguye.me/ads.txt`; `datnguye.me/ads.txt` chuyển hướng 301 tới đó (URL Mappings của Squarespace).

### Quyền riêng tư `#/privacy`

Tiếng Việt, đọc được không cần đồng ý: tiến độ, đáp án và lịch sử thi chỉ ở trong trình duyệt và trang không gửi đi; không có tài khoản, không đăng ký; khi có quảng cáo, Google và đối tác dùng cookie, mã định danh để hiện và đo quảng cáo (cá nhân hóa chỉ khi đồng ý), kèm link [Cài đặt quảng cáo của Google](https://adssettings.google.com) và cách người học rút lại đồng ý (nút **Cài đặt quảng cáo** ngay trên trang này); ảnh kết quả để chia sẻ được vẽ ngay trong trình duyệt, chỉ rời máy khi người học tự chia sẻ hay tải về; dữ liệu và hình ở lms-data; liên hệ chủ trang qua GitHub. Khi có quảng cáo, trang này có nút **Cài đặt quảng cáo** của riêng nó.

### Danh mục `#/`

Chân trang ghi công (bắt buộc theo giấy phép code), ở mọi trang trừ thi và xem lại bài: *Ôn thi bằng lái · © 2026 Dat Nguyen, maintainer of Ôn thi bằng lái · github.com/datnguye · Hình minh họa © datnguye (CC BY-ND 4.0)*, kèm link **Quyền riêng tư** và (khi có quảng cáo) **Cài đặt quảng cáo**.

Mỗi module một thẻ theo `order`: huy hiệu, tên, tóm tắt, số câu hỏi, đề bao nhiêu câu trong bao nhiêu phút, điểm đạt, số câu điểm liệt, dòng báo luật sắp áp dụng, nút **Lý thuyết**, nút **Sa hình** (mở trang sa hình; tắt, *sắp có*, khi `simulator` là `null`). Module bị từ chối hiện kèm lý do; không có module nào thì một dòng nói thêm module vào `lms-data`.

### Trang module `#/m/<id>`

- **Bộ luật thi**: tên, ngày hiệu lực, trạng thái, **Luyện theo** khi có lựa chọn, và bốn con số: câu mỗi đề, thời gian, câu đúng để đạt, câu điểm liệt mỗi đề (hoặc *Không còn câu điểm liệt*).
- **Thi thử lý thuyết**: cách rút đề và luật trượt; **Thi đề mới** (*… theo luật mới* khi luyện bộ sắp áp dụng). Có đề chưa nộp và còn giờ: thêm **Làm tiếp đề đang thi**; **Thi đề mới** bỏ đề đó.
- **Lịch sử thi**, mới nhất trước: thời gian `dd/mm/yyyy hh:mm` (bấm để mở lại lần thi đó), bộ luật, `28/30`, *✓ Đạt* hoặc *✕ Không đạt* kèm *Sai câu điểm liệt* / *Dưới {passMark} câu đúng*. **Xóa lịch sử** hỏi lại và nói mất bao nhiêu bài. Trống: một dòng mời làm đề đầu tiên.
- **Ôn tập theo chương**: mỗi chương với số câu và số câu trong đề, thêm dòng **Câu điểm liệt**; mỗi dòng có **Ôn tập**.
- **Sa hình** (khi module có): *11 bài · 18 phút · đạt từ 80/100*, nút **Vào sa hình**.

### Thi `#/m/<id>/exam`

**Thi đề mới** rút mỗi lượt `count` câu ngẫu nhiên không lặp, rồi trộn thứ tự cả đề để vị trí không lộ câu điểm liệt. Đề lưu `id` bộ luật và chấm theo đúng bộ đó. Trong lúc thi không có dấu hiệu câu điểm liệt nào.

- **Vừa khít cửa sổ** ở mọi cỡ: trang không cuộn. Câu dài tự co chữ, khoảng cách và hình (tới khoảng 78%) để hiện đủ mọi đáp án; vẫn không vừa thì khung câu hỏi cuộn, và một nút nổi *↓ Còn đáp án 4 bên dưới* ghi đúng các đáp án đang khuất (bấm để cuộn tới), tự ẩn khi đã thấy hết. Không đáp án nào được khuất mà không báo. Luôn thấy: module, *Câu 7/30*, *Đã trả lời 12/30*, đồng hồ `mm:ss` (còn 60 giây: chuyển đỏ, đọc *Còn 1 phút*), **← Câu trước**, **⚐ Đánh dấu** / **⚑ Bỏ đánh dấu**, **Câu sau →**, **Nộp bài** (trên thanh đầu, cạnh đồng hồ).
- **Điện thoại (≤520px)**: dành tối đa chỗ cho câu hỏi. Ẩn đầu trang; một hàng trên cùng: **‹ {tên ngắn module}** (về module), *12/30*, đồng hồ, **Nộp bài**. Khung câu hỏi tràn sát mép. Một thanh ở đáy: **←**, **⚐**/**⚑**, **→** (chỉ ký hiệu, tên đầy đủ vẫn đọc được bằng trình đọc màn hình, vùng bấm 44px) rồi dải số câu cuộn ngang. Hình tối đa 20% chiều cao màn hình (bấm để phóng to).
- Câu hỏi: nội dung, hình, đáp án là radio đánh số; chọn lại thì đổi.
- **Phóng to hình** (ở thi, xem lại, ôn tập): bấm hình (biểu tượng kính lúp tròn ở mép góc trên bên phải, không che nội dung) mở hộp thoại hình to hết cỡ vừa màn hình, đúng tỉ lệ, khung ôm sát hình; **Đóng** hoặc Escape. Trên điện thoại chụm hai ngón để phóng thêm.
- **Danh sách câu**: mỗi ô có ký hiệu và chữ cho trình đọc màn hình (đã/chưa trả lời, đánh dấu, đang xem); bấm để nhảy. Màn hình hẹp: một dải số cuộn ngang.
- Phím tắt: `1`–`4`, `←` `→`, `F`.
- **Nộp bài**: hộp thoại nói số câu chưa trả lời (tính sai), thời gian còn lại, *nộp xong không sửa được*; **Làm tiếp** / **Nộp bài, xem kết quả**.
- **Hết giờ**: tự nộp, kể cả khi người học ở trang khác hay đã đóng trang (nộp khi trang mở lại, hoặc ở thao tác kế tiếp).
- Đề lưu sau mỗi thao tác; tải lại thì làm tiếp, đồng hồ theo giờ bắt đầu. Rời đề bằng link trong trang: hộp thoại **Rời bài đang thi?** (**Ở lại làm bài** / **Rời trang**); tải lại hay đóng tab: trình duyệt hỏi lại.

### Kết quả `#/m/<id>/h/<lần thi>`

Mỗi bài nộp là một **lần thi** lưu trong lịch sử (bộ luật, câu, câu điểm liệt của đề, đáp án, giờ bắt đầu); `<lần thi>` là giờ bắt đầu. Nộp xong mở thẳng trang này.

- Chấm: đúng khi chọn bằng `answer`, bỏ trống là sai. **Đạt** khi đúng ≥ `passMark` và, nếu `criticalFails`, không sai câu điểm liệt nào **của đề** (câu rút từ lượt `critical`).
- *✓ ĐẠT* / *✕ KHÔNG ĐẠT*, `28/30 câu đúng`, và lý do: *Đúng 28/30 câu và không sai câu điểm liệt.* / *Sai câu điểm liệt (câu số 6)…* / *Đúng 24 câu, cần ít nhất 27.*; tự nộp vì hết giờ thì mở đầu *Hết giờ, bài đã tự nộp.*
- **Con dê** cạnh phán quyết: đạt thì dê cười (pháo giấy) kèm một câu chúc mừng hài hước, rớt thì dê mếu (giọt nước mắt) kèm một câu an ủi hài hước (trượt vì câu điểm liệt có bộ câu riêng). Câu được chọn ngẫu nhiên theo lần thi, mở lại cùng lần thi thì giữ nguyên câu; đứng yên khi người dùng chọn giảm chuyển động.
- Bảng **Câu sai**: số câu trong đề (bấm để mở câu đó khi xem lại), nội dung đầy đủ (*⚠ Điểm liệt* nếu có), đáp án đã chọn, đáp án đúng.
- **Xem lại bài**, **Thi đề mới** (khi bộ đang chọn có cấu trúc đề), **Về module**, **Chia sẻ ảnh kết quả** (icon máy ảnh).
- **Chia sẻ ảnh kết quả**: vẽ trong trình duyệt một ảnh vuông 1080×1080 (canvas): *Lý thuyết · {tên ngắn module}*, *✓ ĐẠT* / *✕ KHÔNG ĐẠT*, `28/30 câu đúng`, tên bộ luật, đúng câu lý do như trên trang, ngày giờ của lần thi, **con dê và câu của nó** như trên trang (mặt dê cười hoặc mếu, câu trong bong bóng thoại), logo trang cạnh chữ *Ôn thi bằng lái* và dòng địa chỉ trang lấy từ `config.json` › `site` (*thibanglai.datnguye.me*; chữ in trên ảnh, không phải đường link bấm được; không có `site` thì ảnh không có dòng này). Ảnh không có câu hỏi hay đáp án. Hộp thoại xem trước ảnh (có `alt` nói kết quả) với **Tải ảnh** (icon tải xuống; tệp PNG) và, khi `navigator.canShare({ files })` đúng, **Chia sẻ ảnh** (icon chia sẻ; mở bảng chia sẻ của máy để chọn Facebook hay ứng dụng khác). Hộp thoại *Chia sẻ ảnh kết quả* ghi *Chọn Facebook (hoặc ứng dụng khác) trong bảng chia sẻ của máy.* khi chia sẻ được, còn không thì *Trình duyệt này không chia sẻ ảnh thẳng được: tải ảnh về rồi đăng lên Facebook như một ảnh bình thường.*; tiếp theo là *Ảnh ghi địa chỉ trang, không có câu hỏi hay đáp án.* và **Đóng**. Câu lý do in đủ, chữ tự nhỏ lại cho vừa ba dòng; tên module và bộ luật dài cũng tự nhỏ lại. Bảng chia sẻ báo lỗi (trừ khi người học tự đóng) thì đọc *Không mở được bảng chia sẻ; tải ảnh về để chia sẻ.* và chuyển focus tới **Tải ảnh**. Trình duyệt không tạo được tệp ảnh thì chỉ có **Tải ảnh**; không vẽ được hình con dê hay logo lên ảnh thì ảnh vẫn có đủ chữ.

### Xem lại bài `#/m/<id>/h/<lần thi>/review`

Cùng bố cục vừa khít như trang thi, mỗi lần một câu: *✓ Đúng* / *✕ Sai*, *⚠ Điểm liệt* nếu có, số câu trong bộ, nội dung, hình, đáp án với *✓ Đáp án đúng* và *✕ Bạn chọn*. **← Câu trước** / **Câu sau →** (và `←` `→`), lưới **Đúng sai từng câu** (✓ ✕ kèm chữ), điểm `28/30 đúng`, **Chỉ câu sai (n)** (tắt khi không sai câu nào; bật thì chỉ đi qua câu sai), **Về kết quả**.

### Ôn tập `#/m/<id>/study/<chương>` và `…/study/critical`

Thanh tiêu đề gọn (tên ngắn của chương, số câu, **Hiện mọi đáp án** / **Ẩn mọi đáp án**) cùng dải chuyển chương, dính đầu trang; tên đầy đủ của chương ở dưới. Mọi câu theo `id`: số trong bộ, nội dung, hình, đáp án ẩn (không có nút chọn). **Hiện đáp án** cho từng câu; lúc đó mới hiện *⚠ Điểm liệt* nếu có.

### Sa hình `#/m/<id>/sim`

- **Sơ đồ sân**: toàn sân từ trên xuống, mỗi bài một số tròn trên sơ đồ, mũi tên chiều đi, mọi chuồng ghép xe (chuồng thi viền vàng), ký hiệu biển báo (bát giác đỏ *Dừng lại*, tam giác vàng viền đỏ biển cảnh báo, tròn xanh có mũi tên biển hiệu lệnh, vuông xanh chữ P *Nơi đỗ xe*, chữ thập đỏ đường sắt), hình thoi cam vị trí tình huống nguy hiểm; chú thích dùng đúng các ký hiệu đó kèm chữ; dòng `note` của sân ngay dưới. Bấm số trên sơ đồ hoặc dòng trong danh sách thì làm nổi bài đó ở cả hai nơi.
- **Các bài sát hạch**: 11 dòng theo `no`: tên bài, giới hạn thời gian nếu có, và mở ra thì là bảng lỗi của bài (*−5*, *−5 mỗi 5 giây*, *Đình chỉ*), cuối cùng là **Lỗi chung**. Bộ luật theo **Luyện theo** của module; khi có bộ sắp áp dụng, báo trước như trang module: *Từ 01/03/2027 sa hình đổi: thêm 3 lỗi chung, ngã tư dừng cách vạch tới 1000 mm, đèn vàng mà chưa tới vạch dừng thì phải dừng (Thông tư 108/2026/TT-BCA).*
- **Hộp số**: **Số sàn** / **Số tự động** cho lần thi tự động, nhớ theo module (`lms:<id>:gearbox`). Số tự động: dòng bài 10 ghi *Không chấm với xe số tự động* kèm lý do từ `automatic`.
- **Xem thi sa hình tự động** (icon phát, nút chính): *Xe tự thi trọn 11 bài, chỉ rõ từng thao tác và cách làm từng bài.* Không có chỗ để người học tự lái.
- **Luyện cảm biến thực tế**: một dòng nhắc người học tập lái trên xe gắn cảm biến thật ở sân tập (xe chip) để quen tiếng *tính tong*, tiếng tút và cảm giác căn vạch; trang chỉ giúp hiểu bài thi và cách làm chuẩn, không thay giờ tập trên xe.

### Thi sa hình tự động `#/m/<id>/sim/drive`

Nút **Xem thi sa hình tự động** ở trang Sa hình mở trang này: xe **tự thi trọn 11 bài** theo thứ tự của sân với hộp số đã chọn, đúng từng thao tác như một lần thi đạt. Đường đi ở bài 4, 6, 7, 8 là quỹ đạo tìm trước trên đúng mô hình xe (giới hạn góc lái, tốc độ quay vô lăng), bánh xe luôn cách vạch giới hạn và thành chuồng; xe nằm giữa chuồng khi ghép. Mỗi thao tác là một **bước mẫu** có câu giải thích ở khung bên phải (*Thi sa hình tự động · Bước 23/48*), đưa vào `aria-live`. Ngay dưới câu đó là **thẻ hướng dẫn bài** của bài xe đang làm: số và tên bài, giới hạn thời gian của bài, ba bước **cách làm** (bánh trước qua vạch vàng là vào bài, cách dừng, căn lái, lùi chuồng, điều kiện có tiếng tút; khoảng dừng ở ngã tư lấy theo bộ luật đang chọn) và **lỗi hay gặp** (ba dòng đầu của bảng lỗi bài đó). Thẻ đổi khi xe vào bài mới. Trên điện thoại khung nằm bên phải khi ngang, trên cùng khi dọc (cao tối đa 42%, cuộn được), dòng lỗi hay gặp và giờ của bài ẩn đi. Máy đọc nhanh hơn một chút (×1,1; ×1,5 khi **Tốc độ ×2**), câu *Bài thi tiếp theo…* cắt ngang câu cũ, và các bước đứng yên chờ máy đọc xong mới làm tiếp, để tiếng không trễ so với xe:

- Thắt dây, nổ máy, đạp côn vào số 1 (số tự động: đạp phanh, cần số D), bật xi nhan trái, chờ *Bắt đầu thi.*, nhả phanh tay, nhả côn từ từ qua vạch; qua 5 m (chuông) tắt xi nhan.
- Dừng trước vạch dưới 50 cm ở bài 2, 9 và (đèn đỏ) bài 5, chờ đèn xanh; bài 3 dừng trên dốc, kéo phanh tay, nửa côn và ga nhẹ, nhả phanh tay, khởi hành không tụt.
- Bài 4 bánh phải đi trên vệt, qua đường vòng vuông góc; bài 6 đánh lái theo cung; vô lăng trên màn hình quay đúng số vòng theo đường đi.
- Bài 7 đi quá chuồng, vào số lùi, lùi vào chuồng thi, dừng chờ tút, tiến ra; bài 8 lùi chéo vào chuồng ghép ngang, chờ tút, tiến ra.
- Tình huống nguy hiểm ở một vị trí: phanh dừng, bật đèn khẩn cấp, chờ hết còi và tiếng tút, tắt rồi đi tiếp.
- Bài 10 (số sàn): biển tăng số lên số 2 vượt 24 km/h, biển giảm số về số 1; số tự động thì đi qua, ghi không chấm.
- Bài 11 bật xi nhan phải, qua vạch kết thúc, dừng, kéo phanh tay; *Chúc mừng bạn đã thi đạt phần thi lái xe trong hình.*

Khẩu lệnh, chuông, tút, còi phát như lần thi thật. Đồng hồ thiết bị, vô lăng, côn, ga, phanh chuyển động theo xe để người học thấy thao tác. Người học chỉ đổi được góc nhìn, âm thanh, **Tốc độ ×1 / ×2** và **Tạm dừng** (**Xem tiếp** / **Về sa hình**); không có điều khiển lái nào. Xong: *✓ Xe đã thi trọn 11 bài.* kèm lời nhắc tập trên xe cảm biến thật, với **Xem lại** và **Về sa hình**. Đường đi của lần thi tự động là dữ liệu tính từ `course.json` (tim làn, chuồng thi, vạch dừng), nên sân khác có lần thi tự động riêng không sửa code. Trang chiếm trọn cửa sổ, không cuộn, không quảng cáo, không thanh hỏi ý.

- **Xe sát hạch 3D** theo kích thước `car`, bán kính quay vòng nhỏ nhất theo vệt bánh trước phía ngoài 5,1 m (QCVN 15:2026 2.2.5 đòi từ 4,9 m; 5,1 m là lựa chọn của trang; với bán kính này bài 4 vẫn qua được không đè vạch, đã thử bằng tìm kiếm trên đúng mô hình xe, khoảng dư nhỏ nhất 5 cm), theo một ảnh xe thi ở TP.HCM chủ trang cung cấp (lựa chọn của trang, chưa kiểm chứng là chung cho mọi sân): sedan màu bạc thân bo tròn, vòm bánh, kính tối, đèn pha, ca-lăng và hốc gió đen, đèn sương mù, đèn hậu, gương, đường cửa, tay nắm, mâm hợp kim; hộp biển trắng *XE SÁT HẠCH* có sọc đỏ, vàng, xanh dương hai đầu và ba đèn xanh dương, vàng, đỏ trên nóc; số xe `car.number` trong vòng tròn xanh dương trên nắp capo, cũng là *N* trong câu chào *Xe số N*; biển số giả *SH-{N}*. Không logo hãng, không biển số thật; hai bánh trước quay theo góc lái. Gương là khối 3D; ở góc nhìn **Trong xe**, gương chiếu hậu trong và hai gương bên soi ảnh phía sau theo thời gian thực.
- **Sân 3D** dựng từ `course.json`, đúng tỉ lệ, vật liệu theo vật lý (PBR) với bầu trời làm nguồn sáng môi trường, mặt trời có bóng đổ mềm theo xe, mặt đường nhựa và cỏ có vân, sơn xe bạc ánh kim có lớp bóng, tone mapping ACES (chỉ three.js lõi, không thư viện thêm): đường, vạch sơn, bó vỉa sơn đỏ trắng xen kẽ (như trong ảnh xe thi; lựa chọn của trang), dốc, đèn ngã tư, đường ray, biển báo theo `signs`, số bài trên cột, cây, nhà điều hành ([0012](decisions/0012-sa-hinh-3d-threejs.md)).
- **Góc nhìn** (nút; phím `C` đổi vòng): **Sau xe** (mặc định), **Trong xe** (ghế lái bên trái, thấy nắp capo và taplo), **Trên cao** (nhìn thẳng xuống, đầu xe luôn hướng lên trên, thân xe mờ có viền, bốn bánh tô nổi; **đường bánh trước** (liền) và **đường bánh sau** (đứt) vẽ trước 7 m theo góc lái hiện tại, lùi thì vẽ ra sau; dòng **Khoảng cách tới vạch**: *Bánh trái tới vạch: 34 cm · Bánh phải tới vạch: đè vạch*, thêm *Mũi xe tới vạch dừng: 1,2 m* khi xe đang tới một vạch dừng chưa dừng). Trên điện thoại dọc, dòng khoảng cách nằm dưới sân và sơ đồ nhỏ ẩn để không che; điện thoại ngang thì dòng nằm trên cùng, giữa màn hình.
- **Sơ đồ nhỏ** ở góc: toàn sân 2D, chấm vị trí xe.
- **Vô lăng ở mọi góc nhìn**: **Trong xe** là vô lăng của buồng lái; **Sau xe** và **Trên cao** có vô lăng nổi ở góc dưới phải, xoay đúng góc và ghi số vòng (*Trái ¾ vòng*).
- Không có WebGL 2: hình từ trên xuống 2D kèm *Trình duyệt này không vẽ được 3D; đang dùng hình từ trên xuống.*
- **Đồng hồ thiết bị**, luôn thấy: điểm (lần thi tự động không mắc lỗi nên giữ `100`), *Bài 4/11 · Qua vệt bánh xe và đường vòng vuông góc*, tổng thời gian còn lại `mm:ss` (vai trò `timer`; với bài có giới hạn thì thêm thời gian còn của bài), tốc độ km/h (quá `speedLimit` thì đỏ kèm *⚠*), số hiện tại, **vô lăng** (hình vô lăng xoay đúng góc kèm số vòng theo ¼ vòng: *Thẳng*, *Trái ½ vòng*, *Phải 1¼ vòng*), **côn** (số sàn: thanh độ sâu bàn đạp có vạch vùng nửa côn, kèm *Nhả* / *Nửa côn* / *Đạp hết*), vòng tua (số sàn; vạch đỏ từ 4000), đèn báo: dây an toàn, xi nhan trái/phải, đèn khẩn cấp, phanh tay, máy.
- **Âm thanh máy chấm** (mặc định bật; nút loa và phím `M`):
  - Vào trang: đọc `welcome` (*… Xin mời bạn đưa xe ra vạch xuất phát.*); lúc xuất phát: *Bắt đầu thi.*
  - Vào mỗi bài: *Bài thi tiếp theo, bài thi {tên như máy đọc}.*
  - Các câu lỗi (`voice.clips`) không phát trong lần thi tự động (xe không mắc lỗi); người học nghe chúng ở **Khẩu lệnh máy chấm** trên trang Sa hình.
  - **Chuông hai nốt** (*tính tong*): xe qua điểm 5 m sau vạch xuất phát (tắt xi nhan), và xe tới biển *Bắt đầu tăng số* ở bài 10.
  - **Tiếng tút**: dừng hoặc ghép xe được chấp nhận và hết tình huống nguy hiểm. Trang kêu tút khi dừng đúng ở bài 2, 3, 5, 9 và vào nơi đỗ ở bài 7, 8 (cách hiểu của trang; nguồn chỉ nói *khi dừng hay ghép xe được chấp nhận*).
  - Tình huống nguy hiểm là **còi hú**, không có giọng đọc; trang cho còi kêu 5 giây (độ dài do trang chọn, nguồn không nói).
  - Hết lần thi tự động: *Chúc mừng bạn đã thi đạt phần thi lái xe trong hình.* Câu *Bạn đã thi trượt.* chỉ nghe ở **Khẩu lệnh máy chấm**.
  - **Giọng đọc tiếng Việt thu sẵn**: mỗi câu trong `simulator.voice` có tệp âm thanh trong `lms-data/<id>/voice/` (tên tệp trong dữ liệu), thu bằng **giọng người thật** đọc tiếng Việt (người đọc đồng ý bằng văn bản cho trang dùng giọng), theo **kịch bản thu âm** trong đề xuất 20261201-e4a8, để mọi máy nghe cùng một giọng tiếng Việt như máy chấm. Không thu tệp bằng giọng tổng hợp mà giấy phép không cho dùng thương mại (giấy phép giọng hệ thống macOS chỉ cho dùng cá nhân, phi thương mại theo hiểu biết của trang, chưa qua `fact-prober`); việc trình duyệt của người học đọc bằng giọng hệ thống của chính máy đó (dự phòng) không bị cấm. Mọi âm thanh có lời đều là tiếng Việt. Câu thiếu tệp thì đọc bằng Web Speech API, chỉ với giọng có mã ngôn ngữ `vi` (không đoán theo tên giọng); máy không có giọng tiếng Việt thì không đọc bằng giọng khác, chỉ hiện chữ, và trang Sa hình báo *Máy này chưa có giọng đọc tiếng Việt…* kèm cách cài. Chuông, tút, còi tổng hợp bằng Web Audio. Các câu đọc nối đuôi nhau, không cắt câu đang đọc.
  - **Danh mục tệp khẩu lệnh** (mỗi mục một tệp `voice/<mục>.mp3`, MP3 mono 44,1 kHz, tên suy từ khóa, không khai báo riêng): `welcome`; `start`; `next-2` … `next-11` (10 câu *Bài thi tiếp theo, bài thi …*); `fault-<khóa câu>` cho mỗi khóa của `voice.clips` (`fault-line`, `fault-stopShort`, `fault-timeout30`, `fault-speedChange`); `pass`; `fail`. `welcome.mp3` được thu cho đúng `car.number` của sân (sân mẫu: 17); đổi số xe là thu lại câu chào. Chuông, tút, còi không phải tệp. Trang phát tệp trước; tệp hỏng hay thiếu thì mới đọc bằng giọng `vi` của máy, chọn lại giọng ngay trước mỗi câu (lựa chọn của trang để tránh việc trình duyệt đọc bằng giọng mặc định khác ngôn ngữ, đã thấy trên Chrome khi giữ đối tượng giọng cũ).
  - **Kiểm tra tệp âm thanh**: khi nạp module chỉ so danh mục với các khóa của `voice` (không tải tệp, để trang lý thuyết không tải âm thanh); `npm test` trên dữ liệu thật thì kiểm đủ: mỗi mục trong danh mục có đúng một tệp, không thiếu, không thừa; tệp tồn tại, đúng định dạng (đọc phần đầu tệp), giải mã được, dài từ 0,3 đến 8 giây, không im lặng hoàn toàn; `welcome` khớp `car.number`. Tệp hỏng thì sa hình vẫn chạy, câu đó rơi về Web Speech, và `npm test` báo lỗi.
  - **Khẩu lệnh máy chấm** trên trang Sa hình, ngay dưới **Các bài sát hạch**: danh sách mọi câu và tiếng của máy (câu chào, bắt đầu, vào từng bài, các câu lỗi, đạt, trượt, chuông, tút, còi), mỗi dòng có nút phát (icon) để nghe thử, kèm chữ.
  - **Mọi âm thanh có chữ trên sân** (và trong `aria-live`; dòng chữ trên sân tự ẩn sau 4 giây): *Tút · Bài 2 · Đã dừng, đi tiếp được*, *Tính tong · Đã qua 5 m, tắt xi nhan*, *Tính tong · Bắt đầu tăng số, tăng tốc độ*, *Bài thi tiếp theo, bài thi …*; hết tình huống nguy hiểm thì khung báo đổi thành *Tút · Tắt đèn khẩn cấp rồi đi tiếp*.
- **Tạm dừng** (`Esc`, hoặc trang mất focus): đồng hồ dừng, xe dừng; **Xem tiếp** / **Về sa hình**.
- **Trên điện thoại** (màn hình cảm ứng, hoặc hẹp dưới 900px): trang chiếm trọn màn hình, ẩn đầu trang, giữ màn hình sáng (Wake Lock) trong lúc xem, tôn trọng vùng an toàn; xem ngang là chính (cảnh 3D phủ kín, đồng hồ thiết bị thu thành dải mờ phía trên, nền tối chữ sáng cả ở giao diện sáng), xem dọc thì cảnh 3D ở trên. Trên điện thoại ngang nhỏ (rộng dưới 760px hoặc cao dưới 340px) không có sơ đồ nhỏ. Trang bị ẩn thì tự **Tạm dừng**.
- **Tình huống nguy hiểm**: một lần trong lần thi tự động, ở một vị trí `hazards`, khi xe đi qua: loa báo tín hiệu nguy hiểm (còi hú) và **đèn trên xe** bật sáng (Thông tư 12/2025 ghi đèn đỏ, QCVN 15:2026 2.3.4.2.7 ghi đèn vàng và đèn đỏ: trang cho cả đèn vàng và đỏ trên nóc xe nhấp nháy, nhấp nháy là lựa chọn của trang; khung báo ở phía trên màn hình, không che xe, kèm một đèn đỏ lớn nhấp nháy); thí sinh phải phanh dừng trong 3 giây, ấn nút **đèn khẩn cấp** (nút bật tín hiệu nguy hiểm trên xe) trong 5 giây; còi hú 5 giây (độ dài do trang chọn, văn bản chỉ nói *khi hết tín hiệu*) rồi kêu *tút*, lúc đó tắt tín hiệu nguy hiểm rồi mới đi tiếp. Mỗi thao tác thiếu trừ 10 điểm; dòng *không thực hiện được các thao tác trên* (−10) của văn bản trang hiểu là chung cho cả nhóm và không trừ thêm lần nữa (cách hiểu của trang). Xe tự làm đúng các thao tác đó; trên màn hình: *Còi hú: tình huống nguy hiểm* kèm việc phải làm, đưa vào `aria-live`.
- **Khoảng cách tới vạch** (góc nhìn Trên cao) đo từ mép ngoài vết lốp tới mép trong vạch giới hạn của làn, theo cm; bánh trong vùng mở (nơi đỗ, khoảng lùi, ngã tư) thì ghi *—*; khoảng tới vạch dừng đo từ mũi xe, điểm giữa cản trước.

## An toàn

- Không có máy chủ của sản phẩm, không tài khoản; `npm start` chỉ phục vụ trên `127.0.0.1`.
- Không tài nguyên từ xa ngoài URL dữ liệu trong `config.json`, script Google AdSense chỉ sau khi người học đồng ý ([0011](decisions/0011-adsense-with-consent.md)). three.js đi cùng trang (vendor), không nạp từ CDN.
- Code của trang không gửi đáp án hay tiến độ đi đâu (trừ ảnh kết quả người học tự chia sẻ hay tải về); bên thứ ba chạy trong trang chỉ có script quảng cáo (sau khi đồng ý).
- Nội dung câu hỏi tới HTML chỉ qua `escape()`.
