// Runs inside Google Apps Script (V8). Bundled into tools/apps-script/Code.gs.
import { buildEmail } from '../../src/domain/notify'
import { answersSig } from '../../src/domain/invite'
import { assignMail, deadlines, deliverCfg, deliverEvent, deliverMail, reminderFor, tracked, LATE_MAX, type DKind } from '../../src/domain/deliver'
import { addDays, todayVN } from '../../src/domain/vn-date'
import type { Org, Wedding } from '../../src/domain/types'
import { entryMail, monthOf, monthTotals, paidMail, reportMail, type PayConfig, type PayEntry, type PayRow } from '../../src/domain/payroll'

declare const CalendarApp: any, ScriptApp: any, UrlFetchApp: any, MailApp: any, Session: any, Logger: any, LockService: any, CacheService: any, PropertiesService: any

const DB = 'https://firestore.googleapis.com/v1/projects/sotay-mthanglee/databases/(default)/documents'

type FsValue = { stringValue?: string; integerValue?: string; booleanValue?: boolean; timestampValue?: string; nullValue?: null; mapValue?: { fields?: Record<string, FsValue> }; arrayValue?: { values?: FsValue[] } }
function decode(v: FsValue): unknown {
  if ('stringValue' in v) return v.stringValue
  if ('integerValue' in v) return Number(v.integerValue)
  if ('doubleValue' in v) return Number((v as { doubleValue?: number }).doubleValue)
  if ('booleanValue' in v) return v.booleanValue
  if ('timestampValue' in v) return v.timestampValue
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue?.fields || {}).map(([k, x]) => [k, decode(x)]))
  if ('arrayValue' in v) return (v.arrayValue?.values || []).map(decode)
  return null
}

function call(url: string, method: string, payload?: unknown, allow404 = false) {
  const r = UrlFetchApp.fetch(url, {
    method, contentType: 'application/json', muteHttpExceptions: true,
    // Bill the call to the Sổ Tay project (the script's own default project has no Firestore API).
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Goog-User-Project': 'sotay-mthanglee' },
    ...(payload ? { payload: JSON.stringify(payload) } : {}),
  })
  const code = r.getResponseCode()
  if (allow404 && code === 404) return null
  if (code < 200 || code >= 300) throw new Error(`${method} ${code}: ${String(r.getContentText()).slice(0, 200)}`)
  return JSON.parse(r.getContentText() || '{}')
}

const MARGIN_MS = 5 * 60 * 1000

/** One check: email every newly submitted form whose answers haven't been emailed yet.
 *  Throws when anything failed, so Google emails the owner about the failed run. */
export function kiemTraPhieu() {
  const lock = LockService.getScriptLock()
  if (!lock.tryLock(0)) return // another run is still going
  try {
    const props = PropertiesService.getScriptProperties()
    const cache = CacheService.getScriptCache()
    const startedAt = new Date()
    const last = props.getProperty('lastCheck')
    const since = new Date((last ? Date.parse(last) : startedAt.getTime() - 24 * 3600 * 1000) - MARGIN_MS).toISOString()
    // One range filter needs no composite index; org/status are checked below.
    // If the forms can't be read at all, chấm công still runs before the error is reported.
    let rows: any[] = []
    try {
      rows = call(`${DB}:runQuery`, 'post', {
      structuredQuery: {
        from: [{ collectionId: 'invites' }],
        where: { fieldFilter: { field: { fieldPath: 'submittedAt' }, op: 'GREATER_THAN', value: { timestampValue: since } } },
      },
      })
    } catch (e) { for (const f of [kiemTraCong, kiemTraGiao]) try { f(props) } catch (c) { Logger.log(String(c)) } throw e }
    const to = Session.getEffectiveUser().getEmail()
    let failed = 0
    for (const row of rows || []) {
      try {
        const d = row.document
        if (!d) continue
        const id = String(d.name).split('/invites/')[1]
        const inv = decode({ mapValue: { fields: d.fields } }) as { org?: string; status?: string; kind?: string; answers?: Record<string, string>; appliedAt?: unknown; notifiedSig?: string }
        if (inv.org !== 'mthanglee' || inv.status !== 'submitted') continue
        const sig = answersSig(inv.answers || {})
        if (inv.notifiedSig === sig) continue
        const key = 'sent:' + id + ':' + sig
        if (!cache.get(key)) {
          const mail = buildEmail(inv)
          if (!mail) continue
          MailApp.sendEmail({ to, subject: mail.subject, body: mail.body, name: 'Sổ Tay MThanglee' })
          cache.put(key, '1', 6 * 3600)
        }
        call(`${DB}/invites/${encodeURIComponent(id)}?updateMask.fieldPaths=notifiedSig`, 'patch', { fields: { notifiedSig: { stringValue: sig } } })
      } catch (e) { failed++; Logger.log('Lỗi khi báo một phiếu: ' + e) }
    }
    // Chấm công mails don't wait on the forms: a form that keeps failing must not hold them back.
    let congError = ''
    try { kiemTraCong(props) } catch (e) { congError = String(e) }
    try { kiemTraGiao(props) } catch (e) { congError = [congError, String(e)].filter(Boolean).join('. ') }
    if (failed) throw new Error(`Có ${failed} phiếu chưa báo được, lần sau sẽ thử lại` + (congError ? `. ${congError}` : ''))
    props.setProperty('lastCheck', startedAt.toISOString())
    if (congError) throw new Error(congError)
  } finally { lock.releaseLock() }
}

