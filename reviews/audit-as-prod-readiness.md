# Production Readiness Audit: Sổ Tay – nhánh `polish` so với `main`

**Góc nhìn**: Production Readiness Engineer
**Ngày**: 2026-12-02
**Nguồn**: `git diff main...polish` (6 commit, đến 8449c70)

## Tóm tắt
Nhánh này phát hành: giao diện Lịch cưới và Bàn giao đã làm gọn, ARIA cho hồ sơ, và cơ chế tự cập nhật bản mới (`autoUpdate.ts`). Không đổi dữ liệu Firestore, không đổi luật phân quyền, không đổi Apps Script (`git diff main..polish -- tools/ firestore.rules` rỗng). Rủi ro chỉ nằm ở chỗ tự tải lại trang.

## Tệp đã xem
| Tệp | Vai trò khi chạy thật | Rủi ro |
|---|---|---|
| `web/src/ui/autoUpdate.ts` | Gọi `fetch('/')` và `location.reload()` trên máy người dùng | Trung bình |
| `web/src/domain/update.ts` | Quyết định reload/offer (hàm thuần, có test) | Thấp |
| `web/src/ui/Upcoming.tsx`, `WeddingSheet.tsx`, `styles.css` | Giao diện | Thấp |
| `.github/workflows/build.yml` (không đổi) | Test, smoke, size; chỉ deploy từ `main` | Thấp |

## Kết luận: APPROVE

Không có lỗi chặn phát hành. Có 1 đề xuất nên làm trước khi đẩy (P1) và 2 đề xuất không gấp.

## Lỗi phải sửa
Không có.

## Đề xuất
| # | Vấn đề | Vì sao | Cách sửa |
|---|---|---|---|
| P1 | Đăng nhập Google trên điện thoại có thể dùng chuyển trang (`signInWithRedirect`, `org.ts:52`, khi popup bị chặn, như app thêm vào màn hình chính iPhone). Khi quay về, lần kiểm bản mới lúc mở app có thể tải lại trang đúng lúc Firebase đang xử lý kết quả đăng nhập. | Hiếm, nhưng nếu trùng người dùng phải bấm đăng nhập lại. Đúng lúc vừa có bản mới, ấn tượng là "app lỗi". | Bỏ qua lần kiểm khi `sessionStorage` còn khoá `firebase:pendingRedirect…`, hoặc chỉ kiểm sau khi `onAuthStateChanged` báo xong |
| P2 | Lỗi tải trang con (code-split chunk) sau khi deploy: Pages thay toàn bộ site, nên chunk cũ biến mất. App đã tải sẵn mọi chunk sau 1,5 giây (`App.tsx:56`), nhưng nếu deploy rơi đúng vào 1,5 giây đầu thì `lazy()` giữ promise lỗi, và bảng đó không mở được tới khi tải lại. **Có từ trước nhánh này.** | Hiếm. Không có thông báo, người dùng chỉ thấy bấm không lên. | `addEventListener('vite:preloadError', …)` → tải lại một lần (dùng chung khoá chống lặp của autoUpdate) |
| P3 | Mọi lỗi trong `check()` bị nuốt im lặng; không có dấu vết vì sao máy nào đó không lên bản mới | Khó gỡ từ xa | `console.info` ngắn cho quyết định reload/offer và lỗi fetch (không cần hệ thống log) |

## Có thì tốt
| # | Gợi ý | Lý do |
|---|---|---|
| N1 | `fetch('/')` không có timeout | Không chặn gì (chạy nền, có throttle 60 giây), nhưng `AbortSignal.timeout(10_000)` làm hành vi rõ hơn |

## Phân tích tình huống hỏng
| Tình huống | Cái gì hỏng | Ảnh hưởng | Phục hồi | Đã xử lý? |
|---|---|---|---|---|
| Mất mạng khi kiểm | `fetch` lỗi | Không | `catch`, kiểm lại lần sau | ✅ |
| Trang 404 hoặc HTML lạ (captive portal) | Không tìm thấy `index-*.js` | Không | `targetBuild` trả rỗng → không làm gì | ✅ (test) |
| Đang mở bảng hoặc đang gõ | – | Không mất chữ | Hiện "Tải lại"; lần quay lại sau thử lại | ✅ (đã thử trên bản build thật) |
| CDN trả HTML cũ sau khi tải lại | Có thể lặp | Không lặp | Khoá `sotay-reloaded-for` trong sessionStorage → chuyển sang thông báo | ✅ (đã thử: đúng 1 lần tải lại) |
| Lỡ mất thông báo 5 giây | – | Không kẹt bản cũ | Kiểm lại mỗi lần quay về app (≥ 60 giây) | ✅ (đã thử) |
| Trình duyệt chặn sessionStorage (chế độ riêng tư) | Không ghi được khoá | Không lặp vô hạn; lần sau chỉ hiện thông báo | `try/catch` | ✅ |
| Quay về từ đăng nhập redirect đúng lúc có bản mới | Tải lại giữa chừng | Có thể phải đăng nhập lại | – | ⚠️ P1 |
| Deploy trong 1,5 giây đầu sau khi mở app | Chunk 404 | Một bảng không mở được | Tự đóng app rồi mở lại | ⚠️ P2 (có từ trước) |
| Rollback về `main` cũ | – | Không | Không đổi dữ liệu; bản cũ đọc được mọi thứ | ✅ |
| Máy còn bản rất cũ (chưa có autoUpdate) | Không tự lên | Phải đóng hẳn app một lần | Báo cho cả team khi đẩy | ⚠️ thủ công |

## Môi trường
| Mục | Dev / mock | Production | Có chênh? |
|---|---|---|---|
| Đường dẫn | `dist-mock`, `127.0.0.1` | `sotay.mthangleestudio.com/` (v2 ở gốc, bản cũ ở `/cu/`) | Không. `fetch('/')` đúng trang v2; `/cu/` không có autoUpdate |
| Mạng | Không kiểm (`MODE === 'mock'`) | GitHub Pages, cache HTML khoảng 10 phút | Đã thử riêng trên bản `vite build` thật |
| Quyền | – | Không cần quyền mới | Không |
| Cấu hình | `FIREBASE_CONFIG` | Như cũ, không thêm biến | Không |
| Build | `npm test`, smoke, size chạy trên mọi nhánh | Chỉ deploy khi `main` | Không. `update.test.ts` nằm trong glob vitest |

## Chi tiết
- Luồng đầu–cuối: PASS
- Phục hồi lỗi: PASS (vòng lặp đã chặn, có giới hạn)
- Toàn vẹn dữ liệu: PASS (không ghi dữ liệu mới, không đổi schema)
- Môi trường: PASS
- Quan sát lỗi: CONCERNS (P3)

## Đã sửa (8449c70 → sau)
- P1: không tự tải lại khi còn khoá `firebase:pendingRedirect…` (đã thử: chỉ hiện thông báo).
- P2: `vite:preloadError` → tải lại 1 lần mỗi phiên, bận thì chỉ thông báo (đã thử chunk 404: tải lại đúng 1 lần, không lặp).
- P3: `console.info("[Sổ Tay cập nhật] …")` cho reload/offer/lỗi.
- N1: `AbortSignal.timeout(10_000)` cho fetch.
