# Hợp đồng ký điện tử Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Studio sends a contract link; the client reads and signs it with a finger on their phone; both sides download the same signed PDF.

**Architecture:** A frozen contract snapshot is stored at `contracts/{token}`, following the existing `invites/{token}` pattern (public get by token, narrow client update enforced by rules). A new client page `hop-dong.html` renders and signs it. A lazily loaded `contractPdf()` builds the PDF in the browser from the snapshot, so the studio and the client produce identical files.

**Tech Stack:** Vite + Preact + @preact/signals, Firestore (fake in mock mode), pdf-lib + @pdf-lib/fontkit, Tinos font (Apache 2.0, metric-compatible with Times New Roman).

**Spec:** `docs/superpowers/specs/2026-12-08-hop-dong-ky-dien-tu-design.md`

## Global Constraints
- No Cloud Functions, no SMS, no paid Firebase plan.
- Client page ≤ 80KB gzip (checked by `npm run size`). pdf-lib, fontkit and fonts load only when "Tải hợp đồng (PDF)" is pressed.
- Client-facing copy uses "mình" / "bạn" / "hai bạn", never "anh chị".
- The client page uses the dark theme from DESIGN.md. Every animation is off under `prefers-reduced-motion`.
- Message text: `Chào bạn! Mình gửi hai bạn hợp đồng chụp ảnh, bạn đọc kỹ rồi ký giúp mình ngay trên điện thoại nhé 🥰\n<url>`.
- URL shape: `https://sotay.mthangleestudio.com/hop-dong.html#<token>`. The token is `newToken()` from `domain/invite.ts`.
- The .docx download stays.
- Never push. Commits go on branch `hop-dong`.

## Review Focus
1. **Client opens an old link after the studio re-sent.** They must see "Hợp đồng này đã được thay bằng bản mới", not a signable page. Pinned in Task 2 rules tests and Task 6 state test.
2. **Double tap on Gửi, or a second device signing after the first.** The second write must fail on the rules (`status` is no longer `sent`), and the page shows the signed state. Pinned in Task 2.
3. **Empty or near-empty signature.** Gửi stays disabled until the pad has at least 20 points and the typed name has at least 2 words. Pinned in Task 4/6.
4. **Vietnamese diacritics in the PDF** (Ữ, ặ, ộ, đ). The text extracted from the PDF must contain the exact strings. Pinned in Task 5.
5. **Huge signature PNG.** The pad exports at most 600×240 px. The rules cap each sig string at 200000 chars. Pinned in Task 2 and Task 4.

---

### Task 1: Frozen contract snapshot (domain)

**Files:**
- Create: `web/src/domain/contractSign.ts`
- Test: `web/test/contract-sign.test.ts`

**Interfaces:**
- Consumes: `contractText(w, c): ContractText`, `ContractInput` from `domain/contract.ts`.
- Produces:
  - `interface Frozen { c: ContractInput; t: ContractText; wedding: { bride: string; groom: string; date: string } }`
  - `interface ContractDoc { org: string; weddingId: string; frozen: Frozen; hash: string; studioSig: string; status: 'sent'|'signed'|'void'; sentAt: unknown; clientName?: string; clientSig?: string; signedAt?: unknown; ua?: string }`
  - `freeze(w: Wedding, c: ContractInput): Frozen`
  - `contractHash(f: Frozen): Promise<string>`: SHA-256 hex via `crypto.subtle` over JSON with keys sorted recursively.
  - `contractCode(token: string): string`: first 8 chars of the token, upper-cased, formatted `XXXX-XXXX`.
  - `signMessage(url: string): string`: the exact copy from Global Constraints.
  - `signUrl(token: string): string`
  - `nameOk(s: string): boolean`: true for ≥ 2 words after trim.

- [ ] Step 1: Write tests.
  - `contractHash` is equal for the same Frozen built with a different key order, and differs when `t.total` changes.
  - `contractCode('abcdEFGH123…')` returns `'ABCD-EFGH'`.
  - `signMessage(u)` ends with `'\n' + u` and contains "hai bạn".
  - `nameOk('Anh')` is false; `nameOk(' Phan Bùi ')` is true.
  - `freeze` keeps `t.total === contractText(w,c).total`.
- [ ] Step 2: `npx vitest run test/contract-sign.test.ts` and confirm it fails.
- [ ] Step 3: Implement.
- [ ] Step 4: Run again and confirm it passes.
- [ ] Step 5: Commit `Hợp đồng ký: bản chốt + mã băm`.

### Task 2: Firestore rules

**Files:**
- Modify: `firestore.rules` (new `match /contracts/{token}` beside `invites`; add `'settings'` to the org sub-collections list with `canEdit` write / `isMember` read)
- Test: `web/test/rules.test.ts` (new `describe('contracts')`)