const ORG_DOCS = `${DB}/orgs/mthanglee`
const CONG_MARGIN_MS = 30 * 60 * 1000
/** How long sent marks are kept; must be longer than the query margin. */
const CONG_KEEP_MS = 2 * 24 * 3600 * 1000

/** Chấm công: mail the editor when a set is logged for them (from the first run on), when their month is marked paid,
 *  and when the owner presses "Gửi báo cáo". */
function kiemTraCong(props: any) {
  const cfgDoc = call(`${ORG_DOCS}/payrollConfig/main`, 'get', undefined, true)
  if (!cfgDoc) return // chấm công not set up yet
  const cfg = decode({ mapValue: { fields: cfgDoc.fields } }) as PayConfig
  const now = Date.now()
  const since = Number(props.getProperty('congSince') || 0)
  if (!since) { props.setProperty('congSince', String(now)); props.setProperty('congMark', String(now)); return } // first run: older sets are never mailed
  // Free plan: 50,000 reads a day for everything. Only sets created since the last run are read
  // (createdAt comes from the owner's phone, hence the margin); a whole month only when a mail needs it.
  const mark = Number(props.getProperty('congMark') || since)
  const fresh = queryPayroll([rangeFilter('createdAt', 'GREATER_THAN', { integerValue: String(mark - CONG_MARGIN_MS) })])
  const months: Record<string, PayEntry[]> = {}
  const monthEntries = (m: string) => months[m] || (months[m] = queryPayroll([ // no ??=: Apps Script refuses to save it
    rangeFilter('date', 'GREATER_THAN_OR_EQUAL', { stringValue: `${m}-01` }), rangeFilter('date', 'LESS_THAN_OR_EQUAL', { stringValue: `${m}-31` })]))
  const emailOf = (pid: string) => cfg.people.find(p => p.id === pid)?.email?.trim()
  const sent: Record<string, number> = JSON.parse(props.getProperty('congSent') || '{}')
  const paidSent: Record<string, number> = JSON.parse(props.getProperty('congPaidSent') || '{}')
  // Saved right after each mail, so a later failure can never send the same mail again.
  const saveSent = () => props.setProperty('congSent', JSON.stringify(sent))
  const savePaid = () => props.setProperty('congPaidSent', JSON.stringify(paidSent))
  const reportSent: Record<string, number> = JSON.parse(props.getProperty('congReportSent') || '{}')
  const saveReport = () => props.setProperty('congReportSent', JSON.stringify(reportSent))
  let failed = 0
  for (const x of fresh.sort((a, b) => a.createdAt - b.createdAt)) {
    if (!(x.createdAt > since) || sent[x.id]) continue
    const to = emailOf(x.personId)
    if (!to) continue // no email yet: nothing to send
    try {
      const month = monthOf(x.date)
      const row = monthTotals(monthEntries(month).filter(y => y.createdAt <= x.createdAt), month, cfg).find(r => r.personId === x.personId)
      if (!row) continue
      const m = entryMail(x, row)
      MailApp.sendEmail({ to, subject: m.subject, body: m.body, name: 'MThanglee Studio' })
      sent[x.id] = x.createdAt; saveSent()
    } catch (e) { failed++; Logger.log('Lỗi khi gửi mail chấm công: ' + e) }
  }
  // Paid and "Gửi báo cáo" requests: one mail per (month, person, time pressed).
  const monthMails = (reqs: PayConfig['paid'], done: Record<string, number>, save: () => void,
    mail: (row: PayRow, month: string) => { subject: string; body: string }, what: string) => {
    for (const [month, byPerson] of Object.entries(reqs || {})) for (const [pid, at] of Object.entries(byPerson || {})) {
      const key = `${month}:${pid}`
      if (!at || done[key] === at || !(at > since)) continue
      try {
        const to = emailOf(pid)
        const row = to ? monthTotals(monthEntries(month), month, cfg).find(r => r.personId === pid) : undefined
        if (to && row) {
          const m = mail(row, month)
          MailApp.sendEmail({ to, subject: m.subject, body: m.body, name: 'MThanglee Studio' })
        }
        done[key] = at; save()
      } catch (e) { failed++; Logger.log(`Lỗi khi gửi mail ${what}: ` + e) }
    }
  }
  monthMails(cfg.paid, paidSent, savePaid, paidMail, 'đã thanh toán')
  monthMails(cfg.report, reportSent, saveReport, (row, month) => reportMail(row, month, cfg), 'báo cáo')
  // Keep the lists small: anything older than the query window can't come back, so forget it
  // and move the start mark past it.
  const keepFrom = now - CONG_KEEP_MS
  props.setProperty('congSince', String(Math.max(since, keepFrom)))
  for (const [k, t] of Object.entries(sent)) if (t < keepFrom) delete sent[k]
  for (const list of [paidSent, reportSent]) for (const [k, t] of Object.entries(list)) if (t < keepFrom) delete list[k]
  saveSent(); savePaid(); saveReport()
  props.setProperty('congMark', String(now))
  if (failed) throw new Error(`Có ${failed} mail chấm công chưa gửi được, lần sau sẽ thử lại`)
}

