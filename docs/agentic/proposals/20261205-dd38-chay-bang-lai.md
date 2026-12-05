# 20261205-dd38. Trò chơi: Chạy Bằng Lái và các chế độ chơi trên bộ câu hỏi (bản hoàn thiện)

- Trạng thái: Chấp nhận
- Tác giả: Claude, theo yêu cầu của chủ dự án (05/12/2026: làm trò chơi *Chạy Bằng Lái* để luyện phản xạ trên đường; cùng ngày chủ dự án đổi phạm vi: *làm game hoàn thiện, đừng làm bản nhỏ*, nên đề xuất mở từ bản thử ra đủ các chế độ dưới đây)
- Mục đặc tả bị đụng: "Kiến trúc" (tệp mới), "Trang" (đường dẫn: phần **Trò chơi**; chân trang), "Quảng cáo" (thanh hỏi ý, nơi không bao giờ có quảng cáo), "Cá nhân" (bản sao lưu mang `lms:<id>:game`), "Trang module" và "Lý thuyết" (link **Trò chơi**), "Câu hay sai" (câu trả lời ở trò chơi được gộp), mục mới "Trò chơi `#/m/<id>/play`", "Chạy Bằng Lái `#/m/<id>/game` và `#/m/<id>/game/<map>`", "Bản đồ", "Thử thách hằng ngày `#/m/<id>/daily`", "Ghép biển báo `#/m/<id>/signs`", "Sa hình mini `#/m/<id>/ride`", "Gara `#/m/<id>/garage`", "Nhạc và tiếng của trò chơi", "Lưu trò chơi"; quyết định mới [0021](../decisions/0021-game-chay-bang-lai.md)

## Vấn đề

Người học ôn lý thuyết bằng cách đọc câu rồi bấm đáp án: ở **Học từ đầu**, **Câu hay sai**, thi thử. Ôn lâu thì chán, nhất là với câu hay sai phải luyện đi luyện lại, và không có gì tập phản ứng nhanh khi thấy biển báo. Chủ dự án muốn một trò chơi ngắn, vui, chơi được trên điện thoại: con dê của logo chạy xe máy trên phố, đổi làn để chọn đáp án; mỗi câu trả lời vẫn tính vào tiến độ ôn thi, và câu sai có lời giải thích ngay sau lượt chơi. Một trò thì chơi vài lần là hết mới: người học cần lý do quay lại mỗi ngày (thử thách chung cho mọi người, chuỗi ngày), cái để mở dần (bản đồ, đồ cho con dê) và vài kiểu chơi khác cho phần khó nhớ nhất (biển báo) và phần không ôn được bằng chữ (đánh lái sa hình).

## Sự thật đã kiểm chứng

