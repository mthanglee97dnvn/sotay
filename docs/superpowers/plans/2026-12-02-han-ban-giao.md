# Delivery deadlines (Hạn bàn giao) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:**
- Per-wedding photo and video delivery deadlines.
- Assign an editor to each set.
- Mark a set delivered.
- Show a "Cần bàn giao" list.
- Apps Script reminder mails and Google Calendar events.

**Architecture:**
- Pure deadline, mail and event logic lives in `src/domain/deliver.ts`, used by the app and bundled into Code.gs.
- The app writes `photoBy`/`videoBy`/`photo.deliveredAt`/`video.deliveredAt` on the wedding, and admin settings on the org doc.
- `kiemTraGiao` in runtime.ts:
  - Does a full daily run (mails and calendar) at the first minute ≥ 07:00.
  - Every minute, does a calendar-only resync of weddings whose `serverAt` changed.

**Spec:** docs/superpowers/specs/2026-12-02-han-ban-giao-design.md

## Global Constraints
- Defaults are `deliverPhotoDays` 10, `deliverVideoDays` 25 and `deliverRemindDays` 2, each clamped to 1–90.
- Mail is internal only.
  - Sender name "MThanglee Studio".
  - Recipients are the owner (`Session.getEffectiveUser().getEmail()`) plus the assignee's email from payrollConfig, if it is set and the person is not hidden.
- Assignment is admin-only in the UI. Marking delivered is allowed for `canEdit()`.
- Apps Script has no `??=`, `||=` or `&&=`. Time zone is Asia/Ho_Chi_Minh. Add the calendar scope to appsscript.json.
- App size must stay ≤ 200KB gzip.
- No Firestore rules change: the org doc is admin-writable with any keys, and weddings accept any keys from `canEdit`.

## Review Focus
1. Backlog. On the first run, past-due deadlines send no mail and create no event (`deliverSince` = the first run day). Test in Task 4.
2. Delivered or cancelled/hidden/purged. The event is deleted and the mails stop. Test in Task 4.
3. Date change or reassignment. The event updates in place: one event per key, never duplicated. Test in Task 4.
4. Same day. A second daily run sends no second mail. Test in Task 4.
5. A wedding without `hasVideo` has no video deadline, mail or event. Test in Task 1.

---

### Task 1: Domain `src/domain/deliver.ts` + tests `test/deliver.test.ts`

**Produces:**
- `DeliverCfg { photoDays; videoDays; remindDays; since? }`
- `deliverCfg(org?: Partial<Org>): DeliverCfg`, which applies the defaults
- `type DKind = 'photo' | 'video'`
- `deadlines(w, cfg, today): { kind: DKind; due: string; left: number; delivered?: number }[]`
  - `left` = whole days from today to `due`.
  - Empty when there is no date.
  - Video only when `hasVideo`.
- `reminderFor(due, today, remindDays): 'before' | 'today' | 'late' | null`
  - `'before'` only exactly on `due − remindDays`.
  - `'today'` on `due`.
  - `'late'` on every day after `due`.
- `leftText(d)`: `còn n ngày` / `hạn hôm nay` / `trễ n ngày` / `Đã giao dd/mm`
- `deliverMail(w, kind, due, today, assignee?: string): { subject; body }`
  - Subjects: `Còn 2 ngày giao ảnh – A & B (hạn 04/12)`, `Hôm nay hạn giao video – A & B`, `Trễ 3 ngày giao ảnh – A & B`.
  - Body: as in the demo image.
    - If no assignee: `- Người chỉnh ảnh: chưa chia`, and the greeting becomes `Chào anh,`.
- `deliverEvent(w, kind, due, remindDays): { title; description; date: due }`
  - Title: `Hạn giao ảnh – A & B` / `Hạn giao video – A & B`.
  - Description: `Lễ <kind> dd/mm/yyyy · Mở Sổ Tay: https://sotay.mthangleestudio.com/`.

- [ ] Write the tests: the Review Focus 5 case, the three reminder kinds plus `null` on the off days, both mail subjects, the no-assignee greeting, and the event title. Run them RED, implement, run them GREEN, then commit.

### Task 2: Types, data, settings

**Files:**
- `src/domain/types.ts`:
  - Wedding gets `photoBy?`/`videoBy?: { id: string; name: string }`.
  - Org gets `deliverPhotoDays?`, `deliverVideoDays?`, `deliverRemindDays?`, `deliverSince?`.
- `src/data/org.ts`:
  - `deliverCfgSig = computed(...)`
  - `setDeliverDays(k, n)`, which clamps to 1–90 and writes with `updateDoc`.
