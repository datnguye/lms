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
| Sa hình | `Module.simulator` | Mô phỏng sân sát hạch thực hành; xem tầm nhìn. |
| Quảng cáo | `config.ads`, `adSlotsFor(route, ads)` | Ô quảng cáo Google AdSense có nhãn *Quảng cáo*, chỉ ở danh mục, trang module, kết quả, ôn tập. |
| Thanh hỏi ý quảng cáo | `consentBar()` | Dải ngay dưới đầu trang hỏi người học chọn trước khi có quảng cáo; không hiện ở trang thi và xem lại bài. |
| Đồng ý quảng cáo phù hợp với tôi | `lms:consent` = `{ choice: "personalized", at }` | Cho phép quảng cáo cá nhân hóa. |
| Chỉ quảng cáo thông thường | `lms:consent` = `{ choice: "standard", at }` | Quảng cáo không cá nhân hóa. |
| Không hiện quảng cáo | `lms:consent` = `{ choice: "none", at }` | Không tải gì của Google (đổi sang lựa chọn này thì tải lại trang). |
| Cài đặt quảng cáo | `button#ads-settings` | Mở lại thanh hỏi ý để đổi lựa chọn. |
| Quyền riêng tư | `#/privacy` | Trang nói rõ dữ liệu nào ở đâu và ai nhận. |
| Chia sẻ ảnh kết quả | `shareCard()`, `#share-result`; **Tải ảnh** `#share-download`; **Chia sẻ ảnh** `#share-native` | Ảnh vuông kết quả thi (in địa chỉ trang, không câu hỏi) để tải về hay chia sẻ qua bảng chia sẻ của máy. |
| Kịch bản mockup | `?scenario=` | Trạng thái dựng sẵn của mockup để xem và chụp màn hình. |

## Thuật ngữ đã bỏ

Từ đã rời bộ từ vựng. `check` giữ chúng khỏi `src/` và `docs/mockup/`.

| Thuật ngữ đã bỏ | Dùng thay |
|---|---|
| hạng B2 | Hạng B |
| hạng B1 | Hạng B |
| Hạng B số sàn | Hạng B (lý thuyết chung cho số sàn và số tự động) |
