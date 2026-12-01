# Thực hành giao diện

Những gì một thay đổi trang hay mockup phải làm đúng. `ui-reviewer` đi qua từng mục, theo thứ tự, và nói mục nào đạt; mỗi phát hiện dẫn mục. Nhãn ghi chuẩn mà mục đó ép (tiêu chí WCAG, nguyên tắc Nielsen H1–H10).

## Chuẩn

| Chuẩn | Dùng cho |
|---|---|
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) mức AA | Tương phản, bàn phím, focus, tên và vai trò, chuyển động, reflow |
| [10 nguyên tắc khả dụng của Nielsen](https://www.nngroup.com/articles/ten-usability-heuristics/) | Câu chữ, trạng thái, kiểm soát, nhất quán, tối giản |

## Nhìn trước khi phán

1. **Ảnh chụp mọi độ rộng và giao diện.** `npm run shots` ghi mọi trang × tối/sáng × 390/1024/1440 px vào `temp/shots/` và liệt kê lỗi bố cục. Mở PNG của mọi trang đã đụng.
2. **Mọi trạng thái, không chỉ mặc định.** Rỗng, một mục, nhiều mục, chữ dài, câu có và không có hình, chưa trả lời, đã trả lời, đánh dấu, đạt, trượt vì điểm, trượt vì câu điểm liệt, sắp hết giờ.
3. **Đo, đừng ước.** Cuộn ngang, cắt chữ, chồng lấn do script đo; tương phản theo màu tính được.

## Câu chữ

4. **Chỉ dùng thuật ngữ ontology.** Chữ trên trang bằng tiếng Việt, theo cột Thuật ngữ của `docs/agentic/ontology.md`. Số đếm viết bằng số (`27/30 câu`). *(H4)*
5. **Nói rõ hành động làm gì.** Nút gọi tên tác dụng (**Nộp bài**, không phải **OK**); nút phá hủy nói mất gì. *(H2, H5)*
6. **Nói vì sao, không chỉ có hay không.** Kết quả nói vì sao đạt hay trượt (điểm, câu điểm liệt đã sai) và dẫn tới từng câu sai. *(H1, H9)*

## Trạng thái và kiểm soát

7. **Đang ở đâu.** Module, câu số mấy trên tổng, số câu đã trả lời và thời gian còn lại luôn thấy trong lúc thi. *(H1)*
8. **Người học luôn di chuyển được.** Câu sau, câu trước và nhảy tới bất kỳ câu nào, lúc nào cũng được, bằng chuột và bàn phím. *(H3)*
9. **Không bài nào kết thúc vô tình.** Nộp bài hỏi xác nhận và nói còn bao nhiêu câu chưa trả lời; rời bài đang thi thì cảnh báo trước. *(H5)*

## Bố cục

10. **Không cắt, không che, không cuộn ngang** ở 390 px. *(WCAG 1.4.10)*
11. **Cùng thứ, cùng thứ tự, cùng con số** ở mọi nơi nó xuất hiện (thẻ câu hỏi, dòng kết quả, thẻ module). *(H4, WCAG 3.2.4)*
12. **Nhóm bằng khoảng cách.** Chú thích nằm gần khối của nó hơn tiêu đề kế tiếp. *(WCAG 1.3.1)*
13. **Đọc được không cần màu.** Mọi trạng thái có chữ hoặc ký hiệu bên cạnh màu. *(WCAG 1.4.1)*
13a. **Icon, không emoji.** Nút và nhãn dùng icon SVG nét (`ICON`, `aria-hidden`, màu theo chữ) kèm chữ; không dùng emoji, vì emoji hiện khác nhau theo máy và lệch phong cách trang. Ký hiệu trạng thái ✓ ✕ ⚠ ⚑ là chữ, được phép. *(H4)*

## Truy cập

14. **Tương phản.** Chữ 4.5:1, chữ lớn và viền điều khiển 3:1, cả hai giao diện. *(WCAG 1.4.3, 1.4.11)*
15. **Bàn phím tới được mọi thứ,** focus thấy rõ, điều khiển tự làm nhận Enter và Space, hộp thoại giữ và trả focus, Escape đóng. *(WCAG 2.1.1, 2.4.7)*
16. **Tên và vai trò.** Mọi điều khiển có tên truy cập; đồng hồ là `timer`; thay đổi trạng thái được đọc lên. *(WCAG 4.1.2, 4.1.3)*
17. **Giảm chuyển động thì dừng mọi hoạt ảnh.** *(WCAG 2.3.3)*