**Interfaces:** Produces the rules Task 3 and Task 6 write against.
- `contracts/{token}`:
  - get: anyone. list: `canEdit(org)`.
  - create: `canEdit(org)` with `status == 'sent'`.
  - delete: never.
  - studio update: `canEdit(org)`, org unchanged, and either only `status` changes `sent → void`, or the doc is still `sent`.
  - client update: allowed only when `resource.data.status == 'sent'`. Changed keys must be exactly `['status','clientName','clientSig','signedAt','ua']`, with:
    - `status == 'signed'`;
    - `signedAt == request.time`;
    - `clientName` a string of 3–100 chars;
    - `clientSig` a string starting `data:image/png;base64,`, ≤ 200000 chars;
    - `ua` a string ≤ 300 chars.
  - A signed doc cannot be changed by anyone.

- [ ] Step 1: Write tests.
  - Anon client signs a `sent` doc (succeeds).
  - Signs again after signed (fails).
  - Signs a `void` doc (fails).
  - Changes `frozen` (fails).
  - `clientSig` of 200001 chars (fails).
  - Editor voids a sent doc (succeeds).
  - Editor edits a signed doc (fails).
  - Anon list (fails).
  - Viewer creates (fails).
- [ ] Step 2: `npm run test:rules` and confirm it fails. If the emulator cannot start here (no Java), note it in the commit message and rely on the Task 3 fake tests plus a careful read.
- [ ] Step 3: Implement the rules.
- [ ] Step 4: Run the rules tests and confirm they pass.
- [ ] Step 5: Commit.

### Task 3: Data layer

**Files:**
- Create: `web/src/data/contracts.ts`
- Test: `web/test/contracts.test.ts` (uses `test/fakes/firestore.ts` like `invites.test.ts`)

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `sendContract(w: Wedding, c: ContractInput, studioSig: string): Promise<{ token: string; url: string }>`: sets every earlier `sent` contract of `w.id` to `void`, then creates the new doc with `sentAt: serverTimestamp()`.
  - `latestContract(weddingId: string, cb: (d: (ContractDoc & { token: string }) | null) => void): () => void`: onSnapshot of the newest non-void contract.
  - `loadStudioSig(): Promise<string | null>` and `saveStudioSig(png: string): Promise<void>` at `orgs/{ORG}/settings/sign` field `png`.
  - `signContract(token: string, clientName: string, clientSig: string): Promise<void>`: used by the client page; writes exactly the Task 2 client keys.

- [ ] Step 1: Write tests.
  - After two sends for the same wedding, the first is `void` and the second is `sent` with a matching hash.
  - `latestContract` returns the second.
  - The studio sig round-trips.
  - `signContract` sets `status:'signed'` and trims `clientName`.
- [ ] Step 2: Run the tests and confirm they fail.
- [ ] Step 3: Implement.
- [ ] Step 4: Run the tests and confirm they pass.
- [ ] Step 5: Commit.

### Task 4: Signature pad

**Files:**
- Create: `web/src/ui/SignPad.tsx`, styles appended to `web/src/styles.css` (section `/* Ký tên */`)
- Test: `web/test/signpad.test.ts` for the pure helper only

**Interfaces:**
- Produces:
  - `<SignPad onChange={(png: string | null) => void} label="Ký tên" />`: a canvas with pointer events and `touch-action:none`, plus a "Ký lại" button. It emits `null` until ≥ 20 points are drawn.
  - `exportSize(w: number, h: number, dpr: number): { w: number; h: number }`: caps the output at 600×240, keeping the aspect ratio.
- The ink is Swan Wing `#F5F0E9` on screen. The exported PNG is black ink on a transparent background, so it prints well in the PDF. The stroke is smoothed with quadratic curves between midpoints.

- [ ] Step 1: Write a test: `exportSize(390, 156, 3)` returns `{ w: 600, h: 240 }`.
- [ ] Step 2: Run it and confirm it fails.
- [ ] Step 3: Implement.
- [ ] Step 4: Run it and confirm it passes.
- [ ] Step 5: Commit.

### Task 5: PDF builder

**Files:**
- Create: `web/src/ui/contractPdf.ts`; fonts in `web/public/fonts/` (Tinos Regular, Bold, Italic, BoldItalic TTF, subset to Latin plus Vietnamese with `pyftsubset`)
- Modify: `web/package.json` (add `pdf-lib`, `@pdf-lib/fontkit`)
- Test: `web/test/contract-pdf.test.ts`

**Interfaces:**
- Consumes: `ContractDoc` (Task 1); fonts are loaded via an injected `loadFont(name: string): Promise<Uint8Array>` so tests read them from disk.
- Produces:
  - `contractPdf(d: ContractDoc, code: string, loadFont?): Promise<Uint8Array>`
  - `pdfName(d: ContractDoc): string`: `t.fileName` with `.docx` replaced by `.pdf`.
- Layout follows the .docx v3 metrics:
  - Letter page; margins left 56.8pt, right 51pt, top 72.6pt.
  - Body 12pt; title 18pt bold.
  - Line heights: 20.7pt for the parties and opening, 13.8pt for the package list, 16pt on page 2.
  - The price table spans the full text width with 2 equal columns.
  - Page number bottom right, 10pt.
  - Line wrapping is done with the measured font widths.