- **Bộ câu** (một lệnh node trên `../lms-data`, 05/12/2026): `b` có 600 câu: 108 câu 2 đáp án, 326 câu 3, 166 câu 4; 318 câu có hình (chương 5 *Biển báo* 185 câu, chương 6 *Thế sa hình* 115 câu đều có hình); 60 câu điểm liệt (7 câu 2 đáp án, 36 câu 3, 17 câu 4; không câu nào có hình); 594 câu có `explain`. Nội dung cộng mọi đáp án: 72 ký tự (p10), 212 (trung vị), 522 (p90), 991 (dài nhất); một đáp án dài tới 509 ký tự, trung vị 27. `a1` có 250 câu: 35 / 140 / 75 câu 2 / 3 / 4 đáp án, 127 câu có hình, 20 câu điểm liệt, độ dài 71 / 197 / 451 / 991. Cả hai có hai bộ luật: `tt12-2025` (`criticalFails: true`) và `tt108-2026` (`criticalFails: false`).
- **Cặp biển báo** (chạy `signPairs` của `business/sign-match.js` trên `../lms-data`, 05/12/2026): `b` có 185 câu biển báo, 22 cặp dùng được (câu hỏi ý nghĩa của biển, đáp án đúng nói ý nghĩa, chữ không trùng; bỏ vạch kẻ đường, nhóm `marking`, và hình nhiều biển, *Các biển…*); `a1` có 90 câu biển báo, 11 cặp. Cả hai đủ ba mức 6 / 8 / 10 cặp.
- **Sân sa hình** (đọc `course.json`): `a`, `a1` là sân xe mô tô (`kind: motorbike`) có đường đi mẫu và vạch `line`, `bar`, `bump`; `b` là sân ô tô có quỹ đạo của từng bài. Bảng lỗi (`module.json` › `simulator.rules`): A1 *Bánh xe đè vào vạch giới hạn* và *đè vào vạch cản* trừ 5, *Hai bánh xe ra ngoài hình*, *Không hoàn thành bài* là đình chỉ; B bài 6 *Đè vạch* trừ 5, *Bánh xe còn đè vạch* trừ 5 mỗi 5 giây, *Đi sai hình* đình chỉ; cả hai bắt đầu 100, đạt từ 80.
- **Chương** (đọc `module.json`): tên ngắn ở `b` là *Quy tắc giao thông*, *Văn hóa, đạo đức*, *Kỹ thuật lái*, *Cấu tạo, sửa chữa*, *Biển báo*, *Thế sa hình*; `a1` không có *Cấu tạo, sửa chữa*. Không module nào có chương *Khái niệm*, nên bản đồ khớp chương theo tên ngắn, và Phố cổ là bản đồ mọi câu.
- **Bộ luật và thử thách**: `tt12-2025` và `tt108-2026` của `b` rút đề từ cùng chương 1–6, nên học viên `b` theo luật nào cũng gặp cùng 20 câu mỗi ngày.
- Hệ quả của số liệu: bỏ câu 4 đáp án là bỏ 28% bộ `b` và 17 câu điểm liệt, nên trò chơi phải có câu 4 đáp án; đáp án dài tới 509 ký tự không bao giờ vừa một cổng trên đường, nên chữ phải nằm ngoài canvas.
- **Code có sẵn** (đọc code): `drawExam` (`business/exam.js`) xếp câu bằng hàm nội bộ `byNeed(pool, report, random)`: câu hay sai trước, rồi câu ít lần làm, ngang nhau thì ngẫu nhiên; `weakReport` (`business/weak.js`) gộp lần thi và `lms:<id>:drill`; `progress.practise(module, id, choice)` ghi `{ id, chosen, at }` vào `lms:<id>:drill` và từ chối đáp án ngoài 1…số đáp án (không có *bỏ trống*); `explainHtml`, `askGoogleLink`, `optionsHtml` (`presentation/views.js`) dựng giải thích, **Hỏi Google** và đáp án *✓ Đáp án đúng* / *✕ Bạn chọn*; `presentation/share.js` đã vẽ canvas, `presentation/sound.js` đã tổng hợp tiếng bằng Web Audio.
- **Nền tảng**: `canvas` 2D, `requestAnimationFrame`, Web Audio (phải có thao tác của người dùng trước khi phát), Pointer Events, `visibilitychange`, `prefers-reduced-motion` đều là API chuẩn của trình duyệt, không cần thư viện. WCAG 2.2.1 (*Timing Adjustable*) đòi người dùng tắt hay kéo dài được giới hạn thời gian: công tắc **Chờ tôi đọc xong** làm việc đó.

## Đề xuất

Một phần mới **Trò chơi** (`#/m/<id>/play`) ở mọi module, mở từ trang module và trang lý thuyết, gom năm thứ. Hành vi đầy đủ ở *Thay đổi đặc tả*; các lựa chọn chính và lý do:

### Các chế độ

