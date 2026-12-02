# Chấm công "Gửi báo cáo" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a per-person "Gửi báo cáo" button that makes the Apps Script mail that editor the month's statement within about 1–2 minutes.

**Architecture:**
- The app writes `payrollConfig.report[month][personId] = Date.now()`.
- `kiemTraCong` gets a third loop, mirroring the paid loop, that mails `reportMail` once per request timestamp.
- The mail text is a pure domain function.

**Tech Stack:** Preact + signals, Firestore (fake in tests), Apps Script bundle (vitest vm sandbox), Python Playwright smoke.

**Spec:** docs/superpowers/specs/2026-12-02-cham-cong-bao-cao-design.md

## Global Constraints
- Copy: "MThanglee Studio" (never "mình"), "bạn" for the editor.
- Mail subject: `Báo cáo công tháng mm/yyyy – <total>`.
- Mail body status must be one of:
  - `chưa thanh toán`
  - `đã thanh toán dd/mm`
  - `đã thanh toán dd/mm, k bộ ghi sau chưa thanh toán`
- Apps Script bundle: no `??=`, `||=` or `&&=` (an existing test checks this).
- App size ≤ 200KB gzip. Free plan; no rules change.

## Review Focus
1. The owner presses twice quickly. The second press is a new timestamp, so two mails go out. This is expected (re-send is allowed). Test it in Task 2.
2. A person with no email has a report requested by an old config. The script skips it and still marks it sent, so it never retries forever. Test it in Task 2.
3. A report is requested for a month with no sets for that person. The script sends nothing and marks it sent. Test it in Task 2.
4. A mail failure leaves the key unsent, so it is retried next run, and other loops still run. Test it in Task 2.
5. The UI hides the button when the person has no email and shows the hint instead. Test it in Task 3 smoke.

---

### Task 1: `reportMail` text

**Files:** Modify `web/src/domain/payroll.ts`. Test `web/test/payroll.test.ts`.

**Interfaces:**
- Produces `reportMail(row: PayRow, month: string, cfg: PayConfig): { subject: string; body: string }`.
- Produces `PayConfig.report?: Record<string, Record<string, number>>`.

- [ ] Test `reportMail` for three cases, using the existing fixtures in payroll.test.ts:
  - **Unpaid:** subject `Báo cáo công tháng 11/2026 – <money(total)>`. Body lines, in order:
    - `Chào <name>,`
    - `''`
    - `MThanglee Studio gửi bạn bảng công tháng 11/2026: n bộ – total (chưa thanh toán).`
    - `''`
    - `Chi tiết:`
    - the set lines (same as paidMail)
    - `''`
    - `Có gì chưa đúng bạn trả lời mail này cho MThanglee Studio nhé.`
    - `''`
    - `MThanglee Studio`
  - **Paid at a ts on 05/12 with no later sets:** `(đã thanh toán 05/12)`.
  - **Paid, with 1 set whose createdAt is after the paid ts:** `(đã thanh toán 05/12, 1 bộ ghi sau chưa thanh toán)`.
- [ ] Run `npx vitest run test/payroll.test.ts`. It should FAIL because `reportMail` is not exported.
- [ ] Implement it. Use `paidState` for the status, and format dd/mm from local Date (the same as the UI's paid line).
- [ ] The same test now passes. Commit.

### Task 2: Apps Script report loop

**Files:** Modify `web/scripts/apps-script/runtime.ts` and regenerate `tools/apps-script/Code.gs` (the test rebuilds it). Test `web/test/apps-script.test.ts`.

**Interfaces:**
- Consumes `reportMail` and `cfg.report`.
- Script property: `congReportSent` (key `month:pid` → at).

- [ ] Add tests, using the existing cong sandbox:
  - **R1:** `report` 2026-11 for a person with an email, at > congSince. Exactly 1 mail goes out, with subject `Báo cáo công tháng 11/2026 – …` and name `MThanglee Studio`. A second run sends 0.
  - **R2:** a new `at` for the same key sends again.
  - **R3:** a person without an email, or a month with no sets for them, sends 0 mails and the key is stored.
  - **R4:** with `mailThrowsOn: 1`, the run throws and the key is not stored. The next run sends.
- [ ] Run them and watch them FAIL.
- [ ] Implement the loop after the paid loop:
  - Save right after each send.
  - Prune it with `keepFrom`, the same as paidSent.
- [ ] Run `npm test`: all pass, including the no-logical-assignment check. Commit.

### Task 3: Button in Chấm công

**Files:** Modify `web/src/ui/Payroll.tsx` and `web/src/data/payroll.ts` (the listener keeps `report`; the `savePayList` key type allows `'report'`). Test `web/test/smoke.py`, adding a `payroll_report()` case.

**Interfaces:**
- Consumes `savePayList('report', …)`, `toast` and `confirm`.

- [ ] Add smoke `payroll_report`. Seed a person with an email and one without, each with sets in the shown month.
  - For the person with an email:
    - Open them. Accept the dialog and check it reads `Gửi báo cáo tháng mm/yyyy cho <name> (<email>): n bộ – <money>?`.
    - Click `Gửi báo cáo cho <name>`.
    - Assert `window.__store.get('orgs/mthanglee/payrollConfig/main').report[month][pid]` is a number.
    - Assert the toast `Đã gửi, <name> sẽ nhận mail trong 1–2 phút`.
    - Assert the header shows `Gửi báo cáo dd/mm hh:mm`.
  - For the person without an email: no button, and the hint `Chưa có email – thêm trong Thêm → Chấm công` is shown.
  - Dismissing the dialog writes nothing.
- [ ] Run `npm run build:mock && npm run smoke` and watch it FAIL.
- [ ] Implement it:
  - The button goes after "Copy bảng".
  - The sent line goes inside the header `.grow`, in the same style as `.pay-paid`.
  - Use 2-digit hh:mm.
- [ ] Run `npm test`, `npm run build`, `npm run size`, and smoke: all pass. Take a 390px screenshot for the owner. Commit.
