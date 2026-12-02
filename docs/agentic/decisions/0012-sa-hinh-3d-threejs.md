# 0012. Vẽ sa hình 3D bằng three.js vendor, ba góc nhìn

- Trạng thái: Chấp nhận
- Ngày: 2026-12-01

## Bối cảnh

Người học ra sân thật nhìn từ ghế lái, nên mô phỏng phải là 3D thì mới giống. Nhưng lỗi họ hay mắc nhất là vị trí bánh xe so với vạch (vệt bánh xe, ghép xe, quanh co, vạch dừng 500 mm), và từ ghế lái thì khó thấy điều đó. Trang không build, không phụ thuộc runtime ([0002](0002-static-spa.md)); 0002 cho phép vendor một engine 3D khi có quyết định gọi tên nó.

Đã kiểm chứng ngày 2026-12-01: three.js 0.187.0 (`npm view three version`), giấy phép MIT. Ngày 2026-12-02: gói npm 0.187.0 không còn bản `.min.js`; `build/three.module.js` là ES module, import `./three.core.js`, nạp bằng `import` tĩnh, không cần build.

## Quyết định

- **three.js** vendor vào `src/web/vendor/three/` (`three.module.js`, `three.core.js` nguyên bản, chỉ lõi, không addon), ghim phiên bản, kèm `LICENSE`. Chỉ trang **Thi sa hình tự động** nạp nó: mọi code dùng three.js nằm trong `presentation/drive-3d.js` (import tĩnh ở đầu tệp); `drive-page.js` chèn một thẻ `<script type="module">` cho tệp đó lúc vào trang lần đầu, và `drive-3d.js` tự đăng ký với `drive-page.js` (`register3d`). Không dùng `import()` động; import tĩnh từ `app.js` thì mọi trang đều tải three.js, nên không chọn.
- **Ba góc nhìn**, đổi bằng nút hoặc phím `C`:
  - **Sau xe**: mặc định, camera sau và trên xe.
  - **Trong xe**: ghế lái bên trái, thấy nắp capo và taplo.
  - **Trên cao**: nhìn thẳng xuống, thân xe mờ để thấy bốn bánh so với vạch.
- Sân 3D dựng từ `course.json` (mét) lúc nạp: dải đường theo tim làn, vạch sơn, bó vỉa, dốc theo `z`, đèn ngã tư, đường ray, biển, cây.
- Sơ đồ sân ở trang **Sa hình**, **Sơ đồ nhỏ** và sơ đồ lỗi ở **Kết quả sa hình** vẫn là SVG 2D, vì đó là bản đồ.
- Lần thi tự động là hàm thuần ở `business/` (`autopilot.js`, `drive.js`), mỗi khung hình một bước với thời gian kẹp trong [0; 0,05] giây, không phụ thuộc three.js. `presentation/drive-page.js` đọc phím, gọi bước, phát âm thanh, vá đồng hồ và khung; `presentation/drive-3d.js` đặt xe và camera, vẽ.
- Trình duyệt không có WebGL 2 (hoặc không nạp được `drive-3d.js`): trang vẽ hình từ trên xuống bằng SVG, kèm một dòng báo. Rời trang thì giải phóng renderer và ngữ cảnh WebGL.
- Mockup mở từ `file://`, nơi trình duyệt chặn ES module. Vì vậy mockup dùng bản UMD three.js r159 (`docs/mockup/vendor/three.min.js`), chỉ để xem; trang thật dùng bản module.

## Hệ quả

- Trang **Thi sa hình tự động** nặng thêm khoảng 420 KB nén gzip (hai tệp nguyên bản, chưa thu gọn). Lý thuyết và trang Sa hình không đổi.
- Xe chi tiết vừa phải (thân bo tròn bằng hình đùn có vát, mâm, đèn), sân bằng khối, vật liệu PBR (`MeshStandardMaterial`, `MeshPhysicalMaterial` cho sơn xe), bầu trời làm nguồn sáng môi trường (`PMREMGenerator`), một mặt trời có bóng đổ mềm đi theo xe (bản đồ bóng 2048 px, 1024 px trên máy cảm ứng), tone mapping ACES; chữ sơn và biển báo vẽ bằng canvas texture; gương soi ảnh ở **Trong xe** bằng ba lần vẽ thêm (scissor), để vẫn chạy được trên điện thoại tầm trung.
- Nâng phiên bản three.js là một PR có chụp lại ảnh màn hình.

## Xem lại khi

- Người học cần góc cột A đúng một mẫu xe thật.
- Điện thoại tầm trung không giữ được 30 khung hình mỗi giây.
