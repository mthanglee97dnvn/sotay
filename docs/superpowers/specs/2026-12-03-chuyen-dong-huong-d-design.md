# Chuyển động hướng D – "Mở rộng tại chỗ" (thiết kế, đã duyệt 03/12/2026)

## Vì sao
Anh Thắng muốn dùng Sổ Tay "bắt mắt hơn, thao tác thích thú hơn". Sau 7 bản thử quay video (1–3 theo mức độ, D–G theo ý tưởng), anh chọn D: cảm giác app gốc iPhone, thứ bấm vào thì phóng ra tại chỗ.

## Mục tiêu
1. Mở hồ sơ từ một dòng (Lịch cưới, Cần hẹn tư vấn, Cần bàn giao, thẻ lễ gần nhất): dòng phóng thành bảng hồ sơ. Đóng: bảng thu về đúng dòng đó (nếu dòng còn trên màn hình).
2. Bấm thẻ lớn / "Về lịch cưới": danh sách cũ mờ, danh sách mới trồi lên nhẹ.
3. Hai số lớn lăn từng chữ số khi mở app và khi số đổi.
4. "Đã giao", "Đã tư vấn": dòng trượt đi, các dòng dưới trôi lên lấp chỗ.
5. Nút lún nhẹ khi bấm rồi bật lại.

## Không làm
Đồ hoạ động trang trí (màn chào, hình động đầu trang), rung (haptic), thư viện ngoài.

## Ràng buộc
- View Transitions API (cùng trang). Không hỗ trợ (iOS < 18) → hành vi cũ, không lỗi.
- `prefers-reduced-motion: reduce` → không gọi transition, không lăn số, không lún nút.
- Bundle ≤ 200 KB gzip, thêm ≤ 3 KB. DESIGN.md ghi quy tắc chuyển động mới.
- Không bao giờ chặn thao tác: transition ≤ 0,5 s; lỗi trong transition không được làm mất cập nhật dữ liệu.

## Cách làm (đã chọn)
Một module `ui/motion.ts` bọc `document.startViewTransition`: `morphOpen(el, update)`, `morphClose(id, update)`, `swap(update)`, `removeRow(btn, commit)`; component `Roll` cho số. CSS `::view-transition-*` trong styles.css. Hướng khác đã xem: 1–3, E, F, G (video demo) – không chọn.

## Để người làm tự quyết
Thời lượng, đường cong cụ thể (trong giới hạn trên), tên class.