1. **Chạy Bằng Lái** (`#/m/<id>/game`): lượt chạy trên mọi câu, câu hay sai trước (như bản thử đã duyệt).
2. **Bản đồ** (`#/m/<id>/game/<map>`): mỗi chương một chặng đường có cảnh riêng: Phố cổ (*Hành trình*, mọi câu), Ngã tư thành phố (*Quy tắc giao thông*), Làng quê (*Văn hóa, đạo đức*), Đèo núi (*Kỹ thuật lái*), Gara sửa xe (*Cấu tạo, sửa chữa*), Đại lộ biển báo (*Biển báo*), Sân tập (*Thế sa hình*), Cao tốc đêm (câu điểm liệt, mở sau 3 bản đồ về đích). **Về đích** khi một lượt đúng `min(20, ⌈80% số câu⌉)` câu.
3. **Thử thách hằng ngày** (`#/m/<id>/daily`): 20 câu cố định cho mỗi (module, ngày), rút bằng hạt giống nên ai cũng giống ai mà không cần máy chủ; lượt đầu trong ngày tính điểm, chạy lại không tính; **chuỗi ngày**; **ảnh thử thách** 1080×1080 không có câu hỏi.
4. **Ghép biển báo** (`#/m/<id>/signs`): lật thẻ ghép hình biển với đáp án đúng nguyên văn; 6 / 8 / 10 cặp; giờ, lượt lật, điểm, kỷ lục mỗi mức. Không ghi vào tiến độ (đã chốt: ghép thẻ không phải trả lời câu hỏi, ghi vào sẽ làm sai **Thuộc**).
5. **Sa hình mini** (`#/m/<id>/ride`): đánh lái xe máy (A1, A: bài 1 hình số 8, bài 3 vạch cản) hay ô tô (B: bài 6 quanh co) theo đường đi mẫu, tốc độ đều, chấm bằng đúng bảng lỗi của bộ luật sa hình (−5 mỗi lần đè vạch, đình chỉ khi ra ngoài hình), đạt từ 80/100; kỷ lục chỉ tính lượt xong bài. Thu hẹp [0012](../decisions/0012-sa-hinh-on-bang-the-bai.md) và [0020](../decisions/0020-xe-may-chay.md) (ghi ở 0021): chỉ là trò tập mắt trên sơ đồ. Không thay giờ tập trên xe ([0012](../decisions/0012-sa-hinh-on-bang-the-bai.md)) và không ghi vào tiến độ sa hình.
6. **Gara** (`#/m/<id>/garage`): xe, trang phục, vệt đường cho con dê; mở bằng tổng câu đúng trong trò chơi, kỷ lục, chuỗi ngày dài nhất, số bản đồ về đích; không mua bán gì.
7. **Nhạc nền**: một vòng 8-bit tự soạn, tổng hợp bằng Web Audio, 150 bpm ở mức 1 thêm 4 bpm mỗi mức (186 ở mức 10); chỉ bắt đầu sau **Bắt đầu chạy**; `M` tắt cả nhạc và tiếng.

### Mặc định đã chọn

Chủ dự án để trang chọn mặc định (05/12/2026); mọi con số là hằng trong `business/`, đổi sau không đụng hợp đồng khác:

- **Câu 4 đáp án**: đường 4 làn (đường có một làn cho mỗi đáp án), không bỏ 28% bộ câu.
- ***⚠ Điểm liệt*** hiện trên bảng câu hỏi khi bộ luật đang luyện có `criticalFails` (sai câu đó là hết lượt, người học nên biết).
- **Thời gian đọc** `n/15` giây (`n` ký tự của nội dung cộng đáp án), +1,5 giây khi có hình, giữ trong 5–40 giây, ngắn dần theo mức chỉ tới 85%; mức cao khó lên vì đường nhanh tới 1,6 lần và đoạn giữa hai câu ngắn từ 3 xuống 1,5 giây. Ở mức 1: câu biển báo ngắn (72 ký tự, có hình) khoảng 6,3 giây; câu trung vị (212 ký tự) khoảng 14 giây; câu p90 (522 ký tự) khoảng 35 giây; câu dài hơn chạm trần 40 giây. (Bản đầu `2 + n/24` giây trong 4–25 giây, sàn 60%, bị chơi thử chê là đọc không kịp.) Ai cần đọc chậm bật **Chờ tôi đọc xong** (WCAG 2.2.1).
- **Kỷ lục theo module**, chung cho hai bộ luật; mỗi bản đồ, mỗi mức ghép và Sa hình mini có kỷ lục riêng.
- **Hai link vào**: trang module và trang lý thuyết đều trỏ tới **Trò chơi** (`#/m/<id>/play`), không thêm thẻ thứ ba trên trang module.

