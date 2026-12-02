# Full Spectrum Audit: Sổ Tay – nhánh `polish` so với `main`

**Ngày**: 2026-12-02
**Chế độ**: Branch vs Main (4 commit, 9 tệp, +116 / −67)
**Nguồn**: `polish` (e8c3e19 → 24fe711), chưa đẩy lên
**Số góc nhìn đã chạy**: 8/10
**Bỏ qua**: Backend (không có Rust/Tauri; Apps Script `tools/` không đổi), DX (Sổ Tay không phải công cụ cho lập trình viên)

---

## Kết luận chung: APPROVE WITH CHANGES

Thay đổi giao diện và truy cập đều gọn, có kiểm chứng bằng đo đạc và bài chạy thử. Rủi ro thật nằm ở tệp mới `autoUpdate.ts`. Thứ nhất, nó có thể tự tải lại trang khi đang mở các bảng nhập khác ngoài hồ sơ, việc và phiếu (Ghi công, Thêm thợ, Gửi phiếu, cài đặt), làm mất chữ đang gõ. Thứ hai, nó không có chốt chặn nếu CDN trả HTML cũ lẫn mới, nên có thể tải lại lặp đi lặp lại.

## Kết luận theo góc nhìn

| # | Góc nhìn | Kết luận | Nghiêm trọng | Đề xuất |
|---|---|---|---|---|
| 1 | Design Engineer | APPROVE | 0 | 1 |
| 2 | UX Engineer | APPROVE WITH CHANGES | 1 | 1 |
| 3 | Frontend Engineer | APPROVE WITH CHANGES | 1 | 1 |
| 4 | Backend Engineer | Bỏ qua | – | – |
| 5 | Structural Engineer | APPROVE | 0 | 1 |
| 6 | Repo Maintainer | APPROVE | 0 | 1 |
| 7 | Production Readiness | APPROVE WITH CHANGES | 2 | 0 |
| 8 | DX Engineer | Bỏ qua | – | – |
| 9 | Performance Engineer | APPROVE | 0 | 0 |
| 10 | Accessibility Engineer | APPROVE | 0 | 1 |

## Lỗi phải sửa

| # | Lỗi | Góc nhìn | Tệp | Hậu quả | Cách sửa |
|---|---|---|---|---|---|
| C1 | Tự tải lại chỉ kiểm 3 bảng (`openWedding`, `openTask`, `openInvites`). Bảng Ghi công (`Payroll.tsx:130`), Thêm/Sửa thợ (`Freelancers.tsx:91`), Gửi phiếu (`Invites.tsx:46`, signal `sendForm`) và các mục trong Thêm không được kiểm. | UX, Frontend, Prod | `ui/autoUpdate.ts:16` | Đang gõ Ghi công, chuyển sang Zalo rồi quay lại, đúng lúc có bản mới thì trang tải lại và mất phần đang gõ | Kiểm chung: `document.querySelector('section.sheet')` hoặc ô nhập đang được chọn → chỉ hiện "Có bản Sổ Tay mới · Tải lại" |
| C2 | Không chặn vòng lặp: mỗi lần mở trang đều kiểm ngay (`last = 0`). Nếu lệnh fetch `no-store` thấy bản mới mà lần tải lại vẫn nhận HTML cũ (cache CDN, các máy biên Fastly lệch nhau), trang sẽ tải lại liên tục. | Prod | `ui/autoUpdate.ts:8-16` | Hiếm, nhưng nếu xảy ra thì app không dùng được cho tới khi cache hết hạn (khoảng 10 phút) | Ghi tên bản đích vào `sessionStorage`. Đã tải lại một lần cho bản đó mà vẫn cũ thì chỉ hiện thông báo, không tải lại nữa |

## Vấn đề chung giữa nhiều góc nhìn

| Vấn đề | Góc nhìn | Nguyên nhân | Cách sửa chung |
|---|---|---|---|
| Danh sách bảng đang mở viết tay | UX, Frontend, Structural, Prod | autoUpdate phải biết từng signal của từng bảng; bảng mới thêm sau sẽ bị bỏ sót | Dựa vào DOM (`section.sheet`) hoặc một đếm chung trong `Sheet` |

## Tất cả đề xuất

| # | Đề xuất | Góc nhìn | Tệp | Cách sửa |
|---|---|---|---|---|
| R1 | Bấm "Về lịch cưới" thì nút biến mất và con trỏ bàn phím rơi về đầu trang | A11y, UX | `ui/Upcoming.tsx:185` | Đưa con trỏ về thẻ lớn vừa chọn sau khi `setF('all')` |
| R2 | Bài test `newerBuild` nằm trong `deliver.test.ts` dù không liên quan tới bàn giao | Repo | `test/deliver.test.ts:76` | Chuyển sang `test/update.test.ts` |
| R3 | `save()` tìm ô tên bằng `document.querySelector` toàn trang. Ổn vì mỗi lần chỉ mở một hồ sơ, nhưng dễ vỡ nếu sau này có hai bảng cùng lúc | Frontend, Structural | `ui/WeddingSheet.tsx:36` | Dùng `useRef` cho ô tên |
| R4 | Cú pháp `content: '● ' / ''` cần Safari 17.4+. Máy cũ hơn dùng dòng dự phòng nên vẫn hiện chấm nhưng sẽ đọc thành tiếng. Chấp nhận được | Design | `styles.css:93,270` | Giữ nguyên, chỉ ghi chú |

---

# Báo cáo từng góc nhìn

