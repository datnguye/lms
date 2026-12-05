# 20261205-90e1. Gọn hơn trên điện thoại

- Trạng thái: Đã giao
- Tác giả: Claude, theo yêu cầu của chủ dự án (05/12/2026, sau một lượt duyệt UI/UX toàn trang; chủ dự án chọn làm mục 1–9, bỏ mục 10)
- Mục đặc tả bị đụng: "Bộ luật thi theo ngày", "Danh mục", "Lý thuyết", "Thi", "Kết quả", "Xem lại bài", "Ôn tập", "Sa hình", "Câu hay sai"

## Vấn đề

Người học ôn chủ yếu trên điện thoại 390px, và ở đó trang bắt họ bấm và cuộn nhiều quá. Nút **Thi đề mới** bị thông báo đổi luật đẩy xuống dưới màn hình đầu. Thi rớt thì bước nên làm tiếp (**Ôn lại các câu sai**) nằm tận cuối bảng, mà bảng **Câu sai** lại ép câu hỏi thành 8–10 dòng. Ôn tập theo chương bị 10 dòng lịch sử thi đè lên trên. Xem lại bài mở ở câu 1, dù người học vào để xem câu sai. **Câu hay sai** dài cả chục màn hình. Ôn một chương 180 câu không biết mình đang ở đâu. Hạng đang học nằm giữa danh mục. Nút đánh dấu lúc thi chỉ có ký hiệu.

## Sự thật đã kiểm chứng

Không có sự thật bên ngoài: toàn bộ là bố cục của trang. Căn cứ là ảnh chụp `npm run shots` (05/12/2026, HEAD e9ba675) ở 390px và một lượt `ui-reviewer` trên trang thật: `module-dark-390.png`, `result-fail-critical-dark-390.png`, `review-dark-390.png`, `weak-dark-390.png`, `study-dark-390.png` (cao 110.693px), `catalog-dark-390.png`, `exam-dark-390.png`.

## Đề xuất

1. Trang lý thuyết chỉ báo luật mới bằng một dòng ngắn; bản đầy đủ ở trang module. Trang Sa hình bỏ dòng giải thích Beta, giữ nhãn *Beta*.
2. Thi rớt: **Ôn lại các câu sai** đứng đầu hàng nút của khung phán quyết và là nút chính. Màn hình ≤480px: các nút xếp dọc, rộng hết khung.
3. Bảng **Câu sai** ≤480px: mỗi câu là một thẻ, dòng dưới *Bạn chọn {n} · Đáp án {n}*.
4. Trang lý thuyết: **Ôn tập theo chương** lên cột phải, **Lịch sử thi** xuống dưới, hiện 3 lần (thêm 10 mỗi lần bấm), thời gian không xuống dòng.
5. **Xem lại bài** có câu sai thì bật sẵn **Chỉ câu sai**. Trên điện thoại trang xem lại cuộn như trang thường.
6. **Câu hay sai**: luyện từng câu một với *Câu {i}/{n}* và **Câu tiếp theo**, đặt trước **Sai theo chương**; bảng chương ẩn cột *Làm*, *Sai* trên màn hình hẹp.
7. **Ôn tập**: *Câu {i}/{n}* trên thanh dính, và **chỗ đang đọc** được nhớ (`lms:<id>:study`).
8. Danh mục: nhóm **Đang học** (hạng đã có câu trả lời, chưa ghim) ngay sau **Đã ghim**.
9. Thi trên điện thoại: nút **⚐ Đánh dấu** có chữ; hàng trên ghi *Đã làm 12/30*.

## Thay đổi đặc tả

Các mục tương ứng trong `docs/agentic/spec.md`: "Sắp áp dụng" (dòng ngắn ở trang lý thuyết), "Danh mục" (**Đang học**), "Lý thuyết" (thứ tự, 3 lần thi), "Thi" (thanh đáy, *Đã làm*), "Kết quả" (nút khi rớt, thẻ ≤480px), "Xem lại bài" (bật sẵn **Chỉ câu sai**, cuộn trên điện thoại), "Ôn tập" (*Câu {i}/{n}*, **chỗ đang đọc**), "Sa hình" (bỏ dòng Beta), "Câu hay sai" (từng câu một, thứ tự, cột ẩn). Ontology thêm **Đang học**, **Chỗ đang đọc**.

## Test

- Unit: `classGroups` có nhóm **Đang học** (sau **Đã ghim**, không lặp ở nhóm loại xe); `progress.studyAt` lưu, đọc, bỏ câu đầu; `HISTORY_PAGE` 3/10.
- E2E (`test/e2e/exam.e2e.mjs`): rớt thì **Ôn lại các câu sai** là nút chính đầu hàng; xem lại từ kết quả có câu sai thì **Chỉ câu sai** bật và đang ở câu sai; xem lại 390px cuộn, không có nút nổi; **Câu hay sai** từng câu, **Câu tiếp theo**, *Xong lượt luyện*; ôn tập cập nhật *Câu i/n* khi cuộn và mở lại thì đọc tiếp; danh mục có **Đang học** sau một bài thi; trang lý thuyết hiện 3 lần thi; nút đánh dấu có chữ trên điện thoại.
- Mockup: mọi trang trên ở 390px.

## Chia việc

Một người làm code; bản mẫu do một agent cập nhật song song theo đặc tả này.

**Đường nối:** `classGroups(data, modules, pins, learning)`, `progress.learning(modules)`; `progress.studyAt(module, page, id?)`; `HISTORY_PAGE` = 3 lần đầu, `HISTORY_MORE` = 10.

## Ngoài phạm vi

- Nút cà phê vàng (mục 10 của lượt duyệt): chủ dự án giữ nguyên.
- Hàng nút tắt hạng phổ biến cho lần đầu vào danh mục: cần dữ liệu "phổ biến" trong `lms-data`.
- Nhớ việc đã đóng thông báo đổi luật.
- Dải nguồn tin cuộn ngang ở **Tin tức**.

## Câu hỏi mở

Không có.