### Giữ từ bản thử

- **Mọi câu đều chơi được**; **một kiểu câu**: chữ của bộ câu chỉ ở **bảng câu hỏi** HTML, cổng chỉ mang số ([0005](../decisions/0005-official-question-bank.md)).
- **Câu trả lời là một lần luyện lại** (`progress.practise`) ở Chạy Bằng Lái, mọi bản đồ và Thử thách hằng ngày, nên **Câu hay sai**, **Thuộc**, **Phân tích** tự tính.
- **Con số**: 3 mũ; câu đúng 100 × hệ số chuỗi (×2 từ câu thứ 3 liền, ×3 từ câu thứ 6) + thưởng đi sớm tới 50; mức lên sau mỗi 5 câu, tối đa 10.
- **Tạm dừng** khi tab ẩn; **giảm chuyển động**; **không quảng cáo, không thanh hỏi ý** trên mọi trang trò chơi ([0021](../decisions/0021-game-chay-bang-lai.md), [0011](../decisions/0011-adsense-with-consent.md)).
- **Lưu**: một khóa `lms:<id>:game` với khóa con cho mỗi chế độ; bản sao lưu ở **Cá nhân** mang nó, gộp lấy kỷ lục lớn hơn.

**Ontology** (đã thêm vào `docs/agentic/ontology.md`): **Trò chơi**, **Chạy Bằng Lái**, **Bản đồ**, **Hành trình**, **Về đích**, **Cao tốc đêm**, **Lượt chạy**, **Bảng câu hỏi**, **Cổng đáp án**, **Thời gian đọc**, **Đi ngay**, **Chờ tôi đọc xong**, **Mức** (cả mức ghép và mức tốc độ), **Chuỗi đúng**, **Mũ bảo hiểm**, **Hết lượt**, **Vì sao sai?**, **Kỷ lục**, **Thử thách hằng ngày**, **Lượt tính điểm**, **Chuỗi ngày**, **Ảnh thử thách**, **Ghép biển báo**, **Cặp biển báo**, **Lượt lật**, **Sa hình mini**, **Gara**, **Món**, **Điều kiện mở**, **Đang dùng**, **Mới**, **Nhạc nền**, **Âm thanh**; sửa **Luyện lại** và **Thanh hỏi ý quảng cáo**.

## Thay đổi đặc tả

Đã áp vào `docs/agentic/spec.md`:

1. **Kiến trúc**, cây `src/web/`: các tệp trò chơi ở `presentation/` và `business/`.
2. **Trang**, đường dẫn: {phần} **Trò chơi** cho mọi trang trò chơi; {trang} thêm tên các trang đó.
3. **Quảng cáo**: thanh hỏi ý và ô quảng cáo không bao giờ có ở mọi trang **Trò chơi** (dẫn 0021).
4. **Danh mục**, chân trang: không có lúc đang chơi (lượt chạy, ván ghép, lượt lái).
5. **Cá nhân**, **Khôi phục**: cách gộp `lms:<id>:game`.
6. **Trang module**, **Lý thuyết**: link **Trò chơi** tới `#/m/<id>/play`.
7. **Câu hay sai**: gộp câu trả lời ở Chạy Bằng Lái và Thử thách hằng ngày; Ghép biển báo và Sa hình mini không ghi gì.
8. Mục mới **Trò chơi**; mục **Chạy Bằng Lái** mở rộng cho bản đồ, Gara, nhạc; mục mới **Bản đồ**, **Thử thách hằng ngày**, **Ghép biển báo**, **Sa hình mini**, **Gara**, **Nhạc và tiếng của trò chơi**, **Lưu trò chơi** (ngay trước **An toàn**). Đó là hợp đồng để duyệt phần cài đặt; đề xuất này không chép lại.

## Test

