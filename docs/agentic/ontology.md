# Ontology của LMS

Một bộ từ cho đặc tả, code và trang. Giao diện dùng cột Thuật ngữ, code dùng cột Định danh. Từ chưa có ở đây thì chưa phải khái niệm: đề xuất trước (xem `CONTRIBUTING.md`).

## Khái niệm

| Thuật ngữ (giao diện) | Định danh (code) | Định nghĩa |
|---|---|---|
| LMS | — | Sản phẩm: nền tảng học tự host, mỗi môn là một module. |
| Ôn thi bằng lái | — | Tên trang người học thấy (logo, tiêu đề tab) cho bản phát hành luyện thi bằng lái. |
| Danh mục | `catalog`, `#/` | Mọi hạng bằng, theo loại xe; hạng có module thì học được. |
| Module | `Module`, `modules/<id>/` | Một môn học: bộ câu hỏi, luật thi, hình, và có thể phần sa hình. |
| Hạng B | `b` | Module đầu tiên: thi sát hạch bằng lái xe hạng B; phần lý thuyết dùng chung cho xe số sàn và số tự động. |
| Hạng A1 (xe máy) | `a1` | Thi sát hạch bằng lái xe máy hạng A1 (≤125 cm³); bộ 250 câu và cấu trúc đề dùng chung cho hạng A (module `a` đọc bộ câu của `a1`), chỉ khác điểm đạt tới 28/02/2027. |
| Hạng A, B1, C1, C, D1, D2, D, BE, C1E, CE, D1E, D2E, DE | `a`, `b1`, `c1`, `c`, `d1`, `d2`, `d`, `be`, `c1e`, `ce`, `d1e`, `d2e`, `de` | Module lý thuyết của các hạng còn lại; đọc **bộ câu gốc** `b` (A đọc `a1`), có luật thi riêng. |
| Chương | `Chapter` | Một nhóm câu hỏi trong bộ, theo cách bộ chính thức chia. |
| Bộ câu hỏi | `questions.json` | Mọi câu hỏi của module; với `b` là bộ 600 câu chính thức. |
| Rủ bạn ôn cùng | `share-link`, `classLink()` | Gửi link trang hạng cho bạn qua bảng chia sẻ của máy (có Zalo), hay chép link. |
| Cài lên màn hình chính | `manifest.webmanifest`, `sw.js` | Trang cài như app và dùng được khi mất mạng sau lần mở đầu. |
| Từ lúc học tới ngày thi | `journey.timeline`, `timelineHtml()` | Dòng thời gian ở đầu **Lộ trình lấy bằng**: các mốc từ khai giảng tới ngày thi, mỗi mốc kèm thời hạn luật cho. |
| Trang cho Google | `src/site/`, `sitePages()` | HTML tĩnh dựng lúc build cho từng câu, chương và hạng, để Google tìm thấy; dẫn vào trang học. |
| Sân xe mô tô | `course.kind: "motorbike"`, `isMotorbike()` | Sân sa hình hạng A1, A: hình số 8, vạch đường thẳng, đường có vạch cản, đường gồ ghề, vẽ theo kích thước QCVN 15:2026, có đường đi mẫu cho xe máy thi; không khẩu lệnh. |
| Bộ câu gốc | `Module.bank`, `ownQuestions()` | Module có bộ câu và hình mà hạng khác đọc chung; hạng lấy cả bộ hay một phần (`pool`), với câu điểm liệt riêng (`critical`). |
| Câu hỏi | `Question` | Nội dung, 2–4 đáp án, đáp án đúng, có thể kèm hình. |
| Đáp án | `Question.options[i]` | Một lựa chọn của câu hỏi, đánh số từ 1. |
| Đáp án đúng | `Question.answer` | Số thứ tự (từ 1) của đáp án đúng. |
| Câu điểm liệt | `Question.critical` | Câu mà sai thì trượt cả bài, dù đúng bao nhiêu câu. |
| Bộ luật thi | `RuleSet`, `Module.rules[]` | Số câu mỗi đề, thời gian, điểm đạt, cấu trúc đề, kèm văn bản ban hành và ngày hiệu lực. |
| Ngày hiệu lực | `RuleSet.effective` | Ngày bộ luật bắt đầu áp dụng. |
| Đang áp dụng | `currentRuleSet(rules, today)` | Bộ có ngày hiệu lực gần nhất không sau hôm nay; mặc định khi thi. |
| Sắp áp dụng | `upcomingRuleSets(rules, today)`, `selectableRuleSets(rules, today)` | Bộ có ngày hiệu lực sau hôm nay; được báo trước và luyện trước được. |
| Hết hiệu lực | — | Bộ cũ hơn bộ đang áp dụng; chỉ để đọc lại lịch sử. |
| Luyện theo | `selectedRule(m)`, `lms:<id>:pick` | **Luật hiện tại** hay **Luật mới** người học chọn để học và thi thử, nhớ theo module. |
| Cấu trúc đề | `RuleSet.draw` | Các lượt rút: bao nhiêu câu từ chương nào, bao nhiêu câu điểm liệt. |
| Điểm đạt | `RuleSet.passMark` | Số câu đúng tối thiểu để đạt. |
| Thi thử | `#/m/<id>/exam` | Làm một đề có giờ, như thi thật. |
| Đề | `Exam` (`rule`, `ids`, `criticalIds`, `answers`, `flagged`, `current`, `startedAt`, `submitted`) | Một bộ câu rút theo cấu trúc đề của một bộ luật, kèm id bộ luật, câu điểm liệt của đề, đáp án đã chọn, đánh dấu, câu đang xem, giờ bắt đầu, đã nộp chưa. |
| Thi đề mới | `startExam` | Rút một đề mới, ưu tiên **Câu hay sai** rồi câu ít làm, và bắt đầu tính giờ. |
| Tạm tính | `RuleSet.provisional` | Cấu trúc đề trang tự chia theo tỉ lệ đề hiện nay, khi cơ quan chưa công bố. |
| Đánh dấu | `Exam.flagged` | Câu người học muốn quay lại; không ảnh hưởng điểm. |
| Danh sách câu | `navGrid` | Lưới mọi câu trong đề, trạng thái từng câu, bấm để nhảy. |
| Nộp bài | `submitExam` | Kết thúc đề và chấm điểm; không sửa được nữa. |
| Hết giờ | `secondsLeft(exam, rule, nowMs) == 0` | Bài tự nộp. |
| Lần thi | `history[i].exam`, `#/m/<id>/h/<startedAt>` | Một bài đã nộp, lưu đủ đề và đáp án để mở lại kết quả và xem lại bài. |
| Thời gian đã làm | `timeTaken(rule, startedAt, at)` | Giây từ lúc bắt đầu tới lúc nộp một lần thi, không quá thời gian của bộ luật; hiện là *Làm trong mm:ss*. |
| Kết quả | `Result`, `#/m/<id>/h/<startedAt>` | Đạt hay không đạt, số câu đúng, lý do, các câu sai. |
| Đạt | `Result.passed` | Đúng ≥ điểm đạt và, nếu bộ luật có `criticalFails`, không sai câu điểm liệt nào của đề. |
| Không đạt | `!Result.passed`, `failReason(result)` (`critical`, `score`) | Sai câu điểm liệt, hoặc đúng dưới điểm đạt. |
| Mời cà phê | `config.json` › `donate`, `#donate-open` | Khu cuối khung phán quyết khi đạt: *Trang giúp được bạn?* và nút **Mời mình ly cà phê** trên điện thoại mở Link nhận tiền MoMo (`donate.link`), còn lại mở ngay bên dưới nút mã VietQR (`donate.qr`) và **Tải ảnh mã**, không hộp thoại. |
| Xem lại bài | `#/m/<id>/h/<startedAt>/review` | Từng câu của đề đã nộp với đáp án chọn và đáp án đúng. |
| Hỏi Google | `askGoogleUrl()`, `#ask-google` | Link ở một câu sai khi xem lại bài, mở Google với câu hỏi, hình và lời nhắc điền sẵn để hỏi vì sao sai. |
| Góp ý | `feedbackUrl()`, `config.json` › `feedback`, `#feedback` | Link ở chân trang mở Google Form của chủ trang, không điền sẵn gì. |
| Link nhận tiền | `config.json` › `donate.link` | Link MoMo cá nhân của chủ trang (`https://me.momo.vn/…`); trên điện thoại **Mời mình ly cà phê** mở nó để chuyển tiền trong app MoMo. |
| Báo lỗi câu hỏi | `feedbackUrl()`, `#report-question` | Link ở mỗi câu khi xem lại bài, mở cùng Google Form với module và số câu điền sẵn. |
| Ôn tập | `#/m/<id>/study/<chapter>` | Đọc câu hỏi theo chương hoặc theo câu điểm liệt, hiện đáp án khi muốn. |
| Lịch sử thi | `lms:<id>:history` | Các lần thi đã nộp của module trên trình duyệt này, mới nhất trước. |
| Xem thêm lần thi | `#history-more`, `HISTORY_PAGE` | Nút dưới **Lịch sử thi** hiện thêm 10 lần thi cũ hơn; chỉ trong lúc ở trang lý thuyết. |
| Câu hay sai | `weakReport()`, `#/m/<id>/weak` | Câu người học từng sai (chọn sai hoặc bỏ trống) khi thi thử, học chặng hay luyện lại mà chưa thuộc, xếp theo số lần sai. |
| Thuộc | `mastered` | Một câu có 2 lần trả lời gần nhất (thi hay luyện) đều đúng; rời khỏi **Câu hay sai**. |
| Luyện lại | `practise()`, `lms:<id>:drill` | Bấm đáp án cho một câu ở **Câu hay sai**, hay trả lời một câu ở **Chạy Bằng Lái** hoặc **Thử thách hằng ngày**; lần trả lời được lưu và tính vào **Thuộc**. |
| Lộ trình lấy bằng | `journeyView()`, `#/m/<id>/journey`, `Module.journey` | Các bước từ chọn trường, học, đăng ký thi tới từng phần thi và nhận bằng. |
| Hạng bằng | `LicenceClass` (`id`, `name`, `group`, `covers`, `age`, `old`, `keywords`), `classes.json` | Một trong 15 hạng giấy phép lái xe; có module cùng `id` thì học được. |
| Sắp có | hạng không có module | Hạng bằng hiện ở danh mục nhưng chưa có dữ liệu để học. |
| Ghim | `lms:pins` | Đưa một hạng lên đầu danh mục. |
| Cá nhân | `#/me`, `mePage()` | Trang của người học: phân tích từng hạng đang học và sao lưu tiến độ. |
| Sao lưu | `makeBackup()` | Tệp JSON chứa tiến độ trong trình duyệt, để mang sang máy hay trình duyệt khác. |
| Khôi phục | `mergeBackup()` | Gộp một bản sao lưu vào tiến độ đang có, không ghi đè. |
| Phân tích | `#/m/<id>/stats` | Trang kết quả ôn thi lý thuyết của một module: mức sẵn sàng, điểm các lần thi, theo chương, thời gian. |
| Mức sẵn sàng | `readiness()` | Ba điều kiện (đạt 4/5 đề gần nhất, đã làm 90% bộ câu, không sai câu điểm liệt) cho biết đã nên đi thi lý thuyết chưa. |
| Đang học | `progress.learning()` | Nhóm đầu danh mục gồm các hạng chưa ghim mà người học đã trả lời câu nào. |
| Chỗ đang đọc | `lms:<id>:study` | Câu ở đầu màn hình lần trước của một trang ôn tập; mở lại trang thì đọc tiếp từ đó. |
| Menu | `menu()`, `nav.menu` | Hai mục ở đầu mọi trang: **Danh mục** và **Tin tức**; chỉ có khi `config.json` có `news`. |
| Tin tức | `newsPage()`, `#/news` | Tin về học và thi bằng lái hôm nay và hôm qua (không có thì 3 tin mới nhất): tiêu đề, ảnh nhỏ, đoạn mô tả, link về trang gốc. |
| Từ khóa | `keywords` (`src/worker/sources.js`) | Chữ một tin RSS phải có, ở tiêu đề hay mô tả, để vào **Tin tức**; phân biệt dấu. |
| Nguồn tin | `src/worker/sources.js` | Một RSS của một báo mà máy chủ tin được phép đọc, lọc theo từ khóa. |
| Máy chủ tin | `src/worker/`, `config.json` › `news` | Cloudflare Worker đọc RSS hộ trang, vì báo không cho trình duyệt đọc thẳng. |
| Học từ đầu | `learnView()`, `#/m/<id>/learn` | Đi hết bộ câu theo từng chặng, biết đúng sai ngay, không tính giờ. |
| Chặng | `Stage` (`no`, `name`, `part`, `parts`, `opening`, `ids`), `stagesOf()` | Khoảng 20 câu học liền nhau trong **Học từ đầu**. |
| Phần mở đầu | `Stage.opening` | Các chặng câu điểm liệt và chương đầu tiên, học xong thì nên thi thử đề đầu tiên. |
| Đã làm (độ bao phủ) | `coverage()` | Số câu khác nhau của một chương đã trả lời ít nhất một lần (`seen`), và số câu trong đó **Đã học** (`right`). |
| Đã học (câu) | `learned` | Câu đã trả lời đúng ít nhất một lần, ở bất kỳ đâu. |
| Giải thích | `Question.explain` (`why`, `tip`, `source`) | Vì sao đáp án đúng, mẹo nhớ và căn cứ luật; trang soạn, không thuộc bản chính thức. |
| Nhóm | `Question.group`, `Chapter.groups` | Phần nhỏ của một chương, như biển cấm hay biển chỉ dẫn. |
| Sai theo chương | `chapters` | Bảng lần làm, lần sai, tỉ lệ sai của mỗi chương và câu điểm liệt, từ lịch sử thi và lần luyện. |
| Trang module | `hubView()`, `#/m/<id>` | Tổng quan một module: **Nên làm tiếp**, thẻ Lý thuyết và Sa hình có tiến độ, hướng dẫn, bộ luật thi. |
| Lý thuyết (trang) | `theoryView()`, `#/m/<id>/theory` | Học từ đầu, thi thử, câu hay sai, lịch sử thi và ôn tập theo chương; không có hướng dẫn. |
| Nên làm tiếp | `nextStep()` (`business/progress.js`), `.next-step` | Một gợi ý duy nhất trên trang module theo tiến độ: làm tiếp đề, học chặng, vào lý thuyết, luyện câu hay sai, học bài sa hình, diễn tập, chuẩn bị ngày thi. |
| Sa hình | `Module.simulator`, `#/m/<id>/sim` | Học từng bài và diễn tập bài thi sa hình; người học không lái trên trang. |
| Beta | `simulator.beta`, `.tag.beta` | Nhãn cho phần đang thử nghiệm; bỏ bằng cách sửa dữ liệu. |
| Học từng bài | `.path-card[href*="/sim/"]` | Thẻ trên trang Sa hình dẫn tới bài nhỏ nhất chưa xem, có thanh *Đã học n/11 bài*. |
| Thẻ bài | `exerciseView()`, `#/m/<id>/sim/<no>`, `Exercise.lesson` | Trang của một bài: các bước trên hình 2D (xe ô tô hay xe máy chạy theo đường đi mẫu, vòng mốc ở chỗ của bước), mốc căn hay cách đi tham khảo, hay sai và cách tránh, bảng lỗi. |
| Bước | `Lesson.steps[]` (`text`, `auto`, `at`, `mark`, `sound`, `say`, `light`, `manual`, `rule`), `#step-next`, `[data-step]` | Một việc người học làm ở bài, theo thứ tự, với vị trí xe (hay vòng mốc) trên hình; bước có `rule` chỉ thuộc bộ luật đó. |
| Xem từng bước | `#step-fig`, `#step-play` | Hình 2D thu vào bài, xe chạy dọc đường đi mẫu từ bước này sang bước khác; **Tự chạy** / **Tạm dừng**. |
| Mốc căn | `Step.mark`, `Lesson.look` | Chỗ người lái căn để dừng hay đánh lái (vòng vàng trên hình) và các dòng mốc tham khảo theo cách trường dạy; ở sân xe mô tô, vòng vàng là chỗ của bước và khối tên *Cách đi tham khảo*. |
| Hay sai và cách tránh | `Lesson.traps` | Các lỗi người học hay mắc ở bài kèm cách tránh. |
| Diễn tập | `rehearsalView()`, `#/m/<id>/sim/rehearse[/<no>]`, `startRehearsal()` / `answerRehearsal()` / `nextQuestion()` / `rehearsalPassed()` (`business/rehearsal.js`) | Đọc tình huống (hay nghe khẩu lệnh) rồi chọn việc phải làm; chọn sai bị trừ đúng lỗi của bộ luật sa hình; kết quả đạt hay không. |
| Câu diễn tập | `Course.rehearsal[]` (`no`, `at`, `hear`, `scene`, `options`, `why`, `rule`) | Một tình huống và 2–3 lựa chọn, đúng một lựa chọn không có lỗi; câu có `rule` chỉ hỏi dưới bộ luật đó. |
| Ngày thi | `dayView()`, `#/m/<id>/day`, `Module.day` | Trang chuẩn bị cho buổi thi: thứ tự các phần, mang theo, lên xe, giữ bình tĩnh, lỗi đình chỉ. |
| Tiến độ sa hình | `lms:<id>:sim` (`seen`, `rehearsal`, `checks`) | Bài đã xem, lần diễn tập trọn bài gần nhất, ô đã đánh dấu ở ngày thi. |
| Sơ đồ sân | `courseMap`, `courseSvg()` (`presentation/course-map.js`), `services.sim.roads()`, `.ex-pin` | Hình 2D toàn sân, số bài trên sơ đồ, chiều đi. |
| Âm thanh máy chấm | `createSound()` (`presentation/sound.js`), `createVoiceQueue()` (`business/voice-queue.js`) | Khẩu lệnh, chuông, tiếng tút và còi hú như máy chấm thật, phát khi người học bấm. |
| Giọng đọc thu sẵn, Danh mục tệp khẩu lệnh | `voice/<mục>.mp3`, `voiceCatalogue()`, `services.sim.voice()` | Tệp MP3 cho từng câu (tổng hợp bằng Piper, giọng vi_VN vais1000): welcome, start, next-2…11, fault-<khóa câu>, pass, fail. |
| Khóa câu | `voice.clips`, `voice.single` | Tên một câu lỗi máy đọc; nhiều lỗi có thể dùng chung một khóa câu. |
| Khẩu lệnh | `simulator.voice` | Câu máy chấm đọc: chào, *Bắt đầu thi.*, *Bài thi tiếp theo, bài thi …*, tên lỗi, kết quả. |
| Chuông | `chime` | Hai nốt *tính tong*: bánh trước qua vạch vàng vào bài, 5 m sau vạch xuất phát, biển tăng số bài 10. |
| Tiếng tút | `tut` | Dừng hay ghép xe được chấp nhận; hết tình huống nguy hiểm. |
| Còi hú | `siren` | Báo tình huống nguy hiểm; kêu 5 giây. |
| Khẩu lệnh máy chấm (danh sách) | `voiceList()`, `[data-play]` | Khung **Nghe khẩu lệnh máy chấm** trên trang Sa hình để nghe thử mọi câu và tiếng của máy. |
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
| Góc cua | cung trong `Course.route`, `path.fillet` | Cung nối các bài; Thông tư 108 đòi xi nhan khi rẽ ở đây. |
| Giới hạn thời gian của bài | `limitSeconds` | 2 phút ở bài 4, 6, 7, 8, 10 (đếm trong vùng bài), 20 giây ở bài 1 và 5, 30 giây ở bài 3. |
| Vạch cuối ngã tư | `Exercise.lines.exit` (bài 5) | Vạch phía bên kia ngã tư; bài 5 tính 20 và 30 giây từ đèn xanh tới lúc mũi xe qua vạch này. |
| Đèn khẩn cấp | `hazardOn` | Nút bật tín hiệu nguy hiểm trên xe (văn bản gọi *tín hiệu nguy hiểm*). |
| Lỗi chung riêng của Thông tư 108 | `SimRuleSet.extra` | Xi nhan khi rẽ, chuyển làn ngoài khu vực bài; dừng xe sai chỗ ngoài khu vực bài. |
| Khoảng lùi | `Exercise.backup` | Khoảng `Ed` để quay đầu xe khi ghép dọc. |
| Biển báo | `Course.signs` (`{ no, kind, x, y }`) | Biển theo bài đặt bên phải đường, theo QCVN 15:2026 2.1.15.x. |
| Tim đường | `Course.route` | Đường giữa làn phải của tuyến thi, một path SVG khép thành vòng theo chiều đi. |
| Vùng mở | `Course.open` | Khu ghép dọc, chuồng, hốc ghép ngang, lòng ngã tư: nơi bánh xe không có vạch giới hạn để đo. |
| Vạch vào bài | `Exercise.lines.start` | Vạch ngang đường ở đầu bài; bánh trước qua là vào bài. Sơn vàng ở bài 2, 3, 5 tới 9; vạch cảm biến ẩn ở bài 4, 10. |
| Vạch dừng | `Exercise.lines.stop` | Vạch trắng 0,2 m mà mũi xe phải dừng trước, cách không quá khoảng dừng của bộ luật. |
| Vệt bánh xe | `Exercise.lines.track` | Hai vạch dọc bên phải làn ở bài 4; bánh trước và bánh sau bên phải lăn giữa chúng. |
| Đường đi mẫu | `buildPath()` (`business/path.js`), `Course.path.segments` | Các tư thế xe cách nhau 0,2 m qua sân: theo tim đường, đường thẳng, quỹ đạo tìm trước, hoặc path SVG (`d`); để đặt xe trên hình. |
| Quỹ đạo tìm trước | `Course.path.trajectories` | Tư thế và góc lái tìm trước trên mô hình xe cho các đoạn khó (bài 4, 6, vào và ra chuồng thi). |
| Sân mẫu | `Course.note` | Sân dựng theo công thức QCVN 15:2026, không phải sơ đồ của một trung tâm cụ thể. |
| Xe sát hạch | `Course.car` | Kích thước xe mà sân được tính theo: dài, rộng, chiều dài cơ sở, vết bánh, lốp, bán kính quay vòng, và số xe (`number`) sơn trên capo và đọc trong câu chào. |
| Xe máy thi | `bikeGlyph()` | Hình xe máy nhìn từ trên trên hình của sân xe mô tô: thân, hai bánh, ghi đông, mũ người lái. |
| Bộ luật sa hình | `SimRuleSet`, `Module.simulator.rules[]` | Thời gian, điểm khởi đầu, điểm đạt, giới hạn tốc độ, bài và lỗi theo một văn bản, có ngày hiệu lực; cùng `id` với bộ luật thi cùng văn bản. |
| Bài sát hạch | `Exercise` | Một trong 11 bài hạng B, theo số thứ tự chính thức (`no`). |
| Lỗi | `Fault` (`id`, `text`, `points`, `every`, `limit`, `exempt`); `rideFaultRows()` | Điều thiết bị chấm (định nghĩa trong bộ luật): bao nhiêu điểm bị trừ, mỗi lần hay mỗi khoảng thời gian, hoặc đình chỉ. Ở kết quả Sa hình mini, lỗi lặp lại gộp một dòng *{lỗi} ×{n}* với tổng điểm trừ và thời điểm lần đầu. |
| Lỗi chung | `SimRuleSet.general` | Lỗi chấm ở mọi nơi trên sân: chết máy, vòng tua, quá tốc độ, quá thời gian, lên vỉa hè, không đúng trình tự bài, tình huống nguy hiểm (và từ Thông tư 108: xi nhan, dừng sai vị trí). |
| Trừ điểm | `Fault.points` | Số điểm lỗi lấy đi khỏi điểm còn lại. |
| Đình chỉ | `Fault.points === null` | Lỗi dừng bài thi ngay và không đạt (văn bản: *đình chỉ sát hạch*). |
| Không chấm | `SimRuleSet.automatic` | Bài chạy qua mà không chấm, với lý do; hiện có bài 10 với xe số tự động. |
| Tình huống nguy hiểm | `Course.hazards`, `hazard` | Còi hú và đèn trên xe bật ngẫu nhiên ngoài vùng các bài: phanh dừng trong 3 giây, bật đèn khẩn cấp trong 5 giây, nghe tút thì tắt rồi mới đi tiếp. |
| Hộp số | `gearbox`, `progress.gearbox()`, `lms:<id>:gearbox` | **Số sàn** (`manual`: côn, 1–5, N, R) hoặc **Số tự động** (`automatic`: P, R, N, D); đổi các bước, câu diễn tập và bài 10 ở mọi trang sa hình. |
| Quảng cáo | `config.ads`, `adSlot(page, ads, choice)`, `SLOT_PAGES` | Ô quảng cáo Google AdSense có nhãn *Quảng cáo*, chỉ ở trang module, ôn tập, trang Sa hình, thẻ bài, ngày thi. |
| Thanh hỏi ý quảng cáo | `consentBar()` | Dải ngay dưới đầu trang hỏi người học chọn trước khi có quảng cáo; không hiện ở trang thi, xem lại bài, diễn tập và mọi trang **Trò chơi**. |
| Đồng ý quảng cáo phù hợp với tôi | `lms:consent` = `{ choice: "personalized", at }` | Cho phép quảng cáo cá nhân hóa. |
| Chỉ quảng cáo thông thường | `lms:consent` = `{ choice: "standard", at }` | Quảng cáo không cá nhân hóa. |
| Không hiện quảng cáo | `lms:consent` = `{ choice: "none", at }` | Không tải gì của Google (đổi sang lựa chọn này thì tải lại trang). |
| Cài đặt quảng cáo | `button#ads-settings` | Mở lại thanh hỏi ý để đổi lựa chọn. |
| Quyền riêng tư | `#/privacy` | Trang nói rõ dữ liệu nào ở đâu và ai nhận. |
| Chia sẻ ảnh kết quả | `shareCard()`, `#share-result`; **Tải ảnh** `#share-download`; **Chia sẻ ảnh** `#share-native` | Ảnh vuông kết quả thi lý thuyết (in địa chỉ trang, không câu hỏi) để tải về hay chia sẻ qua bảng chia sẻ của máy. |
| Trò chơi | `playHubView()` (`presentation/play-hub.js`), `#/m/<id>/play` | Trang cửa vào mọi trò chơi của module: Chạy Bằng Lái, Thử thách hằng ngày, Ghép biển báo, Sa hình mini, Gara; cũng là {phần} của đường dẫn các trang đó. |
| Chạy Bằng Lái | `presentation/game-page.js`, `#/m/<id>/game` | Trò chơi luyện phản xạ: con dê cưỡi xe máy pixel đổi làn để chạy qua cổng của đáp án đúng; câu lấy từ bộ câu, câu hay sai ra trước. |
| Bản đồ | `MAPS`, `mapsOf()` (`business/game-maps.js`), `#/m/<id>/game/<map>` | Một chặng đường của Chạy Bằng Lái với cảnh riêng, chạy trên câu của một chương (Phố cổ: mọi câu; Cao tốc đêm: câu điểm liệt). |
| Hành trình | `JOURNEY` (`pho-co`) | Bản đồ Phố cổ, chạy trên mọi câu của module; là `#/m/<id>/game`. |
| Phố cổ | `pho-co`, `JOURNEY` | Tên bản đồ **Hành trình**: phố có vỉa hè, dãy nhà, cây; gồm câu của mọi chương. Cảnh của mọi lượt Thử thách hằng ngày. |
| Về đích | `clearTarget()`, `recordMapRun()`, `lms:<id>:game` › `maps` › `cleared` | Một lượt trên bản đồ đúng ít nhất 20 câu (bản đồ nhỏ: 80% số câu); giữ mãi. |
| Cao tốc đêm | `cao-toc`, `isOpen()` | Bản đồ câu điểm liệt, mở khi đã về đích 3 bản đồ khác. |
| Lượt chạy | `Run`, `startRun()` / `steer()` / `choose()` / `go()` / `tick()` / `stopRun()` (`business/game.js`) | Một lần chơi từ **Bắt đầu chạy** tới **Hết lượt**: thứ tự câu, làn, mức, điểm, chuỗi, mũ, các câu sai. `choose()` chỉ đánh lái sang làn của đáp án; xe qua vạch khi hết thời gian đọc hay **Đi ngay**. Không lưu. |
| Bảng câu hỏi | `.game-board` | Khung HTML trên đường với nội dung, hình và đáp án nguyên văn của câu đang chạy tới, mỗi đáp án là một nút. |
| Cổng đáp án | `Run.lanes` | Cổng ngang đường mang số một đáp án; đường có một làn cho mỗi đáp án; chạy qua cổng là chọn đáp án đó. |
| Thời gian đọc | `readSeconds(question, level)` | Số giây từ lúc bảng câu hỏi hiện tới lúc xe qua vạch cổng, theo độ dài câu và mức. |
| Đi ngay | `go()`, `#game-go` | Cho xe qua vạch cổng ngay ở làn đang đứng (nút, `Space`, `↑`, chọn lại đáp án vừa chọn khi xe vẫn ở làn đó, hay chạm mặt đường trên màn hình cảm ứng khi đã chọn một đáp án ở câu này; lần đầu chọn một đáp án chỉ đánh lái); còn thời gian đọc thì được thưởng đi sớm. |
| Đáp án đã chọn | `Run.picked`, `.game-option.picked` | Đáp án vừa chọn ở câu đang chạy tới, xe đã ở làn của nó: viền nổi nhấp nháy và *Chạm lần nữa để đi* / *Chọn lại hoặc Space để đi*; đọc *Đã chọn {n}. Chọn lại để đi.* |
| Chờ tôi đọc xong | `lms:<id>:game` › `untimed` | Công tắc bỏ thời gian đọc ở Chạy Bằng Lái: xe dừng trước vạch tới khi người học **Đi ngay**. Không có ở Thử thách hằng ngày. |
| Mức | `levelOf(answered)`; `PAIRS`, `levels()`; `rideSpeeds()` | Độ khó của một trò chơi. Chạy Bằng Lái: 1 tới 10, lên một mức sau mỗi 5 câu của lượt; mức cao thì đường nhanh hơn (tới 1,6 lần), đoạn giữa hai câu ngắn hơn, thời gian đọc ngắn hơn chút (tới 85%), nhạc nhanh hơn. Ghép biển báo: mức 1, 2, 3 là 6, 8, 10 cặp. Sa hình mini: *Chậm*, *Vừa*, *Nhanh* là ba tốc độ xe (ghi kèm km/h); mức nào cũng lái được hết cỡ. |
| Lên mức | `[data-sm-level]` (mức sau) | Nút chính khi xong một ván Ghép biển báo: chơi ngay mức sau (*Lên mức {n}*), khi mức đó đủ cặp. |
| Chọn mức khác | `#sm-quit` | Bỏ ván Ghép biển báo đang chơi (hay rời màn hình xong ván) về màn hình chọn mức. |
| Chuỗi đúng | `Run.streak`, `multiplier(streak)` | Số câu đúng liền nhau; từ 3 câu nhân điểm ×2, từ 6 câu ×3; hệ số vừa tăng thì dòng nổi *Chuỗi {n}! ×{hệ số}* (`.game-flash`) hiện 1 giây. |
| Vật trên đường | `Run.items`, `Run.met`, `Run.plan`, `ITEM_POINTS`, `drawItem()` | Một **ổ gà**, **nón giao thông** hay **can xăng** hiện ở một làn trong đoạn chạy giữa hai câu; đổi làn để né hay để nhặt. Không có khi bật **Chờ tôi đọc xong**. |
| Ổ gà | `pothole` | Vật cản trên đường: chạy vào thì trừ 50 điểm và mất **chuỗi đúng**. |
| Nón giao thông | `cone` | Vật cản trên đường, như **ổ gà**. |
| Can xăng | `fuel` | Vật nhặt trên đường: chạy vào thì cộng 50 điểm. |
| Đích | `#game-goal`, `setup.target` | Ô ở hàng trên lúc chạy: lá cờ với *Đích {đúng}/{mốc}* tới khi đủ mốc **về đích**, rồi *Đích ✓ · đường thưởng*. |
| Vạch đích | `gate.finish`, `banner()` | Băng cờ ca rô vẽ ngang hàng cổng của câu vừa đủ mốc **về đích**; xe chạy qua băng. |
| Đường thưởng | `scene.bonus`, `--g-bonus` | Mặt đường ngả màu vàng nhạt sau **vạch đích**, tới hết lượt. |
| Dòng nổi | `.game-flash` | Dòng ngắn giữa vùng chơi, chỉ khi chuỗi tăng hệ số, lên mức hay về đích; kết quả đúng, sai thường chỉ ở đầu **bảng câu hỏi**. |
| Mũ bảo hiểm | `Run.lives`, `LIVES` | Mạng của lượt chạy: 3 mũ, sai một câu mất một mũ. Thử thách hằng ngày không có mũ (`lives: null`). |
| Hết lượt | `Run.end` (`lives`, `critical`, `stopped`, `done`) | Lượt chạy dừng: hết mũ, sai câu điểm liệt (khi bộ luật có `criticalFails` và lượt có mũ), người học dừng, hay hết câu. |
| Vì sao sai? | `#game-missed` | Danh sách câu sai ở màn hình hết lượt, kèm đáp án đúng, giải thích và **Hỏi Google**. |
| Kỷ lục | `lms:<id>:game` › `best`, `maps` › `best`, `signs` › `best`, `ride` › `best` | Kết quả tốt nhất ở module trên trình duyệt này: điểm cao nhất của một lượt Chạy Bằng Lái (cả module và từng bản đồ), của Sa hình mini, và mỗi mức Ghép biển báo. |
| Thử thách hằng ngày | `dailySetup()` (`presentation/game-daily.js`), `dailyQuestions()` (`business/game-daily.js`), `#/m/<id>/daily` | 20 câu mỗi ngày, giống nhau cho mọi người ôn cùng module và bộ luật, chạy bằng lượt chạy; mỗi ngày tính điểm một lần. |
| Lượt tính điểm | `scoreDaily()`, `lms:<id>:game` › `daily` | Lượt Thử thách hằng ngày đầu tiên trong ngày có câu trả lời: ghi ngay từ câu trả lời đầu tiên, mỗi câu sau cập nhật điểm; chưa trả lời câu nào thì hôm nay vẫn chưa chạy; các lượt sau trong ngày không tính. |
| Chuỗi ngày | `dailyStatus()`, `daily.streak`, `daily.longest` | Số ngày liền nhau có lượt tính điểm; bỏ một ngày là về 0; giữ chuỗi dài nhất. |
| Ảnh thử thách | `dailyPicture()` (`presentation/game-share.js`) | Ảnh 1080×1080 của lượt tính điểm hôm nay (điểm, ngày, chuỗi, địa chỉ trang), không có câu hỏi; để chia sẻ hay tải về. |
| Ghép biển báo | `signsView()` (`presentation/sign-match-page.js`), `#/m/<id>/signs` | Trò lật thẻ ghép hình biển báo với ý nghĩa nguyên văn của nó; không tính vào tiến độ. |
| Cặp biển báo | `signPairs()` (`business/sign-match.js`) | Một câu biển báo có hình hỏi ý nghĩa của biển, thành hai thẻ: hình và đáp án đúng nguyên văn. |
| Lượt lật | `moves`, `flip()` | Lật hai thẻ ở Ghép biển báo. |
| Lượt hụt | `moves − matched.length`, `last: 'miss'` | Lượt lật hai thẻ khác cặp; mỗi lượt hụt trừ 10 điểm. |
| Sa hình mini | `ride-sim.js` (`startRide()`, `tickRide()`, `ridePassed()`), `#/m/<id>/ride` | Trò lái một bài sa hình theo đường đi mẫu trên hình sân 2D, chấm bằng bảng lỗi của bộ luật sa hình đang luyện; không tính vào tiến độ. |
| Lượt lái | `startRide()` … `tickRide()`, `rideRunning()` | Một lần lái ở Sa hình mini từ **Bắt đầu lái** tới xong bài, đình chỉ hay **Dừng lái** (về màn hình bắt đầu, không có kết quả). Không lưu. |
| Gara | `garageView()` (`presentation/game-garage.js`), `#/m/<id>/garage` | Nơi chọn xe, trang phục và vệt đường cho con dê; món mở bằng thành tích trong trò chơi. |
| Món | `UNLOCKS`, `KINDS` (`bike`, `outfit`, `trail`) | Một xe, trang phục hay vệt đường ở Gara; mỗi loại có một món dùng sẵn, món khác có điều kiện mở. |
| Xe | `bike` | Loại món Gara: chiếc xe máy con dê cưỡi (sẵn: *Xe số*). |
| Trang phục | `outfit` | Loại món Gara: mũ, áo, kính, khăn của con dê (sẵn: *Mũ bảo hiểm đỏ*). |
| Vệt đường | `trail` | Loại món Gara: vệt vẽ sau xe lúc chạy (sẵn: *Không vệt*). |
| Mở khóa | `newlyUnlocked()`, `.game-unlocked` | Một món Gara vừa đạt điều kiện mở trong lượt chạy; màn hình hết lượt ghi mỗi món một dòng *Mở khóa: {tên món}*, rồi một link **Gara**. |
| Điều kiện mở | `rule` `{ stat, at }`, `ruleText()`, `remaining()` | Thành tích phải đạt để mở một món: câu đúng trong trò chơi, kỷ lục, chuỗi ngày dài nhất, số bản đồ về đích. |
| Đang dùng | `selection()`, `pick()`, `lms:<id>:game` › `unlocks` | Món của mỗi loại vẽ con dê ở mọi lượt chạy; món lưu đang khóa hay hỏng thì dùng món sẵn. |
| Mới | `newlyUnlocked()`, `unlocks.seen` | Nhãn của món đã mở mà chưa xem ở Gara. |
| Ván | `deal()`, `ctx.ui.signs` | Một lần chơi Ghép biển báo từ khi chia thẻ tới khi ghép xong mọi cặp. Không lưu. |
| Chọn bản đồ | `mapPickHtml()` (`presentation/game-map-pick.js`) | Danh sách bản đồ của module, mỗi bản đồ kèm hình xem trước và trạng thái; bản đồ khóa ghi điều kiện mở. |
| Thưởng đi sớm | `go()`, `EARLY_BONUS` | Điểm cộng thêm khi **Đi ngay** còn thời gian đọc, tới 50, theo phần thời gian còn lại. |
| Tạm dừng | `#game-pause`, `#ride-pause`, `visibilitychange` | Dừng lượt chạy hay lượt lái (nút, `Escape`, `P`, hay tab bị ẩn); chỉ chạy tiếp khi người học bấm **Chạy tiếp**. |
| Dừng chạy | `stopRun()` | Kết thúc lượt chạy giữa chừng; là một lý do **Hết lượt**. |
| Màn hình hết lượt | `Run.end` khác `null` | Màn hình sau lượt chạy: tiêu đề *Về đích!* (hết câu), *Đã dừng* (**Dừng chạy**) hay *Hết lượt* (hết mũ, điểm liệt), lý do, điểm, kỷ lục, **Vì sao sai?** và các nút đi tiếp. |
| Bản đồ tiếp | link `#/m/<id>/game/<bản đồ sau>` | Nút chính *Bản đồ tiếp: {tên}* ở màn hình hết lượt khi lượt vừa đủ mốc về đích: mở bản đồ sau (khi có và đang mở). |
| Giảm chuyển động | `prefers-reduced-motion` | Lựa chọn của máy: trò chơi bỏ hạt, rung, nhấp nháy, hiệu ứng lật, đường cuộn chậm hơn; luật chấm không đổi. |
| Tiếng hiệu ứng | `createGameMusic().effect()` (`presentation/game-music.js`); Ghép biển báo: `createSfx()` (`presentation/sign-match-page.js`) | Tiếng ngắn tổng hợp bằng Web Audio khi đúng, sai, mất mũ, lên mức, chuỗi, về đích, hết lượt, mắc lỗi; Ghép biển báo có bộ tiếng nhỏ riêng (lật thẻ, đúng cặp, hụt, xong ván), không nhạc nền. |
| Về trò chơi | link `#/m/<id>/play` | Link quay lại trang **Trò chơi** từ mọi trò chơi. |
| Nhạc nền | `createGameMusic()` (`presentation/game-music.js`), `bpmOf()` | Vòng nhạc 8-bit tự soạn, tổng hợp bằng Web Audio; nhanh dần theo mức. |
| Âm thanh | `lms:<id>:game` › `muted`, phím `M` | Công tắc nhạc và tiếng của mọi trò chơi ở module. |
| Lưu trò chơi | `lms:<id>:game`, `progress.game()` | Một khóa mỗi module giữ kỷ lục, bản đồ, thử thách, Gara và công tắc của mọi trò chơi; mỗi phần một khóa con; đi theo bản sao lưu ở **Cá nhân**. |
| Kịch bản mockup | `?scenario=` | Trạng thái dựng sẵn của mockup để xem và chụp màn hình. |

## Thuật ngữ đã bỏ

Từ đã rời bộ từ vựng. `check` giữ chúng khỏi `src/` và `docs/mockup/`.

| Thuật ngữ đã bỏ | Dùng thay |
|---|---|
| Hạng B số sàn | Hạng B (lý thuyết chung cho số sàn và số tự động) |
| Thi sa hình tự động | Thẻ bài, Diễn tập |
| Xem thi sa hình tự động | Diễn tập |
| Bước mẫu | Bước |
| Điểm chuẩn | Mốc căn |
| Thẻ hướng dẫn bài | Thẻ bài |
| Vào hạng B | (cả thẻ module là link) |
