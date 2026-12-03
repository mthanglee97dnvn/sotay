# Chuyển động hướng D – kế hoạch

**Spec:** docs/superpowers/specs/2026-12-03-chuyen-dong-huong-d-design.md · Thực hiện: Native (như các lần trước), dừng trước khi đẩy.

1. `web/src/ui/motion.ts(x)` + `web/test/motion.test.ts`: `enabled()` (có API, không reduced-motion); `swap`, `morphOpen`, `morphClose`, `removeRow` gọi `update` đúng 1 lần kể cả khi không hỗ trợ hoặc transition lỗi; `rollDigits(n)`.
2. Nối vào Upcoming (dòng, thẻ lớn, backlink, hero, Đã giao, Đã tư vấn) và WeddingSheet (đóng); `data-wid` trên dòng.
3. CSS view-transition + lún nút + Roll; tắt `up`/`fade` của sheet khi đang morph; DESIGN.md.
4. Kiểm: vitest, smoke, size, quay video demo 390px sáng/tối, kiểm reduced-motion và trình duyệt không có API.