- **Unit** (bảng trường hợp, `random` có seed, không đồng hồ, 100%):
  - `game.test.mjs`: như bản thử (`readSeconds` `n/15`, sàn 5, trần 40, +1,5 khi có hình, hệ số mức sàn 0,85; `scrollFactor` tới 1,6, `cruiseSeconds` tới 1,5; `levelOf`, `cruiseSeconds`, `multiplier`; `startRun` câu hay sai trước, cùng seed cùng thứ tự; thử thách đưa vào `order` cố định và lượt giữ đúng thứ tự đó (tham số `order` của `startRun`); `steer` / `choose` (chỉ đánh lái, chọn lại làn đang đứng là đi ngay) / `go` / `tick` / `stopRun`).
  - `game-maps.test.mjs`: bản đồ khớp chương theo tên ngắn, bản đồ không câu bị bỏ, `clearTarget` (20 và 80% của bản đồ nhỏ), Cao tốc đêm mở sau 3 bản đồ về đích, `recordMapRun` giữ kỷ lục và về đích mãi, `readMaps` bỏ giá trị hỏng.
  - `game-daily.test.mjs`: cùng module và ngày cùng 20 câu, ngày khác câu khác; lượt tính điểm ghi lúc bắt đầu với 0 điểm rồi ghi điểm lúc hết, lượt sau không đổi, ngày giữ từ lúc bắt đầu; chuỗi tăng, về 1, về 0; `mergeDaily`.
  - `sign-match.test.mjs`: `signPairs` (lọc câu hỏi ý nghĩa, bỏ đáp án trỏ vào hình, không trùng chữ), `levels`, `deal`, `flip` (mở, đúng cặp, hụt, úp lại), `tick`, `scoreOf`, `record` theo mức.
  - `ride-sim.test.mjs`: bài lái được theo loại sân, xe đi thẳng theo đường mẫu không lỗi, chạm vạch trừ đúng điểm của bộ luật mỗi lần chạm mới, ra ngoài hình và đứng yên là đình chỉ, điểm không dưới 0, góc lái tăng dần khi giữ phím (đổi bên tính lại từ 0), `ridePassed`; trên `../lms-data`, một người lái tự động phản xạ 150 ms qua A1 bài 1 ở mức *Chậm* và bài 3 ở mức *Nhanh* với từ 80 điểm.
  - `game-unlocks.test.mjs`: món sẵn, điều kiện mở, `selection` bỏ món khóa, `pick`, `newlyUnlocked`, `ruleText`.
  - `progress.test.mjs`: `progress.game` giữ từng khóa con, giá trị hỏng về mặc định; `backup.test.mjs`: bản sao lưu mang `lms:<id>:game`, gộp lấy kỷ lục lớn hơn cả hai chiều.
- **E2E / Playwright** (`test/e2e/`): từ trang module và lý thuyết tới **Trò chơi**; mỗi trang trò chơi không có thanh hỏi ý và ô quảng cáo; lượt chạy như bản thử (trả lời ghi `lms:<id>:drill`, hết mũ, điểm liệt, tạm dừng, **Chờ tôi đọc xong**, giảm chuyển động, kỷ lục sau tải lại); một bản đồ chương chỉ ra câu của chương đó; Thử thách hằng ngày: cùng 20 câu sau tải lại, lượt thứ hai không đổi điểm, **Chia sẻ ảnh** mở hộp thoại; Ghép biển báo chơi trọn bằng bàn phím, kỷ lục giữ sau tải lại, `lms:<id>:drill` không đổi; Sa hình mini: giữ phím lái, lỗi được đọc lên, màn hình kết quả; Gara: món khóa không chọn được, chọn món mở đổi **Đang dùng**; nhạc chỉ chạy sau **Bắt đầu chạy** và `M` tắt; axe không lỗi trên mọi màn hình.
- **Mockup** (`/mockup`): `docs/mockup/lms.html` thêm kịch bản cho **Trò chơi**, Chạy Bằng Lái (bắt đầu, đang chạy, dòng nổi *Chuỗi*, bảng câu dài trên điện thoại với *↓ Còn đáp án … bên dưới*, tạm dừng, hết lượt, *Về đích!* với **Bản đồ tiếp**), một bản đồ, Thử thách hằng ngày (chưa chạy, đã chạy), Ghép biển báo (chọn mức, ván, xong), Sa hình mini (đang lái, kết quả), Gara; `ui-reviewer` tới SHIP ở 390/1024/1440 px, tối và sáng.