- `src/data/weddings.ts`:
  - `setDelivered(w, kind, on)` saves `{ [kind]: { ...w[kind], deliveredAt } }`, removing the key when unmarking. It must not write undefined.
  - `setAssignee(w, kind, person | null)` saves `photoBy`/`videoBy`. Clearing uses `deleteField()`.
- [ ] Covered by Task 3's smoke. Commit together with Task 3.

### Task 3: UI

- `WeddingSheet` `DeliverBlock`:
  - Shown when the profile has an id and a date.
  - Assign select: admin only, options are the visible payroll people. Others see a text line `Người chỉnh ảnh: Hiếu Trần` or `chưa chia`.
  - Delivered button for `canEdit`. "Đã giao ảnh", or once marked, `Bỏ đánh dấu đã giao`.
  - It saves immediately, like consultDone does.
- `Upcoming` `DeliverList` section "Cần bàn giao" (shown when the filter is all and there is no search):
  - Lists open deadlines of ceremonies on or before today, not cancelled, most urgent first, limited to deadlines with `left >= -60`.
  - Pill class `due` when `left <= remind`, `late` when `left < 0`.
- `More` (admin): a "Hạn bàn giao" sub-screen with three number inputs (Ảnh / Video / Nhắc trước, all in ngày), saved on blur.
- CSS `.pill.due`, `.pill.late`.
- [ ] Smoke `deliver_ui`:
  - Seed a wedding at −8 days with `hasVideo`, and one at −12 without video.
  - Assert "Cần bàn giao" shows `Ảnh · còn 2 ngày` and `Ảnh · trễ 2 ngày`.
  - Open the profile, select Hiếu Trần, and assert the store has `photoBy.id`.
  - Press "Đã giao ảnh", assert `photo.deliveredAt` is a number and the row leaves the list.
  - Run as an editor-role user: no select, but the delivered button is visible.
- [ ] Run RED, implement, then GREEN on `npm test`, smoke, build and size. Commit.

### Task 4: Apps Script `kiemTraGiao`

- Called from `kiemTraPhieu` in its own try/catch, like kiemTraCong.
- Reads:
  - the org doc (`GET ${DB}/orgs/mthanglee`)
  - payrollConfig (from kiemTraCong's doc, or read once)
  - weddings via `runQuery` on collection `weddings` under `ORG_DOCS`:
    - **Daily:** `date >= today − videoDays − 60` and `date <= today`.
    - **Minute:** `serverAt > giaoMark − 2 min` (timestampValue).
- **Daily run:**
  - Triggers when `props.giaoDay != today` and the time is ≥ 07:00.
  - First time ever: write `org.deliverSince = today` through PATCH with `updateMask.fieldPaths=deliverSince`, and set `props.giaoDay`.
  - For each live wedding (not cancelled, hidden or purged), for each open deadline with `due >= since`:
    - If `reminderFor` gives a reminder and `giaoSent[key] != today`, mail, then set `giaoSent[key] = today` and save right away.
    - Then sync the calendar.
  - Prune `giaoSent` after 60 days. Set `giaoDay = today` at the end, only when no failure happened.
- **Minute run:** calendar sync for the changed weddings only.
- **Calendar sync per key** (`wid:kind`), with `giaoEvents` in props as `{ key: { id, sig } }`:
  - **Wanted** when the wedding is live, its date is ≤ today, the deadline is open, and `due >= since`.
  - **Wanted, no event:** create an all-day event with `CalendarApp.getDefaultCalendar().createAllDayEvent(title, new Date(due + 'T00:00:00+07:00'), { description, guests, sendInvites: true })`, then `removeAllReminders(); addPopupReminder(remindDays*24*60)`.
  - **Wanted, `sig` differs:** `getEventById`, then setTitle/setDescription/setAllDayDate/guest changes. If the event is missing, recreate it.
  - **Not wanted, but present:** `getEventById(id)?.deleteEvent()`, then drop the key.
  - `sig` = hash of title|due|guest.
- [ ] Sandbox tests in apps-script.test.ts (fake CalendarApp records create/update/delete, and the clock is pinned with `vi.setSystemTime`):
  - **G1:** the first run sets `deliverSince` and sends no mail for a deadline already past.
  - **G2:** before / today / late mails go to the owner plus the assignee. A second run the same day sends 0.
  - **G3:** an event is created once. Delivered → deleted. Date change → updated, not duplicated.
  - **G4:** a minute run after a `serverAt` change syncs the calendar but sends no mail.
  - **G5:** cancelled → event deleted.
  - Plus the existing syntax test.
- [ ] Add `https://www.googleapis.com/auth/calendar` to `tools/apps-script/appsscript.json`. Commit.

### Task 5: Release
- Final review by a fresh reviewer.
- Ask the owner before pushing.
- Paste Code.gs and appsscript.json. The owner runs and authorizes once (he must click Cho phép).
- Then push the app.
