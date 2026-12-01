# Tầm nhìn: mô phỏng sa hình hạng B

Thứ chưa được đề xuất nào đưa vào. Mỗi mục ở đây vào đặc tả qua một `/spec` riêng, sau khi `fact-prober` kiểm chứng luật chấm.

## Mục tiêu

Người học lái một chiếc xe (số sàn hoặc số tự động, chọn trước khi vào sân) trên sân sát hạch dựng lại, trong trình duyệt, và được chấm điểm như chấm thật: không cần ra sân để biết mình hay trượt bài nào. Ra sân thật thì vẫn phải ra, nhưng ít ngượng hơn.

## Sân sát hạch

Dựng các bài thi sa hình hạng B theo quy chuẩn sân sát hạch (thứ tự và kích thước lấy từ văn bản gốc, không từ trí nhớ): xuất phát, dừng xe nhường đường cho người đi bộ, dừng và khởi hành ngang dốc, qua vệt bánh xe và đường vòng vuông góc, qua ngã tư có đèn tín hiệu, đường vòng quanh co (chữ S), ghép xe dọc vào nơi đỗ, ghép xe ngang (nếu hạng B còn thi), tạm dừng ở chỗ có đường sắt chạy qua, thay đổi số trên đường bằng, xử lý tình huống nguy hiểm, kết thúc.

## Xe

- Vật lý xe đơn giản nhưng trung thực: góc lái, bán kính quay, quán tính, lăn dốc.
- **Số sàn thật** (khi chọn số sàn): côn, ga, phanh, phanh tay, cần số 1–5 và R; chết máy khi nhả côn đột ngột hay số cao ở tốc độ thấp; tua máy và tốc độ hiển thị.
- Điều khiển bằng bàn phím, và bằng vô lăng + bàn đạp USB qua Gamepad API khi có.
- Góc nhìn trong cabin có gương, và góc nhìn từ trên xuống để học vị trí bánh xe so với vạch ("canh" như ngoài sân).

## Chấm điểm

Điểm khởi đầu 100, trừ điểm theo lỗi của từng bài (đè vạch, quá thời gian, chết máy, không bật xi nhan, vượt đèn đỏ, …), đạt từ 80, như thiết bị chấm tự động. Bảng lỗi là dữ liệu trong `module.json` của module, như luật thi lý thuyết.

## Kỹ thuật

- 3D bằng WebGL qua một thư viện vendor (đề xuất ứng viên: three.js, MIT), cần một bản ghi quyết định trước khi đưa vào.
- Logic chấm điểm là hàm thuần trên dữ liệu trạng thái xe theo thời gian, test được không cần trình duyệt.