## Chia việc

| Phần | Đường dẫn | Sau |
|---|---|---|
| Lượt chạy | `business/game.js`, `presentation/game-page.js`, `presentation/game-art.js`, `assets/game.css` | — |
| Bản đồ | `business/game-maps.js` | Lượt chạy |
| Thử thách hằng ngày | `business/game-daily.js`, `presentation/game-daily.js`, `presentation/game-share.js` | Lượt chạy |
| Ghép biển báo | `business/sign-match.js`, `presentation/sign-match-page.js` | — |
| Sa hình mini | `business/ride-sim.js` và trang của nó | — |
| Gara | `business/game-unlocks.js`, `presentation/game-garage.js`, `presentation/game-sprites.js` | Bản đồ, Thử thách |
| Nhạc | `presentation/game-music.js` | — |
| Trò chơi và nối dây | `presentation/play-hub.js`, `presentation/app.js`, `presentation/views.js` (đường dẫn, link), `business/progress.js` (`game()`), `business/backup.js`, `business/consent.js` (`FOCUS_PAGES`), test tương ứng | mọi phần trên |

Mỗi phần mới chỉ thêm tệp; phần nối dây gom các chỗ đụng tệp có sẵn.

## Ngoài phạm vi

- Bảng xếp hạng, so điểm với người khác, chế độ nhiều người (cần máy chủ, trái [0002](../decisions/0002-static-spa.md)).
- Mua bán, tiền ảo, quảng cáo đổi thưởng.
- Xe khác trên đường, đèn giao thông ở lượt chạy (vật trên đường, ổ gà, nón giao thông, can xăng, có từ vòng chơi thử thứ ba).
- Lưu lượt hay ván đang dở; kỷ lục theo bộ luật.
- Sa hình mini cho bài khác ngoài bài 1, 3 (xe mô tô) và bài 6 (ô tô); số, côn, phanh, tốc độ do người học chỉnh; ghi lượt lái vào tiến độ sa hình.
- Đổi thứ tự đáp án trên làn; phóng to hình lúc đang chạy.
- Nhạc khác nhau cho từng bản đồ.

## Câu hỏi mở