type Filter = { fieldFilter: { field: { fieldPath: string }; op: string; value: FsValue } }
const rangeFilter = (fieldPath: string, op: string, value: FsValue): Filter => ({ fieldFilter: { field: { fieldPath }, op, value } })
/** Sets matching the filters (range filters on one field need no extra index). */
function queryPayroll(filters: Filter[]): PayEntry[] {
  const rows = call(`${ORG_DOCS}:runQuery`, 'post', { structuredQuery: { from: [{ collectionId: 'payroll' }], where: filters.length > 1 ? { compositeFilter: { op: 'AND', filters } } : filters[0] } })
  return (rows || []).filter((r: { document?: unknown }) => r.document).map((r: { document: { name: string; fields: Record<string, FsValue> } }) =>
    ({ ...(decode({ mapValue: { fields: r.document.fields } }) as PayEntry), id: String(r.document.name).split('/payroll/')[1] }))
}

/** Run once after pasting: checks every minute from now on. */
export function caiDat() {
  for (const t of ScriptApp.getProjectTriggers()) if (t.getHandlerFunction && t.getHandlerFunction() === 'kiemTraPhieu') ScriptApp.deleteTrigger(t)
  ScriptApp.newTrigger('kiemTraPhieu').timeBased().everyMinutes(1).create()
  kiemTraPhieu()
  Logger.log('Đã cài xong: mỗi phút Sổ Tay sẽ kiểm tra phiếu mới và gửi email cho ' + Session.getEffectiveUser().getEmail())
}

/** Sends a sample email so you can see what it looks like. */
export function guiThu() {
  const mail = buildEmail({ kind: 'Cưới', answers: { bride: 'Lan', groom: 'Minh', date: '2027-02-15', phoneGroom: '0905 000 000', tArrive: '08:00' } })!
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: '[Thử] ' + mail.subject, body: mail.body, name: 'Sổ Tay MThanglee' })
  Logger.log('Đã gửi email thử.')
}

// ===== Hạn bàn giao: reminder mails each morning, and one Google Calendar event per open deadline =====
const GIAO_MARGIN_MS = 2 * 60 * 1000
const GIAO_RETRY_MS = 60 * 60 * 1000
const EV = 'giaoEv:'
const AS = 'giaoAs:'
const vnHour = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hourCycle: 'h23' }).format(d))
const shortHash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) }

