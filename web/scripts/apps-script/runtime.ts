// Runs inside Google Apps Script (V8). Bundled into tools/apps-script/Code.gs.
import { buildEmail } from '../../src/domain/notify'
import { answersSig } from '../../src/domain/invite'
import { entryMail, monthOf, monthTotals, paidMail, type PayConfig, type PayEntry } from '../../src/domain/payroll'

declare const ScriptApp: any, UrlFetchApp: any, MailApp: any, Session: any, Logger: any, LockService: any, CacheService: any, PropertiesService: any

const DB = 'https://firestore.googleapis.com/v1/projects/sotay-mthanglee/databases/(default)/documents'

type FsValue = { stringValue?: string; integerValue?: string; booleanValue?: boolean; timestampValue?: string; nullValue?: null; mapValue?: { fields?: Record<string, FsValue> }; arrayValue?: { values?: FsValue[] } }
function decode(v: FsValue): unknown {
  if ('stringValue' in v) return v.stringValue
  if ('integerValue' in v) return Number(v.integerValue)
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
    const rows = call(`${DB}:runQuery`, 'post', {
      structuredQuery: {
        from: [{ collectionId: 'invites' }],
        where: { fieldFilter: { field: { fieldPath: 'submittedAt' }, op: 'GREATER_THAN', value: { timestampValue: since } } },
      },
    })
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
    if (failed) throw new Error(`Có ${failed} phiếu chưa báo được, lần sau sẽ thử lại`)
    props.setProperty('lastCheck', startedAt.toISOString())
    kiemTraCong(props)
  } finally { lock.releaseLock() }
}

const ORG_DOCS = `${DB}/orgs/mthanglee`
const KEEP_MS = 40 * 24 * 3600 * 1000

/** Chấm công: mail the editor when a set is logged for them (from the first run on) and when their month is marked paid. */
function kiemTraCong(props: any) {
  const cfgDoc = call(`${ORG_DOCS}/payrollConfig/main`, 'get', undefined, true)
  if (!cfgDoc) return // chấm công not set up yet
  const cfg = decode({ mapValue: { fields: cfgDoc.fields } }) as PayConfig
  const now = Date.now()
  const since = Number(props.getProperty('congSince') || 0)
  if (!since) { props.setProperty('congSince', String(now)); return } // first run: older sets are never mailed
  const entries: PayEntry[] = []
  let page = ''
  do {
    const r = call(`${ORG_DOCS}/payroll?pageSize=300${page ? '&pageToken=' + encodeURIComponent(page) : ''}`, 'get')
    for (const d of r.documents || []) entries.push({ ...(decode({ mapValue: { fields: d.fields } }) as PayEntry), id: String(d.name).split('/payroll/')[1] })
    page = r.nextPageToken || ''
  } while (page)
  const emailOf = (pid: string) => cfg.people.find(p => p.id === pid)?.email?.trim()
  const sent: Record<string, number> = JSON.parse(props.getProperty('congSent') || '{}')
  const paidSent: Record<string, number> = JSON.parse(props.getProperty('congPaidSent') || '{}')
  let failed = 0
  for (const x of entries) {
    if (!(x.createdAt > since) || sent[x.id]) continue
    const to = emailOf(x.personId)
    if (!to) { sent[x.id] = x.createdAt; continue }
    try {
      const row = monthTotals(entries.filter(y => y.createdAt <= x.createdAt), monthOf(x.date), cfg).find(r => r.personId === x.personId)!
      const m = entryMail(x, row)
      MailApp.sendEmail({ to, subject: m.subject, body: m.body, name: 'MThanglee Studio' })
      sent[x.id] = x.createdAt
    } catch (e) { failed++; Logger.log('Lỗi khi gửi mail chấm công: ' + e) }
  }
  for (const [month, byPerson] of Object.entries(cfg.paid || {})) for (const [pid, at] of Object.entries(byPerson || {})) {
    const key = `${month}:${pid}`
    if (!at || paidSent[key] === at || !(at > since)) continue
    const to = emailOf(pid)
    const row = monthTotals(entries, month, cfg).find(r => r.personId === pid)
    if (!to || !row) { paidSent[key] = at; continue }
    try {
      const m = paidMail(row, month)
      MailApp.sendEmail({ to, subject: m.subject, body: m.body, name: 'MThanglee Studio' })
      paidSent[key] = at
    } catch (e) { failed++; Logger.log('Lỗi khi gửi mail đã thanh toán: ' + e) }
  }
  // Keep the sent lists small (Script Properties hold ~9KB per value). Moving the start mark past what
  // we forget means a forgotten set can never qualify again.
  props.setProperty('congSince', String(Math.max(since, now - KEEP_MS)))
  for (const [k, t] of Object.entries(sent)) if (t < now - KEEP_MS) delete sent[k]
  for (const [k, t] of Object.entries(paidSent)) if (t < now - KEEP_MS) delete paidSent[k]
  props.setProperty('congSent', JSON.stringify(sent))
  props.setProperty('congPaidSent', JSON.stringify(paidSent))
  if (failed) throw new Error(`Có ${failed} mail chấm công chưa gửi được, lần sau sẽ thử lại`)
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
