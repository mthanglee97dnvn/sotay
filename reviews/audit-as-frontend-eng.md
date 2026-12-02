# Frontend Engineering Audit: Sổ Tay – nhánh `polish` so với `main`

**Góc nhìn**: Frontend Engineer
**Ngày**: 2026-12-02
**Nguồn**: `git diff main...polish` (5 commit, đến 4afe072)

## Tóm tắt
Stack là Preact 11 + @preact/signals (không dùng React, Zustand hay Tailwind), nên các mục về Zustand, Immer và Tailwind không áp dụng. Nhánh này đổi bố cục dòng (`RowBody` nhận `when`), `DeliverRow` render nút có điều kiện, thêm ARIA cho `WeddingSheet`, và thêm `autoUpdate.ts` cùng `domain/update.ts`.

## Tệp đã xem
| Tệp | Vai trò | Rủi ro |
|---|---|---|
| `src/ui/autoUpdate.ts` | Tự kiểm và tải bản mới | **Cao** |
| `src/domain/update.ts` | Hàm thuần quyết định reload/offer | Thấp (có test) |
| `src/ui/Upcoming.tsx` | Danh sách lịch, tư vấn, bàn giao | Thấp |
| `src/ui/WeddingSheet.tsx` | Hồ sơ, ARIA, focus khi lỗi | Thấp |
| `src/main.tsx`, `src/styles.css` | Khởi động, CSS | Thấp |

## Kết luận: APPROVE WITH CHANGES

## Lỗi phải sửa
| # | Lỗi | Tệp | Vì sao hỏng | Cách sửa |
|---|---|---|---|---|
| F1 | Sau khi đã hiện thông báo "Có bản Sổ Tay mới" một lần, `offered = true` khiến `check()` thoát ngay ở mọi lần sau cho tới khi đóng hẳn app. Thông báo chỉ hiện 5 giây (`toast.ts:9`) và bị thay ngay nếu có thông báo khác (vd "Đã lưu hồ sơ"). | `autoUpdate.ts:7,11,19` | Đang mở hồ sơ đúng lúc có bản mới: thông báo hiện 5 giây rồi mất, và app không kiểm lại nữa. Trên điện thoại, app để nền nhiều ngày sẽ kẹt ở bản cũ, đúng lỗi mà tính năng này sinh ra để sửa. | Bỏ cờ `offered` khỏi điều kiện thoát và chỉ dùng throttle 60 giây. Lần quay lại app sau, nếu đã đóng bảng thì tải lại, còn bận thì hiện lại thông báo. |

## Đề xuất
| # | Vấn đề | Tệp | Vì sao | Cách sửa |
|---|---|---|---|---|
| F2 | `save()` tìm ô tên bằng `document.querySelector` toàn trang | `WeddingSheet.tsx:36` | Ngầm giả định chỉ có một hồ sơ mở; id `f-*` cũng là id toàn trang | `useRef` cho ô tên, hoặc tìm trong `ref` của sheet |
| F3 | Danh sách fragment nhóm bàn giao không có `key` (có từ trước nhánh này) | `Upcoming.tsx:222` | Khi nhóm "Chờ xác nhận" xuất hiện hoặc biến mất, Preact ghép theo vị trí nên có thể dựng lại DOM của nhóm khác | `<Fragment key={t}>` |

## Có thì tốt
| # | Gợi ý | Lý do |
|---|---|---|
| N1 | Listener `visibilitychange` không bao giờ gỡ | Chạy production thì vô hại; ở dev, HMR có thể gắn trùng. Có thể bọc `if (import.meta.hot)` |

## Phân tích render
- `Upcoming` đọc các signal `weddings`, `deliverSettings`, `payConfig`. Đổi bất kỳ signal nào sẽ vẽ lại danh sách, như trước đây. Nhánh này không thêm signal, effect hay state mới.
- `DeliverRow` đọc `deliverSettings.value.remindDays` ở từng dòng. Mỗi dòng đăng ký cùng một signal; chi phí không đáng kể với khoảng 11–30 dòng.
- `RowBody` nhận `when` là JSX mới mỗi lần render. Không có `memo` nên không tạo thêm render; không cần memo.
- `autoUpdate` nằm ngoài cây component. `toast()` ghi vào `toastMsg`, nên chỉ vẽ lại `Shell` (vùng `role=status`). Không có render thừa.
- Bấm "Đã giao" → `setDeliverDone` → `weddings` đổi → danh sách vẽ lại và dòng đó rời nhóm. Các dòng có `key={w.id}`; riêng fragment nhóm thiếu key (F3).

## Đánh giá kiểu dữ liệu
- `tsc --noEmit` sạch. `newerBuild`, `targetBuild` và `updateAction` có kiểu trả về rõ (`'none' | 'reload' | 'offer'`).
- `aria-describedby={(… && get(k)) || f.hint ? … : undefined}`: biểu thức boolean lẫn chuỗi, nhưng nhánh rỗng ra `undefined`, đúng.
- `(document.activeElement as HTMLElement | null)?.matches?.(…)`: ép kiểu an toàn nhờ optional chaining.
- Dữ liệu ngoài (HTML tải về) chỉ được dùng qua regex; không cần Zod.

## Chi tiết
- Kiến trúc component: PASS
- Quản lý state: CONCERNS (F1, cờ module sống suốt phiên)
- Kiểu dữ liệu: PASS
- Hiệu năng render: PASS
- Bundle: PASS (index 161,2 KB / 200 KB, +0,4 KB)