function queryWeddings(filters: Filter[]): Wedding[] {
  return (call(`${ORG_DOCS}:runQuery`, 'post', {
    structuredQuery: { from: [{ collectionId: 'weddings' }], where: filters.length > 1 ? { compositeFilter: { op: 'AND', filters } } : filters[0] },
  }) || []).filter((r: any) => r.document).map((r: any) => ({ ...(decode({ mapValue: { fields: r.document.fields } }) as Wedding), id: String(r.document.name).split('/weddings/')[1] }))
}

/** Each morning (first run from 07:00): mail due reminders and bring the calendar in line.
 *  Every minute: re-check the calendar for weddings changed since the last run, or all of them when the day
 *  settings changed (no mails). A failed morning run is retried at most hourly, so a lasting error can't burn
 *  the free plan's reads or resend mails every minute. */
function kiemTraGiao(props: any) {
  const orgD = call(ORG_DOCS, 'get', undefined, true)
  if (!orgD) return
  const org = decode({ mapValue: { fields: orgD.fields } }) as Org
  const cfg = deliverCfg(org)
  const now = new Date(), today = todayVN(now), nowIso = now.toISOString()
  const retryAt = Number(props.getProperty('giaoRetry') || 0)
  const daily = props.getProperty('giaoDay') !== today && vnHour(now) >= 7 && now.getTime() - retryAt >= GIAO_RETRY_MS
  let since = cfg.since
  if (!since) {
    if (!daily) return
    // First morning: from today on only. Older sets have no delivered mark and would all look late.
    since = today
    call(`${ORG_DOCS}?updateMask.fieldPaths=deliverSince`, 'patch', { fields: { deliverSince: { stringValue: today } } })
  }
  const cfgSig = [cfg.photoDays, cfg.videoDays, cfg.remindDays].join('/')
  // Settings changed, or first run of the assignment mails (tell everyone already assigned): look at the whole window.
  const resync = !daily && ((!!props.getProperty('giaoCfg') && props.getProperty('giaoCfg') !== cfgSig) || !props.getProperty('giaoAsV1'))
  const mark = props.getProperty('giaoMark')
  const windowFrom = addDays(today, -(Math.max(cfg.photoDays, cfg.videoDays) + LATE_MAX))
  let ws: Wedding[]
  if (daily || resync) {
    ws = queryWeddings([rangeFilter('date', 'GREATER_THAN_OR_EQUAL', { stringValue: windowFrom }), rangeFilter('date', 'LESS_THAN_OR_EQUAL', { stringValue: today })])
  } else {
    if (!mark) { props.setProperty('giaoMark', nowIso); return }
    ws = queryWeddings([rangeFilter('serverAt', 'GREATER_THAN', { timestampValue: new Date(Date.parse(mark) - GIAO_MARGIN_MS).toISOString() })])
    if (!ws.length) { props.setProperty('giaoMark', nowIso); return }
  }
  const cfgDoc = call(`${ORG_DOCS}/payrollConfig/main`, 'get', undefined, true)
  const people = cfgDoc ? (decode({ mapValue: { fields: cfgDoc.fields } }) as PayConfig).people || [] : []
  const owner = String(Session.getEffectiveUser().getEmail() || '').toLowerCase()
  const emailOf = (by?: { id: string }) => { const p = by && people.find(x => x.id === by.id && !x.hidden); return p?.email?.trim().toLowerCase() || '' }
  // Only today's marks matter (one mail per set per day), so the list stays small.
  const prevSent: Record<string, string> = JSON.parse(props.getProperty('giaoSent') || '{}')
  const sent: Record<string, string> = {}
  for (const [k, d] of Object.entries(prevSent)) if (d === today) sent[k] = d
  const saveSent = () => props.setProperty('giaoSent', JSON.stringify(sent))
  // One property per event (a single list would pass the 9KB property limit at a busy time).
  const evGet = (key: string): { id: string; sig: string } | null => { const v = props.getProperty(EV + key); return v ? JSON.parse(v) : null }
  const cal = CalendarApp.getDefaultCalendar()
  const seen: Record<string, boolean> = {}
  // Assignment mails, one per editor per run: editor email -> sets newly given to them.
  const assigned: Record<string, { name: string; items: { w: Wedding; kind: DKind; due: string; key: string; pid: string }[] }> = {}
  let failed = 0

  const syncEvent = (key: string, want: null | { title: string; description: string; date: string; guest: string }) => {
    const cur = evGet(key)
    if (!want) {
      if (cur) { const ev = cal.getEventById(cur.id); if (ev) ev.deleteEvent(); props.deleteProperty(EV + key) }
      return
    }
    const sig = shortHash([want.title, want.date, want.guest, want.description, cfg.remindDays].join('|'))
    if (cur && cur.sig === sig) return
    const day = new Date(want.date + 'T00:00:00+07:00')
    let ev = cur ? cal.getEventById(cur.id) : null
    if (ev) {
      ev.setTitle(want.title); ev.setDescription(want.description); ev.setAllDayDate(day)
      for (const g of ev.getGuestList()) if (g.getEmail() !== want.guest) ev.removeGuest(g.getEmail())
      if (want.guest && !ev.getGuestList().some((g: any) => g.getEmail() === want.guest)) ev.addGuest(want.guest)
    } else {
      ev = cal.createAllDayEvent(want.title, day, { description: want.description, guests: want.guest, sendInvites: true })
      // Remember it at once (unfinished sig): if anything below fails, the next run updates this event instead of making another.
      props.setProperty(EV + key, JSON.stringify({ id: ev.getId(), sig: '' }))
    }
    ev.removeAllReminders(); ev.addPopupReminder(cfg.remindDays * 24 * 60)
    props.setProperty(EV + key, JSON.stringify({ id: ev.getId(), sig }))
  }

  for (const w of ws) {
    const live = !w.cancelled && !w.hidden && !w.purged && !!w.date
    const list = live ? deadlines(w, cfg, today) : []
    for (const kind of ['photo', 'video'] as const) {
      const key = `${w.id}:${kind}`
      seen[key] = true
      const d = list.find(x => x.kind === kind)
      const open = !!d && tracked(d, today, since)
      const by = kind === 'photo' ? w.photoBy : w.videoBy, ed = emailOf(by)
      if (!by) props.deleteProperty(AS + key)
      else if (open && ed && ed !== owner && props.getProperty(AS + key) !== by.id) {
        const a = assigned[ed] || (assigned[ed] = { name: by.name, items: [] })
        a.items.push({ w, kind, due: d!.due, key, pid: by.id })
      }
      try {
        if (daily && open) {
          const r = reminderFor(d!.due, today, cfg.remindDays)
          if (r && sent[key] !== today) {
            const m = deliverMail(w, kind, d!.due, today, by?.name, ed ? by?.name : '')
            MailApp.sendEmail({ to: [owner, ed].filter((x, i, a) => x && a.indexOf(x) === i).join(','), subject: m.subject, body: m.body, name: 'MThanglee Studio' })
            sent[key] = today; saveSent()
          }
        }
        const ev = deliverEvent(w, kind, d ? d.due : '')
        syncEvent(key, open && w.date <= today ? { ...ev, guest: ed && ed !== owner ? ed : '' } : null)
      } catch (e) { failed++; Logger.log('Lỗi hạn bàn giao ' + key + ': ' + e) }
    }
  }
  for (const [to, a] of Object.entries(assigned)) {
    try {
      const m = assignMail(a.name, a.items, today, cfg.remindDays)
      MailApp.sendEmail({ to, subject: m.subject, body: m.body, name: 'MThanglee Studio' })
      for (const x of a.items) props.setProperty(AS + x.key, x.pid)
    } catch (e) { failed++; Logger.log('Lỗi mail giao việc ' + to + ': ' + e) }
  }
  if (daily || resync) {
    // Events whose wedding left the window (moved, deleted, too late): not wanted any more.
    for (const p of Object.keys(props.getProperties())) if (p.startsWith(EV) && !seen[p.slice(EV.length)])
      try { syncEvent(p.slice(EV.length), null) } catch (e) { failed++; Logger.log('Lỗi xoá lịch ' + p + ': ' + e) }
  }
  if (daily) saveSent()
  // Done for this settings version / first sweep even if something failed: retries happen per item, never a whole sweep every minute.
  props.setProperty('giaoCfg', cfgSig)
  props.setProperty('giaoAsV1', '1')
  if (failed) {
    if (daily) props.setProperty('giaoRetry', String(now.getTime()))
    throw new Error(`Có ${failed} việc hạn bàn giao chưa xong, lần sau sẽ thử lại`)
  }
  if (daily) { props.setProperty('giaoDay', today); props.setProperty('giaoRetry', '0') }
  props.setProperty('giaoMark', nowIso)
}