- **Thời gian đọc** `n/15` giây (5–40) đã chỉnh sau một lần chơi thử; chỉnh tiếp khi có thêm người chơi trên điện thoại.
- **Ngưỡng Gara** (20 / 50 / 100 / 150 / 300 câu đúng; kỷ lục 10.000 / 20.000 / 30.000; chuỗi 2 / 3 / 7 ngày; 1 / 2 / 5 bản đồ) là ước lượng; xem lại khi có người chơi.
- **Lúc xây (05/12/2026, chủ dự án vắng, trang chọn mặc định):** lượt tính điểm của thử thách hằng ngày tính cả khi bấm **Dừng chạy** (để không dừng sớm tìm điểm tốt hơn); **Ghép biển báo** và **Sa hình mini** không ghi gì vào lần luyện; kỷ lục Ghép biển báo theo mức, bằng điểm thì ván nhanh hơn thắng; thử thách hằng ngày không đổi kỷ lục của chế độ chạy chính; bản đồ **Cao tốc đêm** mở sau khi về đích 3 bản đồ khác; dữ liệu không có chương *Khái niệm* nên **Phố cổ** là bản đồ **Hành trình** (mọi chương). Sau lần chơi thử và vòng duyệt đầu (cùng ngày): chọn đáp án chỉ đánh lái, xe qua vạch khi hết giờ đọc hay **Đi ngay** (chọn lại làn đang đứng cũng là **Đi ngay**); thời gian đọc `n/15` giây (5–40), hệ số mức sàn 0,85, đường `1 + (mức − 1)/15` lần (1,6 ở mức 10), đoạn giữa hai câu `max(1,5; 3 − (mức − 1)/6)` giây; tiêu đề màn hình hết lượt *Về đích!* / *Đã dừng* / *Hết lượt* và nút *Bản đồ tiếp: {tên}* khi lượt đủ mốc về đích; dòng nổi *Chuỗi {n}! ×{hệ số}*; bảng câu hỏi gọn hơn trên điện thoại kèm *↓ Còn đáp án … bên dưới*; Sa hình mini: xe mô tô *Chậm* 1,2 m/s, góc lái tăng dần tới hết cỡ trong 0,6 giây giữ một bên (đổi bên tính lại từ 0), mức chỉ đổi tốc độ (đã thử giới hạn góc lái 60 / 80 / 100% theo mức rồi bỏ: hình số 8 và vạch cản cần 94–98% góc lái hết cỡ, nên mức thấp không lái nổi), điểm không dưới 0, trên màn hình cảm ứng chỉ có dòng hướng dẫn giữ nửa trái, nửa phải, **Dừng lái** về màn hình bắt đầu không có kết quả; thử thách hằng ngày: lượt tính điểm ghi ngay lúc bắt đầu (0 điểm, ghi điểm lúc hết), ngày giữ từ lúc bắt đầu, không có **Chờ tôi đọc xong** (điểm chung, cùng thời gian đọc); Ghép biển báo bỏ vạch kẻ đường và hình nhiều biển, lưới 4 cột trên điện thoại; bản sao lưu ở **Cá nhân** tải được khi chỉ có dữ liệu trò chơi, khôi phục tệp đó ghi *✓ Đã khôi phục dữ liệu trò chơi. Tiến độ đang có được giữ nguyên.*; màn hình hết lượt ghi mỗi món mở khóa một dòng rồi một link **Gara**; tiêu đề màn hình hết lượt nhận focus.
- **Lúc xây, vòng chơi thử thứ ba (06/12/2026, chủ dự án vắng, trang chọn mặc định; vui 7, chỉn chu 8, đích vui 8):** đáp án chọn lần đầu có viền nhấp nháy và *Chạm lần nữa để đi* / *Chọn lại hoặc Space để đi*, đọc *Đã chọn {n}. Chọn lại để đi.*; chạm mặt đường là **Đi ngay** chỉ sau khi đã chọn ở câu đó; hàng trên có *Đích {đúng}/{mốc}* (đủ mốc: *Đích ✓ · đường thưởng*); kết quả đúng, sai thường chỉ ở đầu bảng, dòng nổi chỉ cho chuỗi, lên mức, về đích; ≤360px **Đi ngay** chỉ còn biểu tượng, đầu bảng không xuống dòng, đáp án đã thấy dòng đầu (12px) không tính là khuất; đủ mốc về đích thì vẽ băng cờ ca rô ở cổng của câu đó và mặt đường ngả vàng nhạt (**đường thưởng**); **vật trên đường**: 3 trong 4 đoạn chạy giữa hai câu có một ổ gà, nón giao thông hay can xăng ở làn ngẫu nhiên (ba loại như nhau), từ mức 3 một nửa số đó có thêm vật thứ hai ở làn khác, vật gặp xe ở 75% đoạn chạy, vật cản −50 điểm (không dưới 0) và mất chuỗi (không mất mũ), can xăng +50, không có vật khi bật **Chờ tôi đọc xong**; **Thử thách hằng ngày** không có mũ, luôn chạy đủ 20 câu (sai câu điểm liệt cũng chỉ không được điểm), ghi *Đúng {đúng}/20* ở trang, màn hình hết lượt và ảnh; lượt tính điểm lưu từ câu trả lời đầu tiên (không lưu gì lúc bắt đầu), dừng hay tải lại khi chưa trả lời câu nào thì hôm nay vẫn chưa chạy, *Chưa trả lời câu nào: hôm nay chưa tính điểm.*, nút *Chạy lại* (thêm *(không tính điểm)* khi hôm nay đã tính điểm); ba ô số của màn hình hết lượt thử thách chia đều một hàng; Ghép biển báo kỷ lục mới ghi *★ Kỷ lục mới (trước: {điểm} điểm)*, không lặp dòng kỷ lục; Gara món khóa ghi điều kiện rồi thanh nhỏ và *{đã có}/{cần}* thay cho *…, còn …*; Sa hình mini không đổi.
