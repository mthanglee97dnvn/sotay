# Delivery deadlines: mail reminders and Google Calendar (design)

## Why
The contract promises photos **10 days** after the ceremony and video **20–25 days** after (video only when the job has filming). The owner wants the team to stop missing these dates:
- Reminder emails go to him and to the editor responsible for that set.
- Each couple's deadline appears on Google Calendar before it is due.

The reminders are internal only. Clients are never mailed.

## Goals
- Compute each ceremony's photo deadline (`date + photoDays`) and, if `hasVideo`, its video deadline (`date + videoDays`).
- The owner assigns a **Người chỉnh ảnh** and a **Người dựng video** per wedding, picked from the Chấm công editor list, which already holds emails. He can assign before or after the ceremony.
- Reminder mails go to the owner plus the assigned editor:
  - `remindDays` days before the deadline;
  - on the deadline day if the set is still not delivered;
  - every morning after that until it is delivered.
- When a set is marked delivered, its reminders stop and its calendar event is removed.
- The owner's Google Calendar gets an all-day event on each deadline: "Hạn giao ảnh – A & B" or "Hạn giao video – A & B".
  - The assigned editor is invited as a guest, so it shows on their calendar with Google's own reminder.
  - Events follow changes. A new date, a new assignee or a cancelled/hidden wedding updates or removes the event.
- It must run even when nobody opens Sổ Tay.

## Non-goals
- No mails or calendar invites to clients.
- No new paid services. The app stays on the free Firebase plan.

## Anti-goals
- Spamming the team about weddings that were delivered long ago (old data has no delivered mark).
- Two calendar events for the same deadline.

## Constraints
- Free Firebase Spark plan, so no Cloud Functions. The only server is the owner's Apps Script, which runs every minute and uses his token for Firestore REST.
- Read budget is 50K reads a day for the whole app.
- Apps Script V8 rejects `??=`, `||=` and `&&=`. There is a test for this.
- Client-facing copy uses mình/bạn. Internal mails may address the editor as "bạn" and sign "MThanglee Studio", as the Chấm công mails do.
- `payrollConfig` (people and emails) is admin-only in the rules. Non-admin members can't read the editor list.

## Approaches (owner picked 1 on 02/12)
1. **Chosen: Apps Script does mail and calendar.**
   - Once a day it reads the weddings in the window, sends due reminders, and keeps one calendar event per deadline in the owner's calendar, with the assignee as a guest.
   - It runs without the app open.
   - It needs the owner to re-authorize the script once with the Calendar permission.
2. **Rejected: the app creates "Giao ảnh" tasks** and reuses the existing task → Google Calendar sync. The calendar only updates when someone opens the app, it only reaches app users' calendars, and editors may not use Sổ Tay.
3. **Rejected: mail only, no calendar.** This misses half of the request.

## Design

### Data (Firestore)
- **Wedding** gets two new optional fields:
  - `photoBy?: { id: string; name: string }`
  - `videoBy?: { id: string; name: string }`
  - `id` is the `PayPerson.id` from `payrollConfig`. `name` is a copy, so non-admins can see who is assigned.
- **Delivered marks** reuse the existing `photo.deliveredAt` and `video.deliveredAt` (`Product`). The link stays optional.
- **Settings on the org doc** (admin edits them in Thêm → Hạn bàn giao):
  - `deliverPhotoDays`, default 10
  - `deliverVideoDays`, default 25 (the later end of the 20–25 range)
  - `deliverRemindDays`, default 2
  - `deliverSince`: a `YYYY-MM-DD` date written automatically the first time the script runs the deadline check. Ceremonies before `deliverSince − videoDays` are ignored, and a deadline already passed on that first day is never mailed. This prevents the backlog spam.
- **Rules:** weddings already accept any fields from members who can edit. The org doc rules must allow the admin to write the new keys. The builder checks this and updates the rules if needed; the owner then publishes them in the console.

### App (Sổ Tay)
- **Wedding sheet:** a new card "Bàn giao", shown when the profile has a date.
  - Ảnh: deadline line `Hạn giao ảnh: 14/12 (còn 3 ngày)`, or `trễ 2 ngày`, or `Đã giao 12/12`.
  - Assignee select `Người chỉnh ảnh`. Admin only, with options from the visible payroll people. Others see the name read-only.
  - Button **Đã giao ảnh**, or **Bỏ đánh dấu đã giao** once it is marked.
  - The same block for video when `hasVideo`.
  - Marking delivered saves immediately, like consultDone does today, and does not wait for the sheet's Save button.
