# Chấm công emails — short design

**Why:** editors should get a mail when a set is logged for them and when the owner pays their month, so they can follow and check their pay.

**Approved (owner, 02/12):** approach 1, extending the existing Apps Script that already emails the owner about new client forms. Rejected:
- the app opens a mail draft (manual each time)
- the Firebase email extension (needs the paid plan)

Owner did not object to Claude's proposals:
- Only sets logged **from now on** are mailed. Edits and deletes send nothing.
- The "Đã trả tiền" mail carries the month's full statement.
- Voice: "mình" (studio) / "bạn" (editor).

## Design
- **Settings:** each editor gets an optional **Email** field (`PayPerson.email`). An editor without an email gets no mail. The field is saved on blur and must look like an email, otherwise it shows a field error.
- **Apps Script** (`kiemTraPhieu`, every minute, owner's token, sends with MailApp from the owner's Gmail, sender name "MThanglee Studio"). After the forms check, it runs `kiemTraCong`:
  - Reads `orgs/mthanglee/payrollConfig/main` and the `payroll` entries.
  - **New set mail:**
    - Sent for each entry whose `createdAt` is after the script's start mark `congSince`, which is set on the first run so older sets are never mailed.
    - Skipped if the entry is already in the sent list (Script Properties, pruned after 40 days) or the person has no email.
    - Subject: `Chấm công <dd/mm>: <item> – <money>`.
    - Body: greeting, the line, and the month so far (n bộ – total).
  - **Paid mail:**
    - Sent for each `paid[month][personId]` timestamp not yet mailed (Script Properties map).
    - Subject: `Đã thanh toán công tháng mm/yyyy – <total>`.
    - Body: greeting, total, and the full statement (same lines as Copy bảng).
    - Unmarking sends nothing. Marking again sends again.
  - Failures are logged and retried next minute. A run that failed throws, so Google emails the owner (as today).
- **Mail text** comes from pure functions in `domain/payroll.ts` (`entryMail`, `paidMail`), so it is unit-tested.
- **No security-rules change:** `payrollConfig` already accepts any fields from the admin, and the script uses the owner's token.
- **Install:** the owner's existing script gets the new `Code.gs`. Claude pastes it in the Apps Script editor in the built-in browser; the owner presses Save. The trigger already exists.

## Left to the builder
The exact wording within the voice above.
