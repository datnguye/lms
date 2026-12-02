# Ontology của LMS

Một bộ từ cho đặc tả, code và trang. Giao diện dùng cột Thuật ngữ, code dùng cột Định danh. Từ chưa có ở đây thì chưa phải khái niệm: đề xuất trước (xem `CONTRIBUTING.md`).

## Khái niệm

| Thuật ngữ (giao diện) | Định danh (code) | Định nghĩa |
|---|---|---|
| LMS | — | Sản phẩm: nền tảng học tự host, mỗi môn là một module. |
| Ôn thi bằng lái | — | Tên trang người học thấy (logo, tiêu đề tab) cho bản phát hành luyện thi bằng lái. |
| Danh mục | `catalog`, `#/` | Mọi module hợp lệ, theo `order`. |
| Module | `Module`, `modules/<id>/` | Một môn học: bộ câu hỏi, luật thi, hình, và có thể phần sa hình. |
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
| Thời gian đã làm | `timeTaken(rule, startedAt, at)` | Giây từ lúc bắt đầu tới lúc nộp một lần thi, không quá thời gian của bộ luật; hiện là *Làm trong mm:ss*. |
| Kết quả | `Result`, `#/m/<id>/h/<startedAt>` | Đạt hay không đạt, số câu đúng, lý do, các câu sai. |
| Đạt | `Result.passed` | Đúng ≥ điểm đạt và, nếu bộ luật có `criticalFails`, không sai câu điểm liệt nào của đề. |
| Không đạt | `!Result.passed`, `failReason(result)` (`critical`, `score`) | Sai câu điểm liệt, hoặc đúng dưới điểm đạt. |
| Xem lại bài | `#/m/<id>/h/<startedAt>/review` | Từng câu của đề đã nộp với đáp án chọn và đáp án đúng. |
| Ôn tập | `#/m/<id>/study/<chapter>` | Đọc câu hỏi theo chương hoặc theo câu điểm liệt, hiện đáp án khi muốn. |
| Lịch sử thi | `lms:<id>:history` | Các lần thi đã nộp của module trên trình duyệt này, mới nhất trước. |
| Xem thêm lần thi | `#history-more`, `HISTORY_PAGE` | Nút dưới **Lịch sử thi** hiện thêm 10 lần thi cũ hơn; chỉ trong lúc ở trang module. |
| Câu hay sai | `weakReport()`, `#/m/<id>/weak` | Câu người học từng sai (chọn sai hoặc bỏ trống) trong thi thử mà chưa thuộc, xếp theo số lần sai. |
| Thuộc | `mastered` | Một câu có 2 lần trả lời gần nhất (thi hay luyện) đều đúng; rời khỏi **Câu hay sai**. |
| Luyện lại | `practise()`, `lms:<id>:drill` | Bấm đáp án cho một câu ở **Câu hay sai**; lần trả lời được lưu và tính vào **Thuộc**. |
| Sai theo chương | `chapters` | Bảng lần làm, lần sai, tỉ lệ sai của mỗi chương và câu điểm liệt, từ lịch sử thi và lần luyện. |
| Sa hình | `Module.simulator`, `#/m/<id>/sim` | Sân sát hạch dựng lại 3D, các bài và bảng lỗi, và lần thi tự động để xem; người học không lái trên trang. |
| Sơ đồ sân | `courseMap`, `courseSvg()` (`presentation/course-map.js`), `services.sim.roads()`, `.ex-pin` | Hình 2D toàn sân, số bài trên sơ đồ, chiều đi. |
| Xem thi sa hình tự động | `autopilot`, `Course.autopilot`, `services.sim.plan()`, `startRun()` / `advance()` (`business/autopilot.js`), `#sim-demo` | Nút trên trang Sa hình và lần thi tự động nó mở: xe tự thi trọn 11 bài với từng thao tác giải thích và thẻ hướng dẫn từng bài; người học chỉ xem. |
| Thi sa hình tự động | `#/m/<id>/sim/drive`, `startDrive()` / `playDrive()` / `driveClock()` (`business/drive.js`), `driveView()` (`presentation/drive-page.js`), `createView()` (`presentation/drive-3d.js`) | Trang chiếm trọn cửa sổ nơi xe tự thi: đồng hồ thiết bị, sân 3D (hoặc 2D), khung bước mẫu. |
| Luyện cảm biến thực tế | (dòng nhắc trên trang Sa hình) | Lời khuyên tập lái trên xe gắn cảm biến thật ở sân tập; trang không thay giờ tập đó. |
| Thẻ hướng dẫn bài | `guideCard()`, `services.sim.guide()`, `Exercise.guide` (cách làm, trong `course.json`) | Thẻ trong khung thi tự động: tên bài, giới hạn thời gian, ba bước cách làm và lỗi hay gặp của bài sắp làm hoặc đang làm. |
| Điểm chuẩn | `step.mark`, `#mark-2d` | Chỗ người lái căn để đánh lái hay dừng (vạch vàng, mép vệt, góc vuông, vạch cuối chuồng); hiện bằng cọc vàng nhấp nháy trên sân 3D. |
| Bàn đạp nổi | `pedalPanel()` | Ba cột Côn, Phanh, Ga cùng số và đèn phanh tay dưới vô lăng nổi, sáng khi đang đạp. |
| Bước mẫu | `Course.autopilot.steps`, `buildPlan()` | Một thao tác của lần thi tự động kèm câu giải thích. |
| Giờ của bài | `step.clock` (`start`, `stop`), `enteredAt`, `driveClock().exerciseLeft` | Thời gian còn của bài có giới hạn (*bài còn 0:20*), tính từ lúc vào bài hay từ bước `start` (bài 3 từ lúc dừng trên dốc, bài 5 từ lúc đèn xanh). |
| Âm thanh máy chấm | `createSound()` (`presentation/sound.js`), `createVoiceQueue()` (`business/voice-queue.js`), phím `M` | Khẩu lệnh, chuông, tiếng tút và còi hú như máy chấm thật. |
| Giọng đọc thu sẵn, Danh mục tệp khẩu lệnh | `voice/<mục>.mp3`, `voiceCatalogue()`, `services.sim.voice()` | Tệp MP3 cho từng câu (tổng hợp bằng Piper, giọng vi_VN vais1000): welcome, start, next-2…11, fault-<khóa câu>, pass, fail. |
| Khóa câu | `voice.clips`, `voice.single` | Tên một câu lỗi máy đọc; nhiều lỗi có thể dùng chung một khóa câu. |
| Khẩu lệnh | `simulator.voice` | Câu máy chấm đọc: chào, *Bắt đầu thi.*, *Bài thi tiếp theo, bài thi …*, tên lỗi, kết quả. |
| Chuông | `chime` | Hai nốt *tính tong*: bánh trước qua vạch vàng vào bài, 5 m sau vạch xuất phát, biển tăng số bài 10. |
| Tiếng tút | `tut` | Dừng hay ghép xe được chấp nhận; hết tình huống nguy hiểm. |
| Còi hú | `siren`, `SIREN_SECONDS`, `DriveState.sirenLeft` | Báo tình huống nguy hiểm; trang cho kêu 5 giây thật; bước sau chờ còi dứt. |
| Khẩu lệnh máy chấm (danh sách) | `voiceList()`, `[data-play]` | Mục trên trang Sa hình để nghe thử mọi câu và tiếng của máy. |
| Vô lăng | `steer`, `turnsText(car, steer)`, `wheelDeg(car, steer)` | Số vòng đã đánh lái (tối đa 1,5 vòng mỗi bên), hiện ở ô đồng hồ, vô lăng buồng lái (Trong xe) và vô lăng nổi (Sau xe, Trên cao). |
| Côn | `clutch` (0–1) | Bàn đạp côn số sàn có độ sâu; **Nửa côn** là vùng xe bắt đầu bò. |
| Nửa côn | `clutch` ≈ 0,2–0,75 | Vùng côn bắt dần, nhả qua đó từ từ thì xe bò không chết máy. |
| Bó vỉa | (ngay ngoài vạch giới hạn của `Course.route` và quanh `Exercise.bays`, `Exercise.pockets`) | Mép đường cao sơn đỏ trắng; bánh xe vượt qua là *Lên vỉa hè* (đình chỉ). |
| Sân sát hạch | `course.json`, `Course`, `business/course.js` | Hình học của sân (mét): làn, bó vỉa, vùng và vạch của từng bài, vị trí tình huống nguy hiểm, xe sát hạch. |
| Chuồng, Chuồng thi | `Exercise.bays`, `Exercise.examBay` | Một ô đỗ của bài ghép xe; chuồng thi là ô có cảm biến được chấm. |
| Nơi đỗ | `Exercise.bays` | Các chuồng của bài 7, 8, bên phải làn theo chiều xe chạy; chuồng thi là `examBay`. |
| Khu ghép xe | `Exercise.zone` | Vùng của bài ghép xe (khu ghép dọc cùng các chuồng của nó, hay cả hốc ghép ngang) để xét *cả thân xe trong khu ghép*. |
| Khu ghép dọc | `Exercise.backup` (bài 7) | Khu đầu tiên trên đường gom: khoảng sân rộng có bó vỉa, các chuồng ghép dọc mở ra bên phải; xe vào qua vạch vàng, ra qua vạch kết thúc bài. |
| Khu ghép ngang | `Exercise.pockets` (bài 8) | Khu thứ hai trên đường gom, các hốc ghép ngang bên phải làn; xe vào qua vạch vàng. |
| Đường gom | `Course.route` (đoạn bài 7–8) | Đường một làn tách khỏi đường chính bằng dải cỏ, chạy sát chuồng, chứa khu ghép dọc và khu ghép ngang. |
| Vạch vàng | `Exercise.lines.start`, `Exercise.yellow` | Vạch vàng ngang đường ở chỗ vào bài (2, 3, 5 tới 9); bánh trước qua vạch là vào bài, có tiếng *tính tong*. Theo các sân miền Nam, không có trong QCVN. |
| Vạch vàng trong chuồng | `Exercise.lines.park` | Vạch vàng ngang trong chuồng ghép; bánh sau lùi qua vạch, xe song song và cả thân trong chuồng thì có tiếng tút. |
| Ống hơi | `Exercise.tubes` | Ống cao su đen sát mép trong chuồng và hốc ghép, là ranh giới bị chấm; cán ống hơi là *Đè vạch*. |
| Đường hai làn | `Course.lanes.twoLane` | Đường nối các bài: hai làn cùng chiều, vạch phân làn đứt nét; xe thi đi làn phải. |
| Đường chính | `Course.branches` | Đoạn đường hai làn không nằm trên tuyến thi, như đoạn chạy ngoài đường gom; đi theo nó là bỏ bài. |
| Góc cua | cung trong `Course.route`, `autopilot.fillet` | Cung nối các bài; Thông tư 108 đòi xi nhan khi rẽ ở đây. |
| Giới hạn thời gian của bài | `limitSeconds` | 2 phút ở bài 4, 6, 7, 8, 10 (đếm trong vùng bài), 20 giây ở bài 1 và 5, 30 giây ở bài 3. |
| Vạch cuối ngã tư | `Exercise.lines.exit` (bài 5) | Vạch phía bên kia ngã tư; bài 5 tính 20 và 30 giây từ đèn xanh tới lúc mũi xe qua vạch này. |
| Đèn khẩn cấp | `hazardOn` | Nút bật tín hiệu nguy hiểm trên xe (văn bản gọi *tín hiệu nguy hiểm*). |
| Đèn trên xe | `parts.red`, `parts.yellow` (`presentation/drive-3d.js`) | Đèn vàng và đỏ trên nóc xe, nhấp nháy khi có tình huống nguy hiểm. |
| Lỗi chung riêng của Thông tư 108 | `SimRuleSet.extra` | Xi nhan khi rẽ, chuyển làn ngoài khu vực bài; dừng xe sai chỗ ngoài khu vực bài. |
| Khoảng lùi | `Exercise.backup` | Khoảng `Ed` để quay đầu xe khi ghép dọc. |
| Biển báo | `Course.signs` (`{ no, kind, x, y }`) | Biển theo bài đặt bên phải đường, theo QCVN 15:2026 2.1.15.x. |
| Tim đường | `Course.route` | Đường giữa làn phải của tuyến thi, một path SVG khép thành vòng theo chiều đi. |
| Vùng mở | `Course.open` | Khu ghép dọc, chuồng, hốc ghép ngang, lòng ngã tư: nơi bánh xe không có vạch giới hạn để đo. |
| Vạch vào bài | `Exercise.lines.start` | Vạch ngang đường ở đầu bài; bánh trước qua là vào bài. Sơn vàng ở bài 2, 3, 5 tới 9; vạch cảm biến ẩn ở bài 4, 10. |
| Vạch dừng | `Exercise.lines.stop` | Vạch trắng 0,2 m mà mũi xe phải dừng trước, cách không quá khoảng dừng của bộ luật. |
| Vệt bánh xe | `Exercise.lines.track` | Hai vạch dọc bên phải làn ở bài 4; bánh trước và bánh sau bên phải lăn giữa chúng. |
| Đường đi của lần thi tự động | `buildPath()`, `Course.autopilot.segments` | Các tư thế xe cách nhau 0,2 m: theo tim đường, đường thẳng, hoặc quỹ đạo tìm trước. |
| Quỹ đạo tìm trước | `Course.autopilot.trajectories` | Tư thế và góc lái tìm trước trên mô hình xe cho các đoạn khó (bài 4, 6, vào và ra chuồng thi). |
| Sân mẫu | `Course.note` | Sân dựng theo công thức QCVN 15:2026, không phải sơ đồ của một trung tâm cụ thể. |
| Xe sát hạch | `Course.car` | Kích thước xe mà sân được tính theo: dài, rộng, chiều dài cơ sở, vết bánh, lốp, bán kính quay vòng, và số xe (`number`) sơn trên capo và đọc trong câu chào. |
| Bộ luật sa hình | `SimRuleSet`, `Module.simulator.rules[]` | Thời gian, điểm khởi đầu, điểm đạt, giới hạn tốc độ, bài và lỗi theo một văn bản, có ngày hiệu lực; cùng `id` với bộ luật thi cùng văn bản. |
| Bài sát hạch | `Exercise` | Một trong 11 bài hạng B, theo số thứ tự chính thức (`no`). |
| Lỗi | `Fault` (`id`, `text`, `points`, `every`, `limit`, `exempt`) | Điều thiết bị chấm (định nghĩa trong bộ luật): bao nhiêu điểm bị trừ, mỗi lần hay mỗi khoảng thời gian, hoặc đình chỉ. |
| Lỗi chung | `SimRuleSet.general` | Lỗi chấm ở mọi nơi trên sân: chết máy, vòng tua, quá tốc độ, quá thời gian, lên vỉa hè, không đúng trình tự bài, tình huống nguy hiểm (và từ Thông tư 108: xi nhan, dừng sai vị trí). |
| Trừ điểm | `Fault.points` | Số điểm lỗi lấy đi khỏi điểm còn lại. |
| Đình chỉ | `Fault.points === null` | Lỗi dừng bài thi ngay và không đạt (văn bản: *đình chỉ sát hạch*). |
| Không chấm | `SimRuleSet.automatic` | Bài chạy qua mà không chấm, với lý do; hiện có bài 10 với xe số tự động. |
| Tình huống nguy hiểm | `Course.hazards`, `hazard` | Còi hú và đèn trên xe bật ngẫu nhiên ngoài vùng các bài: phanh dừng trong 3 giây, bật đèn khẩn cấp trong 5 giây, nghe tút thì tắt rồi mới đi tiếp. |
| Hộp số | `gearbox`, `progress.gearbox()`, `lms:<id>:gearbox` | **Số sàn** (`manual`: côn, 1–5, N, R) hoặc **Số tự động** (`automatic`: P, R, N, D); chọn cho lần thi tự động. |
| Đồng hồ thiết bị | `.hud`, `hudHtml()`, `patchHud()` | Điểm còn lại, bài đang làm, thời gian, tốc độ, số, vô lăng, côn, vòng tua, đèn báo. |
| Đường bánh trước, Đường bánh sau | `wheelPaths()`, `services.sim.wheelPaths()` | Đường bốn bánh sẽ đi trong 7 m tới theo góc lái, ở góc nhìn Trên cao. |
| Khoảng cách tới vạch | `#gaps`, `wheelGaps()`, `stopGap()`, `services.sim.gaps()` / `stopGap()` | Dòng ở góc nhìn Trên cao: bánh trái, bánh phải tới vạch (cm), mũi xe tới vạch dừng (m). |
| Góc nhìn | `cam` (`chase`, `cabin`, `top`), `[data-cam]` | Camera của trang Thi sa hình tự động: **Sau xe**, **Trong xe**, **Trên cao**. |
| Sơ đồ nhỏ | `.minimap`, `#mm-car` | Toàn sân thu nhỏ ở góc trang thi tự động, chấm vị trí xe. |
| Tốc độ ×1, Tốc độ ×2 | `DriveState.speed`, `#demo-speed` | Lần thi tự động chạy bình thường hay nhanh gấp đôi; máy đọc ×1,1 hay ×1,5. |
| Máy vừa đọc | `DriveState.heard`, `.heard` | Dòng chữ nghiêng có biểu tượng loa trên câu giải thích: câu máy chấm đọc gần nhất. |
| Dòng chữ trên sân | `DriveState.toast`, `#drive-toast` | Chữ của mỗi tiếng (tút, tính tong, *Bài thi tiếp theo…*) hiện 4 giây trên sân. |
| Xem lại | `#demo-again` | Chạy lại lần thi tự động từ đầu, sau khi xe đã thi trọn 11 bài. |
| Quảng cáo | `config.ads`, `adSlot(page, ads, choice)`, `SLOT_PAGES` | Ô quảng cáo Google AdSense có nhãn *Quảng cáo*, chỉ ở trang module, ôn tập, trang Sa hình. |
| Thanh hỏi ý quảng cáo | `consentBar()` | Dải ngay dưới đầu trang hỏi người học chọn trước khi có quảng cáo; không hiện ở trang thi, xem lại bài, Thi sa hình tự động. |
| Đồng ý quảng cáo phù hợp với tôi | `lms:consent` = `{ choice: "personalized", at }` | Cho phép quảng cáo cá nhân hóa. |
| Chỉ quảng cáo thông thường | `lms:consent` = `{ choice: "standard", at }` | Quảng cáo không cá nhân hóa. |
| Không hiện quảng cáo | `lms:consent` = `{ choice: "none", at }` | Không tải gì của Google (đổi sang lựa chọn này thì tải lại trang). |
| Cài đặt quảng cáo | `button#ads-settings` | Mở lại thanh hỏi ý để đổi lựa chọn. |
| Quyền riêng tư | `#/privacy` | Trang nói rõ dữ liệu nào ở đâu và ai nhận. |
| Vào sa hình | `a[href$="/sim"]` | Nút ở trang module mở trang Sa hình. |
| Tạm dừng | `pause()`, `#drive-pause`, `#dlg-resume`, `#dlg-drive-exit` | Dừng lần thi tự động; **Xem tiếp** hoặc **Về sa hình**. |
| Chia sẻ ảnh kết quả | `shareCard()`, `#share-result`; **Tải ảnh** `#share-download`; **Chia sẻ ảnh** `#share-native` | Ảnh vuông kết quả thi lý thuyết (in địa chỉ trang, không câu hỏi) để tải về hay chia sẻ qua bảng chia sẻ của máy. |
| Kịch bản mockup | `?scenario=` | Trạng thái dựng sẵn của mockup để xem và chụp màn hình. |

## Thuật ngữ đã bỏ

Từ đã rời bộ từ vựng. `check` giữ chúng khỏi `src/` và `docs/mockup/`.

| Thuật ngữ đã bỏ | Dùng thay |
|---|---|
| hạng B2 | Hạng B |
| hạng B1 | Hạng B |
| Hạng B số sàn | Hạng B (lý thuyết chung cho số sàn và số tự động) |