- **Upcoming list:** rows show a small chip `Giao ảnh còn 2 ngày` or `Trễ giao ảnh 1 ngày` once within `remindDays` of a deadline or past it.
- **Settings:** a small screen under Thêm for the three numbers, with limits 1–90 days.

### Apps Script (`kiemTraPhieu` → new `kiemTraGiao`)
- **Once per day:** from the first run at or after 07:00 Asia/Ho_Chi_Minh, tracked with a script property `giaoDay = YYYY-MM-DD`. It also runs again within a minute whenever the owner changes an assignment or a delivered mark. The app writes `org.deliverDirty = now`, and the script compares it with the property `giaoDirty`. This dirty run only syncs calendar events and sends no reminder mails.
- **Read:** weddings with `date >= today − videoDays − 30` and `date <= today` (one range query on `date`), plus the org doc and `payrollConfig`.
- **For each non-cancelled, non-hidden, non-purged wedding:** work out its photo deadline, and its video deadline if `hasVideo`.
  - **Mail:** a deadline gets a mail when it is not delivered, is on or after `deliverSince`, and today is `deadline − remindDays`, or `deadline`, or later.
    - Recipients are the owner plus the assignee's email if there is one.
    - At most one mail per (wedding, kind) per day, tracked in the property `giaoSent` = `{ "wid:photo": "YYYY-MM-DD" }` and pruned after 60 days.
    - **Subject:**
      - `Còn 2 ngày giao ảnh – A & B (hạn 14/12)`
      - `Hôm nay hạn giao ảnh – A & B`
      - `Trễ 3 ngày giao ảnh – A & B`
    - **Body:**
      - greeting
      - kind and date of the ceremony
      - deadline
      - assignee, or "chưa chia người chỉnh"
      - link to Sổ Tay
      - signature "MThanglee Studio"
  - **Calendar** (`CalendarApp.getDefaultCalendar()`):
    - One all-day event per open deadline, titled `Hạn giao ảnh – A & B` or `Hạn giao video – A & B`.
    - The description holds the ceremony date and a link to Sổ Tay.
    - It is tagged with the tag `sotayGiao = wid:photo`.
    - Assignee email as guest, popup reminder at `remindDays` days.
    - Updated when the date, title or guest changes.
    - Deleted when delivered, cancelled, hidden or purged, or when the wedding leaves the window.
    - The event id map is kept in the property `giaoEvents` = `{ "wid:photo": eventId }`, so the script never searches the whole calendar.
- **Errors:** same as today. Log per item, keep going, throw at the end so Google emails the owner.
- **Permissions:** `appsscript.json` adds `https://www.googleapis.com/auth/calendar`. The owner must open the script once, run `caiDat` (or any function) and click **Cho phép**. The agent pastes the code but cannot grant consent.

### Pure functions (unit-tested, in `src/domain/deliver.ts`)
- `deadlines(w: Wedding, cfg): { kind: 'photo' | 'video'; due: string; delivered: boolean }[]`
- `reminderFor(due: string, today: string, remindDays: number): 'before' | 'today' | 'late' | null`
- `deliverMail(w, kind, due, today, assigneeName?)` → `{ subject, body }`
- `eventFor(w, kind, due, guest?)` → `{ title, description, date, guests }`

## Left to the builder
- Exact styling of the Bàn giao card and the chip, using existing classes.
- How the dirty-run trigger field is named and written.
- Script-side batching details.

## Calls made by Claude (owner to check)
- Video deadline uses 25 days, the later end of the 20–25 range.
- Reminders start 2 days before, then the deadline day, then daily until delivered.
- The deadline rule applies to every ceremony kind (Cưới, Đính hôn, Tiệc báo hỷ).
- Weddings whose deadline had already passed when the feature launches are ignored. Only deadlines from launch day on are reminded.
- Only the admin assigns editors, because the editor list is admin-only. **Any member who can edit** (admin or editor role) can mark a set delivered or undo it. (Pending: the owner confirms who marks delivered.)
- **Delivered** means the "Đã giao" button was pressed (`deliveredAt` is set). Sổ Tay has no link field today. The card offers an optional "Link đã giao" input next to the button, and pasting a link does not by itself mark the set delivered.
- **Calendar events follow the mail rule.** Deadlines before `deliverSince`, or already past on the first run, get no event, so there is no burst on launch.
- **The script writes only its own org fields** (`deliverSince`) through a Firestore `updateMask`, so it never overwrites settings the app saves.
- Hidden, email-less or unassigned editors: the mail goes to the owner only. The owner as assignee is not added as a calendar guest.
- MailApp stays as the sender unless the owner also asks to switch to GmailApp for deliverability. That is a separate permission decision.
