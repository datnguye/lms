# Ontology của LMS

Một bộ từ cho đặc tả, code và trang. Giao diện dùng cột Thuật ngữ, code dùng cột Định danh. Từ chưa có ở đây thì chưa phải khái niệm: đề xuất trước (xem `CONTRIBUTING.md`).

## Khái niệm

| Thuật ngữ (giao diện) | Định danh (code) | Định nghĩa |
|---|---|---|
| LMS | — | Sản phẩm: nền tảng học tự host, mỗi môn là một module. |
| Ôn thi bằng lái | — | Tên trang người học thấy (logo, tiêu đề tab) cho bản phát hành luyện thi bằng lái. |
| Danh mục | `catalog`, `#/` | Mọi module hợp lệ, theo `order`. |
| Module | `Module`, `modules/<id>/` | Một môn học: bộ câu hỏi, luật thi, hình, và có thể một mô phỏng. |
| Hạng B | `b` | Module đầu tiên: thi sát hạch bằng lái xe hạng B; phần lý thuyết dùng chung cho xe số sàn và số tự động. |
| Hạng A1 (xe máy) | `a1` | Thi sát hạch bằng lái xe máy hạng A1 (≤125 cm³); bộ 250 câu và cấu trúc đề dùng chung cho hạng A, chỉ khác điểm đạt tới 28/02/2027. |
| Chương | `Chapter` | Một nhóm câu hỏi trong bộ, theo cách bộ chính thức chia. |
| Bộ câu hỏi | `questions.json` | Mọi câu hỏi của module; với `b` là bộ 600 câu chính thức. |
| Câu hỏi | `Question` | Nội dung, 2–4 đáp án, đáp án đúng, có thể kèm hình. |
| Đáp án | `Question.options[i]` | Một lựa chọn của câu hỏi, đánh số từ 1. |
| Đáp án đúng | `Question.answer` | Số thứ tự (từ 1) của đáp án đúng. |
| Câu điểm liệt | `Question.critical` | Câu mà sai thì trượt cả bài, dù đúng bao nhiêu câu. |
| Bộ luật thi | `RuleSet`, `Module.rules[]` | Số câu mỗi đề, thời gian, điểm đạt, cấu trúc đề, kèm văn bản ban hành và ngày hiệu lực. |
| Ngày hiệu lực | `RuleSet.effective` | Ngày bộ luật bắt đầu áp dụng. |
| Đang áp dụng | `currentRuleSet(rules, today)` | Bộ có ngày hiệu lực gần nhất không sau hôm nay; mặc định khi thi. |
| Sắp áp dụng | `upcomingRuleSets(rules, today)`, `selectableRuleSets(rules, today)` | Bộ có ngày hiệu lực sau hôm nay; được báo trước và luyện trước được. |
| Hết hiệu lực | — | Bộ cũ hơn bộ đang áp dụng; chỉ để đọc lại lịch sử. |
| Luyện theo | `selectedRule(m)`, `lms:<id>:pick` | Bộ luật người học chọn để thi thử, nhớ theo module. |
| Cấu trúc đề | `RuleSet.draw` | Các lượt rút: bao nhiêu câu từ chương nào, bao nhiêu câu điểm liệt. |
| Điểm đạt | `RuleSet.passMark` | Số câu đúng tối thiểu để đạt. |
| Thi thử | `#/m/<id>/exam` | Làm một đề có giờ, như thi thật. |
| Đề | `Exam` (`rule`, `ids`, `criticalIds`, `answers`, `flagged`, `current`, `startedAt`, `submitted`) | Một bộ câu rút theo cấu trúc đề của một bộ luật, kèm id bộ luật, câu điểm liệt của đề, đáp án đã chọn, đánh dấu, câu đang xem, giờ bắt đầu, đã nộp chưa. |
| Thi đề mới | `startExam` | Rút một đề mới và bắt đầu tính giờ. |
| Đánh dấu | `Exam.flagged` | Câu người học muốn quay lại; không ảnh hưởng điểm. |
| Danh sách câu | `navGrid` | Lưới mọi câu trong đề, trạng thái từng câu, bấm để nhảy. |
| Nộp bài | `submitExam` | Kết thúc đề và chấm điểm; không sửa được nữa. |
| Hết giờ | `secondsLeft(exam, rule, nowMs) == 0` | Bài tự nộp. |
| Lần thi | `history[i].exam`, `#/m/<id>/h/<startedAt>` | Một bài đã nộp, lưu đủ đề và đáp án để mở lại kết quả và xem lại bài. |
| Kết quả | `Result`, `#/m/<id>/h/<startedAt>` | Đạt hay không đạt, số câu đúng, lý do, các câu sai. |
| Đạt | `Result.passed` | Đúng ≥ điểm đạt và, nếu bộ luật có `criticalFails`, không sai câu điểm liệt nào của đề. |
| Không đạt | `!Result.passed`, `failReason(result)` (`critical`, `score`) | Sai câu điểm liệt, hoặc đúng dưới điểm đạt. |
| Xem lại bài | `#/m/<id>/h/<startedAt>/review` | Từng câu của đề đã nộp với đáp án chọn và đáp án đúng. |
| Ôn tập | `#/m/<id>/study/<chapter>` | Đọc câu hỏi theo chương hoặc theo câu điểm liệt, hiện đáp án khi muốn. |
| Lịch sử thi | `lms:<id>:history` | Các lần thi đã nộp của module trên trình duyệt này, mới nhất trước. |
| Sa hình | `Module.simulator`, `#/m/<id>/sim` | Lái xe 3D trên một sân sát hạch dựng lại, chấm và đọc khẩu lệnh như thiết bị chấm tự động. |
| Sơ đồ sân | `courseMap` | Hình 2D toàn sân, số bài trên sơ đồ, chiều đi. |
| Vòng mẫu tự động | `autopilot`, `#sim-demo` | Xe tự lái trọn 11 bài với từng thao tác giải thích; không chấm, không tính lượt lái. |
| Bước mẫu | `autoScript()` | Một thao tác của vòng mẫu kèm câu giải thích. |
| Vòng hướng dẫn phím | `mode: "tutorial"`, `#sim-tutorial` | 13–14 bước (theo hộp số) tập phím trên đoạn thẳng, không chấm, không tính lượt lái. |
| Âm thanh máy chấm | `createSound()` (`presentation/sound.js`), phím `M` | Khẩu lệnh, chuông, tiếng tút và còi hú như máy chấm thật. |
| Giọng đọc thu sẵn, Danh mục tệp khẩu lệnh | `voice/<mục>.mp3` | Tệp giọng người thật cho từng câu: welcome, start, next-2…11, fault-<khóa câu>, pass, fail. |
| Khóa câu | `voice.clips` | Tên một câu lỗi máy đọc; nhiều lỗi có thể dùng chung một khóa câu. |
| Khẩu lệnh | `simulator.voice` | Câu máy chấm đọc: chào, *Bắt đầu thi.*, *Bài thi tiếp theo, bài thi …*, tên lỗi, kết quả. |
| Chuông | `chime` | Hai nốt *tính tong*: 5 m sau vạch xuất phát, biển tăng số bài 10. |
| Tiếng tút | `tut` | Dừng hay ghép xe được chấp nhận; hết tình huống nguy hiểm. |
| Còi hú | `siren` | Báo tình huống nguy hiểm; trang cho kêu 5 giây. |
| Làm lại hướng dẫn | `#tut-again` | Bắt đầu lại vòng hướng dẫn phím từ bước 1. |
| Trợ lực lái | `selfCentre()` | Vô lăng nhẹ tay và tự trả về giữa khi buông lúc xe chạy. |
| Giữ côn | `clutchLock`, `#clutch-lock` | Khóa côn ở độ sâu đang đạp trên màn hình chạm. |
| Khẩu lệnh máy chấm (danh sách) | `voiceClips()` | Mục trên trang Sa hình để nghe thử mọi câu và tiếng của máy. |
| Cách lái bằng tay | `keysDialog()` trên màn hình chạm | Hướng dẫn điều khiển chạm thay cho bảng phím. |
| Vô lăng | `steer`, `turnsText()` | Số vòng đã đánh lái (tối đa 1,5 vòng mỗi bên), hiện ở ô đồng hồ, vô lăng buồng lái (Trong xe) và vô lăng nổi (Sau xe, Trên cao). |
| Côn | `clutch` (0–1) | Bàn đạp côn số sàn có độ sâu; **Nửa côn** là vùng xe bắt đầu bò. |
| Nửa côn | `clutch` ≈ 0,2–0,75 | Vùng côn bắt dần, nhả qua đó từ từ thì xe bò không chết máy. |
| Lái trên điện thoại | `.tc`, `touchControls()` | Bố cục trang Lái cho màn hình cảm ứng: toàn màn hình, ưu tiên màn hình ngang. |
| Vô lăng chạm | `#tc-wheel` | Vô lăng xoay bằng ngón tay, ±1,5 vòng; buông thì xe đứng giữ nguyên, xe chạy tự trả về giữa. |
| Bàn đạp: Côn, Phanh, Ga | `.tc-pedal`, `data-pedal` (`clutch`, `brake`, `gas`) | Bàn đạp chạm có độ sâu. |
| Cần số chạm | `.tc-gate` | Cổng chữ H (số sàn) hoặc P R N D (số tự động). |
| Xoay ngang điện thoại để lái | `.rotate-hint` | Gợi ý khi vào trang Lái ở màn hình dọc. |
| Toàn màn hình | `#go-full` | Mở trang Lái toàn màn hình và khóa xoay ngang khi được. |
| Bó vỉa | `kerbHit()` | Mép đường cao, là vật cản; va nhanh là *Lên vỉa hè*. |
| Sân sát hạch | `course.json`, `Course` | Hình học của sân (mét): làn, bó vỉa, vùng và vạch của từng bài, vị trí tình huống nguy hiểm, xe sát hạch. |
| Chuồng, Chuồng thi | `Exercise.bays`, `Exercise.examBay` | Một ô đỗ của bài ghép xe; chuồng thi là ô có cảm biến được chấm. |
| Nơi đỗ | `Exercise.bays` | Các chuồng của bài 7, 8, bên phải làn theo chiều xe chạy; chuồng thi là `examBay`. |
| Khu ghép xe | `Exercise.zone` | Vùng của bài ghép xe (khu ghép dọc cùng các chuồng của nó, hay cả hốc ghép ngang) để xét *cả thân xe trong khu ghép*. |
| Khu ghép dọc | `Exercise.backup` (bài 7) | Làn cụt có bó vỉa, tách khỏi đường chính, các chuồng ghép dọc mở ra bên phải; xe rẽ vào qua vạch vàng, ra qua vạch kết thúc bài. |
| Vạch vàng | `Exercise.lines.start` | Vạch vàng ngang đường ở chỗ vào bài (2, 3, 5 tới 9); bánh trước qua vạch là vào bài, có tiếng *tính tong*. Theo các sân miền Nam, không có trong QCVN. |
| Vạch vàng trong chuồng | `Exercise.lines.park` | Vạch vàng ngang trong chuồng ghép; bánh sau lùi qua vạch, xe song song và cả thân trong chuồng thì có tiếng tút. |
| Ống hơi | `Exercise.tubes` | Ống cao su đen sát mép trong chuồng và hốc ghép, là ranh giới bị chấm; cán ống hơi là *Đè vạch*. |
| Đường hai làn | `Lane.laneCount` | Đường nối các bài: hai làn cùng chiều, vạch phân làn đứt nét; xe thi đi làn phải. |
| Đường chính | `Course.branches` | Đoạn đường hai làn không nằm trên tuyến thi, như đoạn chạy ngoài khu ghép dọc; đi theo nó là bỏ bài. |
| Góc cua | `CORNERS`, `Course.lanes` | Cung nối các bài; Thông tư 108 đòi xi nhan khi rẽ ở đây. |
| Giới hạn thời gian của bài | `limitSeconds` | 2 phút ở bài 4, 6, 7, 8, 10 (đếm trong vùng bài), 20 giây ở bài 1 và 5, 30 giây ở bài 3. |
| Vạch cuối ngã tư | `Exercise.lines.exit` (bài 5) | Vạch phía bên kia ngã tư; bài 5 tính 20 và 30 giây từ đèn xanh tới lúc mũi xe qua vạch này. |
| Đèn khẩn cấp | `hazardOn`, `[data-sig="hazard"]`, phím `H` | Nút bật tín hiệu nguy hiểm trên xe (văn bản gọi *tín hiệu nguy hiểm*). |
| Đèn trên xe | `redBeacon`, `yellowBeacon` | Đèn vàng và đỏ trên nóc xe, nhấp nháy khi có tình huống nguy hiểm. |
| Lỗi chung riêng của Thông tư 108 | `SimRuleSet.extra` | Xi nhan khi rẽ, chuyển làn ngoài khu vực bài; dừng xe sai chỗ ngoài khu vực bài. |
| Khoảng lùi | `Exercise.backup` | Khoảng `Ed` để quay đầu xe khi ghép dọc. |
| Biển báo | `Course.signs` (`{ no, kind, x, y }`) | Biển theo bài đặt bên phải đường, theo QCVN 15:2026 2.1.15.x. |
| Sân mẫu | `Course.note` | Sân dựng theo công thức QCVN 15:2026, không phải sơ đồ của một trung tâm cụ thể. |
| Xe sát hạch | `Course.car` | Kích thước xe mà sân được tính theo: dài, rộng, chiều dài cơ sở, vết bánh, lốp, bán kính quay vòng, và số xe (`number`) sơn trên capo và đọc trong câu chào. |
| Bộ luật sa hình | `SimRuleSet`, `Module.simulator.rules[]` | Thời gian, điểm khởi đầu, điểm đạt, giới hạn tốc độ, bài và lỗi theo một văn bản, có ngày hiệu lực; cùng `id` với bộ luật thi cùng văn bản. |
| Bài sát hạch | `Exercise` | Một trong 11 bài hạng B, theo số thứ tự chính thức (`no`). |
| Lỗi | `Fault` (`id`, `text`, `points`, `every`, `limit`, `exempt`) | Điều thiết bị chấm (định nghĩa trong bộ luật): bao nhiêu điểm bị trừ, mỗi lần hay mỗi khoảng thời gian, hoặc đình chỉ. |
| Lỗi chung | `SimRuleSet.general` | Lỗi chấm ở mọi nơi trên sân: chết máy, vòng tua, quá tốc độ, quá thời gian, lên vỉa hè, không đúng trình tự bài, tình huống nguy hiểm (và từ Thông tư 108: xi nhan, dừng sai vị trí). |
| Lỗi trong lần lái | `Penalty` (`exercise`, `fault`, `points`, `atMs`, `x`, `y`) | Một lần mắc một lỗi: bài nào, lỗi nào, trừ bao nhiêu, lúc nào, ở đâu trên sân. |
| Trừ điểm | `Fault.points` | Số điểm lỗi lấy đi khỏi điểm còn lại. |
| Đình chỉ | `Fault.points === null` | Lỗi dừng lần lái ngay và không đạt (văn bản: *đình chỉ sát hạch*). |
| Không chấm | `SimRuleSet.automatic` | Bài chạy qua mà không chấm, với lý do; hiện có bài 10 với xe số tự động. |
| Tình huống nguy hiểm | `Course.hazards`, `hazard` | Còi hú và đèn trên xe bật ngẫu nhiên ngoài vùng các bài: phanh dừng trong 3 giây, bật đèn khẩn cấp trong 5 giây, nghe tút thì tắt rồi mới đi tiếp. |
| Hộp số | `gearbox`, `lms:<id>:gearbox` | **Số sàn** (`manual`: côn, 1–5, N, R) hoặc **Số tự động** (`automatic`: P, R, N, D); chọn trước mỗi lần lái. |
| Thi sa hình | `mode: "exam"` | Lái liên hoàn 11 bài trong thời gian của bộ luật, có một tình huống nguy hiểm. |
| Luyện từng bài | `mode: "exercise"` | Lái một bài, xe đặt ngay trước bài; chỉ chấm bài đó và lỗi chung. |
| Lái | `#/m/<id>/sim/drive` | Trang đang lái: sân, xe, đồng hồ thiết bị, lỗi. |
| Đồng hồ thiết bị | `hud` | Điểm còn lại, bài đang làm, thời gian, tốc độ, số, vô lăng, côn, vòng tua, đèn báo. |
| Đường bánh trước, Đường bánh sau | `guidePath()` | Đường bốn bánh sẽ đi trong 7 m tới theo góc lái, ở góc nhìn Trên cao. |
| Khoảng cách tới vạch | `gapText()` | Dòng ở góc nhìn Trên cao: bánh trái, bánh phải tới vạch (cm), mũi xe tới vạch dừng (m). |
| Góc nhìn | `camera` (`chase`, `cabin`, `top`) | Camera của trang Lái: **Sau xe**, **Trong xe**, **Trên cao**. |
| Sơ đồ nhỏ | `minimap` | Toàn sân thu nhỏ ở góc trang lái, chấm vị trí xe. |
| Lần lái | `drives[i]`, `#/m/<id>/sim/h/<startedAt>` | Một lần lái xe trên sân, từ **Bắt đầu** tới khi kết thúc: chế độ, bài, hộp số, bộ luật, các lỗi, điểm, lý do. Bắt đầu một lần lái tốn một **lượt lái**. |
| Kết quả sa hình | `DriveResult` | Đạt hay không đạt, điểm còn lại, lý do, lỗi theo bài. |
| Không hoàn thành | `DriveResult.reason === "unfinished"` | Lần lái bị bỏ, rời trang hay tải lại trước vạch kết thúc. |
| Lịch sử sa hình | `lms:<id>:drives` | Các lần lái của module trên trình duyệt này, mới nhất trước. |
| Quảng cáo | `config.ads`, `adSlotsFor(route, ads)` | Ô quảng cáo Google AdSense có nhãn *Quảng cáo*, chỉ ở danh mục, trang module, kết quả, ôn tập, trang Sa hình, kết quả sa hình. |
| Thanh hỏi ý quảng cáo | `consentBar()` | Dải ngay dưới đầu trang hỏi người học chọn trước khi có quảng cáo; không hiện ở trang thi, xem lại bài, Lái, Đăng nhập, Tài khoản. |
| Đồng ý quảng cáo phù hợp với tôi | `lms:consent` = `{ choice: "personalized", at }` | Cho phép quảng cáo cá nhân hóa. |
| Chỉ quảng cáo thông thường | `lms:consent` = `{ choice: "standard", at }` | Quảng cáo không cá nhân hóa. |
| Không hiện quảng cáo | `lms:consent` = `{ choice: "none", at }` | Không tải gì của Google (đổi sang lựa chọn này thì tải lại trang). |
| Cài đặt quảng cáo | `button#ads-settings` | Mở lại thanh hỏi ý để đổi lựa chọn. |
| Quyền riêng tư | `#/privacy` | Trang nói rõ dữ liệu nào ở đâu và ai nhận. |
| Tài khoản | `createAccount()`, `#/account` | Danh tính người học bằng số điện thoại, chỉ để lái sa hình. |
| Đăng nhập | `#/login` | Nhập số điện thoại, đồng ý lưu số, nhận và nhập mã OTP. |
| Mã OTP | `verify(code)` | Mã 6 số Firebase gửi qua SMS. |
| Đăng xuất | `signOut()` | Kết thúc phiên trên trình duyệt này. |
| Xóa tài khoản | `remove()` | Xóa số điện thoại, các lượt lái đã dùng và gói Pro trên máy chủ; đòi mã OTP mới khi phiên đã cũ. |
| Bản nhớ tài khoản | `lms:account` (`{ phone, proUntil }`) | Bản sao trong trình duyệt để đầu trang hiện trạng thái đăng nhập mà không nạp Firebase. |
| Đồng ý lưu số điện thoại | `lms:phone-consent` | Thời điểm người học đánh dấu đồng ý ở trang Đăng nhập. |
| Lượt lái | `claimDrive()`, `claims/{uid}_{YYYY-MM-DD}` | Quyền bắt đầu một lần lái **Thi sa hình** hoặc **Luyện từng bài**; tài khoản miễn phí có 1 lượt mỗi ngày theo giờ Việt Nam. |
| Gói Pro | `users/{uid}.proUntil` | Lái không giới hạn tới `proUntil`; trả một lần, 6 tháng, không tự gia hạn. |
| Trạng thái lượt | `quotaState()` (`guest`, `free`, `used`, `pro`) | Chưa đăng nhập, còn lượt, đã dùng lượt hôm nay, hoặc Pro. |
| Vào sa hình | `a[href$="/sim"]` | Nút ở trang module mở trang Sa hình. |
| Luyện bài này | `#sim-exercise` | Bắt đầu một lần lái **Luyện từng bài** với bài đang chọn. |
| Bắt đầu | `#drive-go` | Phát tín hiệu xuất phát; đồng hồ chạy. |
| Tạm dừng | `pause` | Dừng đồng hồ và xe; **Lái tiếp** hoặc **Bỏ lần lái này**. |
| Có tạm dừng | `DriveResult.paused` | Ghi trên kết quả lần **Thi sa hình** đã tạm dừng, vì thi thật không có tạm dừng. |
| Lái lại | `#sim-again` | Bắt đầu lần lái mới cùng chế độ, cùng bài (tốn một lượt lái). |
| Chia sẻ ảnh kết quả | `shareCard()`, `#share-result`; **Tải ảnh** `#share-download`; **Chia sẻ ảnh** `#share-native` | Ảnh vuông kết quả thi lý thuyết hoặc lần lái sa hình (in địa chỉ trang, không câu hỏi) để tải về hay chia sẻ qua bảng chia sẻ của máy. |
| Kịch bản mockup | `?scenario=` | Trạng thái dựng sẵn của mockup để xem và chụp màn hình. |

## Thuật ngữ đã bỏ

Từ đã rời bộ từ vựng. `check` giữ chúng khỏi `src/` và `docs/mockup/`.

| Thuật ngữ đã bỏ | Dùng thay |
|---|---|
| hạng B2 | Hạng B |
| hạng B1 | Hạng B |
| Hạng B số sàn | Hạng B (lý thuyết chung cho số sàn và số tự động) |