## 1. Design Engineer — APPROVE
- **Bám bộ màu**: không thêm mã màu mới. `.wrow .pill.due` bỏ `--accent-ink` và dùng `--ink` cùng chấm và độ đậm, đúng quy tắc mới trong DESIGN.md ("chữ đậm có chấm ●, không gạch chân"). DESIGN.md đã cập nhật cùng commit.
- **Khoảng cách**: `.sheet .stack > h2` dùng `--sp-6`. Đo được trên 24 / dưới 10 (trước là 10 / 29).
- **Trạng thái**: Chờ xác nhận / Trễ hạn / Hạn hôm nay / Sắp tới hạn / Còn thời gian. Trễ dùng `--late`, gấp dùng chấm và chữ đậm, xong dùng `--muted`. Không còn nút mờ (`.consult.wait` đã xoá).
- **Giao diện tối/sáng**: đã chụp và kiểm cả hai trong đợt polish trước; tương phản thấp nhất 11,37:1.
- **Chuyển động**: không thêm hiệu ứng mới; có 4 quy tắc `prefers-reduced-motion`.
- Đề xuất: R4.

## 2. UX Engineer — APPROVE WITH CHANGES
**Hành trình người dùng**: Lịch cưới → thẻ "Cần bàn giao" → nhóm theo mức gấp → mở hồ sơ → tick "Đã giao ảnh/video" → quay lại → "Đã giao" (chỉ hiện khi đủ) → rời danh sách, có Hoàn tác. Liền mạch, không còn ngõ cụt.
- Thay nút "Đã giao" mờ bằng việc chỉ hiện nút khi bấm được: đúng, vì không còn nút bấm vào mà không ra gì.
- "Về lịch cưới" cao 44px, rõ ràng.
- **Nghiêm trọng**: C1, mất chữ đang gõ khi app tự tải lại.
- Đề xuất: R1.

## 3. Frontend Engineer — APPROVE WITH CHANGES
- **Đường vẽ lại**: `RowBody` thêm prop `when`, không có state mới. `DeliverRow` render có điều kiện, có `key`. Không thêm effect nào.
- **Kiểu dữ liệu**: `newerBuild` trả `boolean`; `querySelector<HTMLInputElement>` có kiểu. `tsc --noEmit` sạch.
- **autoUpdate**: listener `visibilitychange` gắn một lần, không bao giờ gỡ. Chấp nhận được vì sống suốt đời app. Có `try/catch` khi mất mạng.
- **Nghiêm trọng**: C1.
- Đề xuất: R3.

## 4. Backend Engineer — Bỏ qua
Không có Rust/Tauri. `git diff main..polish -- tools/` rỗng, Apps Script không đổi.

## 5. Structural Engineer — APPROVE
- **Phụ thuộc**: `main.tsx → ui/autoUpdate → domain/update` (thuần, có test), `ui/sheets`, `ui/toast`. Không có vòng phụ thuộc. Logic so bản tách đúng vào `domain/`.
- **Ranh giới**: autoUpdate biết danh sách signal của các bảng, nên đang ghép chặt với UI (xem phần Vấn đề chung).
- Đề xuất: R3.

## 6. Repo Maintainer — APPROVE
- **Quy ước**: commit tiếng Việt có mô tả, có dòng ghi tác giả. Comment tiếng Anh ngắn, đúng kiểu repo. Không còn import thừa (`need` và `aria-disabled` đã xoá).
- **Test**: smoke cập nhật theo nhãn mới (bỏ " *"); 181 vitest và toàn bộ smoke đều qua. Dung lượng 161,2 KB / 200 KB.
- Đề xuất: R2.

## 7. Production Readiness — APPROVE WITH CHANGES

| Tình huống hỏng | Xử lý hiện tại | Đánh giá |
|---|---|---|
| Mất mạng khi kiểm bản mới | `catch` bỏ qua | Ổn |
| HTML lỗi hoặc trang 404 | `buildOf` trả rỗng, không tải lại | Ổn (có test) |
| Đang gõ trong bảng ngoài 3 bảng đã kiểm | Tải lại ngay | **C1** |
| CDN trả HTML lẫn cũ và mới | Có thể tải lại lặp | **C2** |
| Bản mock | Bỏ qua (`MODE === 'mock'`) | Ổn |

- Môi trường: GitHub Pages, cache HTML khoảng 10 phút. Không có biến môi trường mới. Apps Script không đổi.

## 8. DX Engineer — Bỏ qua
Sổ Tay là app cho studio, không phải công cụ cho lập trình viên.

## 9. Performance Engineer — APPROVE

| Tài nguyên | Chi phí |
|---|---|
| Kiểm bản mới | 1 lần tải `/` (khoảng 2 KB, `no-store`) khi mở app và khi quay lại, tối đa 1 lần mỗi 60 giây |
| Listener | 1 `visibilitychange`, gắn một lần |
| Bundle | +0,4 KB; index 161,2 KB gzip |

Không có rò rỉ, không có polling chạy nền.

## 10. Accessibility Engineer — APPROVE
- **Bàn phím**: thứ tự Tab hợp lý. Hồ sơ là `role=dialog aria-modal`; 0/80 lần Tab lọt ra ngoài; Esc đóng và trả con trỏ về dòng vừa mở.
- **ARIA**: thẻ lớn có `aria-pressed`, tháng có `aria-expanded`, tab dưới có `aria-current=page`. Mọi ô nhập có `aria-labelledby`, gợi ý dùng `aria-describedby`. Dòng trạng thái bàn giao được gắn vào nút tên cặp. Chấm ● im lặng. Thông báo lỗi nằm trong `role=status`, con trỏ về ô "Tên cô dâu".
- **Đo đạc**: tương phản thấp nhất 11,37:1. Viền chọn 2px, 15,19:1. Ô tick 24px trong dòng bấm 328×44. Phóng to 200% không tràn.
- Đề xuất: R1.
