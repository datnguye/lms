# Đóng góp

LMS đi theo đặc tả: hợp đồng đi trước, mockup thể hiện nó, code theo sau, test chứng minh chúng khớp nhau. Đổi hành vi mà không đụng `docs/agentic/spec.md` thì Stop hook sẽ lịch sự không cho bạn về.

Tài liệu hợp đồng viết bằng **tiếng Việt**; code, định danh và commit bằng **tiếng Anh**.

## Hợp đồng

| Tệp | Chứa |
|---|---|
| `docs/agentic/spec.md` | Nền tảng làm gì. Chỉ hành vi: không trạng thái, không TODO |
| `docs/agentic/ontology.md` | Bộ từ. Giao diện dùng Thuật ngữ, code dùng Định danh; thuật ngữ đã bỏ bị `check.mjs` chặn |
| `docs/agentic/decisions/` | Vì sao xây như vậy. Trái một quyết định thì cần bản ghi mới |
| `docs/agentic/practices/` | `code.md` và `ui.md`, danh sách mà mọi lượt duyệt đi qua từng mục |
| `docs/agentic/proposals/` | Thay đổi đang tới, đặt tên `<YYYYMMDD>-<4 hex>-<slug>.md` |
| `docs/mockup/lms.html` | Giao diện đã duyệt, bấm được từ đầu tới cuối |
| [lms-data](https://github.com/datnguye/lms-data) | Repo dữ liệu riêng: `index.json`, mỗi module `module.json`, `questions.json`, `images/`; trang nạp qua URL trong `src/web/config.json` |

## Vòng lặp

1. **Đề xuất:** `/spec <thay đổi>` viết đề xuất, thay đổi đặc tả, thuật ngữ ontology và, khi cần, một quyết định.
2. **Kiểm chứng:** mọi điều về luật thi, bộ câu hỏi hay thư viện dẫn điều `fact-prober` đã kiểm, không dẫn trí nhớ.
3. **Thể hiện:** `/mockup <thay đổi>` sửa mockup và lặp `ui-reviewer` tới khi SHIP.
4. **Test trước,** rồi code: `/build <đề xuất>`.
5. **Kiểm tra:** `/verify` (check, test 100%, ảnh mockup khi giao diện đổi, spec guard).
6. **Duyệt:** `/review` chạy người duyệt đặc tả, code và giao diện cùng `/lazy:lazy-review`, chung sổ `temp/review-ledger.md` qua các vòng.
7. **Giao:** `/ship` commit một dòng conventional và hỏi trước khi push.

Refactor thuần bỏ qua bước 1; nói rõ trong PR. Thêm module là dữ liệu, không phải code: một thư mục trong repo `lms-data` đúng hình dạng đặc tả nói (xem đặc tả › Module), đẩy lên `main` là trang thấy trong vài phút. Thay đổi cần cả hai repo: đẩy trước phía mà bản đang chạy của phía kia vẫn đọc được (dữ liệu mới cần code mới thì đẩy code trước; workflow phát hành test với `lms-data` `main`, nên khi đó chạy lại nó sau khi đẩy dữ liệu).

## Cài đặt

```sh
git clone https://github.com/datnguye/lms-driver.git
git clone https://github.com/datnguye/lms-data.git
cd lms-driver && npm install
npm test
npm run mockup-data && open docs/mockup/lms.html
```

Claude Code đề nghị plugin `lazy` khi bạn tin thư mục; nhận nó để lượt duyệt chạy như mọi người.
