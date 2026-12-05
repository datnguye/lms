# Thực hành code

Những gì một thay đổi trong `src/` hay `.claude/hooks/` phải làm đúng. `code-reviewer` đi qua từng mục, theo thứ tự, và nói mục nào đạt; mỗi phát hiện dẫn số mục. Phát hiện nào dạy điều mới thì thành một mục ở đây.

## Hình dạng

1. **JavaScript ES module thuần**, không build, không TypeScript. JSDoc cho hàm export khi tên chưa đủ rõ.
2. **Hàm thay vì class.** Chỉ dùng class khi giữ trạng thái qua nhiều lần gọi; khi đó một class một tệp, đặt tên theo class.
3. **Import tĩnh, tất cả ở đầu tệp**, đường dẫn tương đối trong `src/`, `node:` cho thư viện chuẩn. Không `import()` động.
4. **Giữ ba lớp** ([0010](../decisions/0010-three-layers.md)): `presentation/` (DOM, định tuyến, sự kiện) → `business/` (luật, tiến độ; không DOM) → `data/` (`fetch`, Web Storage; không luật). Trình bày không gọi `fetch` hay `localStorage`; chỉ `business/services.js` nối nghiệp vụ với dữ liệu. Không phụ thuộc runtime nào khi chưa có bản ghi quyết định; thư viện trình duyệt được vendor vào `src/web/vendor/` kèm giấy phép.
5. **Không comment trong dòng.** Tên tự giải thích; ngoại lệ là dấu `lazy:` và một *lý do* thật sự. JSDoc thì được.
6. **Không tùy chọn phòng xa.** Không cấu hình không ai đặt, không interface một cài đặt, không factory một sản phẩm.
7. **Code bằng tiếng Anh**: định danh, JSDoc, thông báo lỗi trong log. Chữ người học thấy bằng tiếng Việt, theo ontology.

## Hành vi

8. **Lỗi cụ thể.** `catch` kiểm thứ nó bắt (`error.code`, `instanceof`) và ném lại phần còn lại; không nuốt mọi lỗi.
9. **Tác dụng phụ được tiêm vào** lớp nghiệp vụ và dữ liệu (`now`, `random`, `storage`, `fetch`) để test nhanh, kín, có seed và không chạm mạng.
10. **Văn bản được escape.** Nội dung câu hỏi, đáp án, tên module tới HTML chỉ qua `esc()` hoặc `textContent`.
11. **Tĩnh và đường dẫn tương đối.** Trang chạy được dưới mọi đường dẫn gốc của static host; không URL tuyệt đối trong code (trừ link ra ngoài), không tài nguyên từ xa ngoài dữ liệu ở URL của `config.json`, script AdSense theo [0011](../decisions/0011-adsense-with-consent.md) sau khi người học đồng ý, và máy chủ tin cùng ảnh nhỏ của trang gốc ở **Tin tức** theo [0015](../decisions/0015-may-chu-tin.md).
12. **Luật thi là dữ liệu có ngày.** Số câu, điểm đạt, thời gian, câu điểm liệt nằm trong các bộ luật của `module.json`; code đọc bộ luật của đề, không viết cứng, không giả định chỉ có một bộ. Ngày hôm nay luôn là `now` tiêm vào.
13. **Đáp án không rời trình duyệt.** Code của trang không gửi gì đi; tiến độ chỉ trong `localStorage`. Script AdSense ([0011](../decisions/0011-adsense-with-consent.md)) là bên thứ ba duy nhất chạy trong trang, chỉ tải sau khi người học đồng ý; link **Hỏi Google** ([0013](../decisions/0013-hoi-google-bang-link.md)) chỉ gửi câu đang xem khi người học bấm; link **Góp ý** và **Báo lỗi câu hỏi** chỉ mang hạng và số câu (không có đáp án) tới Google Form khi người học bấm; **Tin tức** chỉ gửi một `GET` trơn tới máy chủ tin ([0015](../decisions/0015-may-chu-tin.md)).

## Test

14. **Mỗi module code có test** ở `test/<cùng đường dẫn>/<module>.test.mjs` (`node:test`), fail khi không có thay đổi.
15. **Phủ 100% dòng, nhánh và hàm** (`npm test`). Nhánh chưa phủ: hỏi trước nó có xảy ra không; không thì xóa. Chỉ khối CLI cuối script được nằm trong `node:coverage disable`.
16. **Test DRY.** Phần dựng chung nằm trong `test/helpers.mjs`; lặp qua bảng trường hợp thay vì chép test.
17. **Không test nào chạm home thật hay mạng.** Rút đề dùng `random` có seed.
