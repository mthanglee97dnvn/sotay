# Chấm công: "Gửi báo cáo" button (short design)

**Why:** sets logged before the editor mails existed (and sets of months not yet paid) were never sent to the editors. The owner wants to send an editor that month's statement by mail, whenever he chooses.

## Approaches

The owner picked **approach 1** on 02/12.

1. **Chosen: the app button records a request and the existing Apps Script sends the mail.** The script runs every minute, so the mail arrives in about 1–2 minutes. It reuses how the "Đã trả tiền" mail already works and is free. Only the admin can trigger it.
2. **Rejected: the button opens the owner's Gmail with a prefilled draft.** He would send each mail by hand, and a long statement can be cut off.
3. **Rejected: an Apps Script web-app endpoint for an instant send.** It means a public URL, extra setup and abuse risk, all to save 1–2 minutes.

## Design

**App: Chấm công month view**
- In each person's open panel, next to Copy bảng and Đã trả tiền, add a **Gửi báo cáo** button (aria-label `Gửi báo cáo cho <name>`).
- It is shown only when the person has an email. Without one, the panel shows a short hint: `Chưa có email – thêm trong Thêm → Chấm công`.
- Clicking asks `Gửi báo cáo tháng mm/yyyy cho <name> (<email>): n bộ – total?`.
- On yes, it sets `cfg.report[month][personId] = Date.now()` (saved via `savePayList('report', …)`, mergeFields) and shows the toast `Đã gửi, <name> sẽ nhận mail trong 1–2 phút`.
- The row then shows `Gửi báo cáo dd/mm hh:mm` so the owner can see it was sent.
- It can be pressed again; each press sends again.

**Mail text**
- Comes from the pure function `reportMail(row, month, paid)` in `domain/payroll.ts`.
- Subject: `Báo cáo công tháng mm/yyyy – <total>`.
- Body:
  - `Chào <name>,`
  - `MThanglee Studio gửi bạn bảng công tháng mm/yyyy: n bộ – total (<status>).`
  - `Chi tiết:` followed by one line per set, the same lines as the other mails
  - `Có gì chưa đúng bạn trả lời mail này cho MThanglee Studio nhé.`
  - `MThanglee Studio`
- `<status>` is one of:
  - `chưa thanh toán`
  - `đã thanh toán dd/mm`
  - `đã thanh toán dd/mm, k bộ ghi sau chưa thanh toán` (from `paidState`)

**Apps Script (`kiemTraCong`)**
- A third loop over `cfg.report`, the same as the paid loop:
  - Sends when `at > congSince` and the request is not already in `congReportSent[key]` (key = `month:pid`).
  - Uses the month's entries and the person's email.
  - Sender name is "MThanglee Studio".
  - Saves the key right after sending and prunes it after 2 days, the same as the others.
- The owner pastes the new Code.gs once and the agent saves it. No `??=` or other ES2021 syntax (there is a test for this).

**Unchanged**
- No Firestore rules change: `payrollConfig` is admin-only and has no field checks.
- No reads beyond the month query that is already made when a mail is due.

**Out of scope:** a report covering several months at once, and sending to people without an email.