- After the "Trách nhiệm" section comes a signature block of two columns, "ĐẠI DIỆN STUDIO" and "KHÁCH HÀNG". Each column has its signature image (max 150×60pt) and a name under it: "Lê Minh Thắng" for the studio, `clientName` for the client.
- Footer line, 8pt grey: `Mã hợp đồng <code> · Khách ký lúc HH:mm dd/mm/yyyy · Mã kiểm tra <first 16 of hash>`.

- [ ] Step 1: Write tests. Build the PDF for a signed fixture, write it to a temp file, then run `pdftotext -layout` on it. The text must contain:
  - `HỢP ĐỒNG CHỤP ẢNH`
  - `Phan Bùi Trung Anh`
  - `18.580.000 vnđ`
  - `ĐẠI DIỆN STUDIO`
  - `Mã hợp đồng ABCD-EFGH`

  The page count must be 2 or 3. Building the same input twice must give byte-identical output (set a fixed CreationDate and ModDate).
- [ ] Step 2: Run it and confirm it fails.
- [ ] Step 3: Implement. Load fonts with `fetch('/fonts/…')` by default. Set the PDF metadata title, author "MThanglee Studio", and the fixed dates from `sentAt`.
- [ ] Step 4: Run it and confirm it passes. Render the PDF with `pdftoppm` and look at both pages.
- [ ] Step 5: Commit.

### Task 6: Client signing page

**Files:**
- Create: `web/hop-dong.html` (copy of `form.html` head, dark `data-theme`, title "Hợp đồng chụp ảnh – MThanglee Studio"), `web/src/sign/main.tsx`, `web/src/sign/SignApp.tsx`, `web/src/sign/ContractView.tsx`
- Modify: `web/vite.config.ts` (add `sign: root + 'hop-dong.html'` to `input`), `web/scripts/size.mjs` (budget 80KB for the sign entry), `web/test/smoke.py` (new client case)

**Interfaces:**
- Consumes: Tasks 1, 3, 4, 5. `ContractView({ f: Frozen, studioSig, clientSig?, clientName? })` renders the contract as HTML. Task 7 reuses it for the studio preview.
- States: `loading | missing | error | void | sign | signed`.
  - `void` shows "Hợp đồng này đã được thay bằng bản mới. Bạn mở link mới mình gửi nhé!"
  - `signed` shows "Hai bạn đã ký lúc … Cảm ơn hai bạn!" and the "Tải hợp đồng (PDF)" button. That button lazily imports `../ui/contractPdf`. On phones it uses `navigator.share` with the file, otherwise `<a download>`, the same as ContractSheet.
- Bottom of `sign`: a "Họ tên người ký" input, the checkbox "Mình đã đọc kỹ và đồng ý với nội dung hợp đồng", the SignPad, and the button "Ký và gửi hợp đồng". The button is disabled until `nameOk && checked && png`. On a failed write it re-reads the doc: if it is now signed or void, show that state; otherwise alert "Chưa gửi được. Bạn kiểm tra mạng rồi bấm gửi lại giúp mình nhé!"

- [ ] Step 1: Add smoke cases in mock mode:
  - Seed a sent contract, open `/hop-dong.html#<token>`, check that "Trọn gói ngày cưới nâng cao" is visible and the button is disabled.
  - Type a name, tick the box, draw a stroke via mouse events, submit, and expect "đã ký".
  - Open a void token and expect "thay bằng bản mới".
- [ ] Step 2: Run `npm run smoke` and confirm it fails.
- [ ] Step 3: Implement.
- [ ] Step 4: Run `npm run smoke` and `npm run size`; both pass.
- [ ] Step 5: Commit.

### Task 7: Studio side in ContractSheet

**Files:**
- Modify: `web/src/ui/ContractSheet.tsx`
- Test: `web/test/smoke.py` (studio case)

**Interfaces:** Consumes Tasks 3–6.
- If `loadStudioSig()` is null, the first press of "Gửi link ký" opens a small "Ký mẫu của studio" step (SignPad + "Lưu chữ ký"), then continues.
- "Gửi link ký" calls `sendContract`, copies `signMessage(url)` to the clipboard, and on phones offers `navigator.share({ text })`. Toast: "Đã copy tin nhắn, anh dán gửi khách nhé".
- Status row from `latestContract`:
  - "Đã gửi – chờ khách ký" with a "Copy lại link" button;
  - or "Khách đã ký lúc HH:mm dd/mm" with "Tải PDF".
- The existing "Tải hợp đồng (.docx)" button stays.

- [ ] Step 1: Add a smoke case: open a wedding → Soạn hợp đồng → Gửi link ký → sign the studio sample → the status shows "chờ khách ký". Sign through the client page, return, and the status shows "đã ký".
- [ ] Step 2: Run it and confirm it fails.
- [ ] Step 3: Implement.
- [ ] Step 4: Run `npm test`, `npm run smoke` and `npx tsc --noEmit -p .`; all pass.
- [ ] Step 5: Commit.

### Task 8: Demo

- [ ] Build mock. Record a 390px phone video of the whole flow: studio sends, then the client opens, reads, signs and downloads the PDF. Take screenshots of each state and render the PDF pages.
- [ ] Look at every frame and page yourself. Fix anything off. Send the video, screenshots and PDF to anh Thắng. Do not push.
