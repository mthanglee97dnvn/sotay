import { describe, it, expect, beforeAll } from 'vitest'
import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import vm from 'node:vm'

const root = new URL('../', import.meta.url).pathname
let code = ''
beforeAll(() => {
  execSync('node scripts/build-apps-script.mjs', { cwd: root, stdio: 'pipe' })
  code = readFileSync(new URL('../../tools/apps-script/Code.gs', import.meta.url), 'utf8')
})

const sv = (s: string) => ({ stringValue: s })
const enc = (v: any): any => typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'string' ? sv(v) : typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } } : { nullValue: null }
const inviteDoc = (id: string, answers: Record<string, string> | null, extra: Record<string, unknown> = {}) => ({
  document: {
    name: `projects/sotay-mthanglee/databases/(default)/documents/invites/${id}`,
    fields: {
      org: sv('mthanglee'), kind: sv('Cưới'), status: sv('submitted'),
      ...(answers ? { answers: { mapValue: { fields: Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, sv(v)])) } } } : {}),
      ...extra,
    },
  },
})

function sandbox(docs: unknown[], opts: { mailThrows?: boolean; mailThrowsOn?: number; queryStatus?: number; locked?: boolean; props?: Record<string, string>; cong?: { config: any; entries: any[] }; patchStatus?: number; giao?: { org: any; weddings: any[]; now: number } } = {}) {
  let reads = 0, mailCalls = 0
  const mails: { subject: string }[] = [], patches: { url: string; body: any }[] = [], logs: string[] = [], queries: any[] = [], headers: any[] = []
  const store = { docs }
  const props: Record<string, string> = { ...(opts.props || {}) }
  const cache: Record<string, string> = {}
  const cal = { events: new Map<string, any>(), log: [] as string[] }
  let nextId = 1
  const mkEvent = (title: string, date: Date, o: any) => {
    const ev: any = { id: 'ev' + nextId++, title, date, description: o.description, guests: new Set<string>((o.guests || '').split(',').filter(Boolean)), popup: [] as number[], invites: o.sendInvites }
    Object.assign(ev, {
      getId: () => ev.id, setTitle: (t: string) => { ev.title = t }, setDescription: (d: string) => { ev.description = d }, setAllDayDate: (d: Date) => { ev.date = d },
      getGuestList: () => [...ev.guests].map(e => ({ getEmail: () => e })), addGuest: (e: string) => { ev.guests.add(e) }, removeGuest: (e: string) => { ev.guests.delete(e) },
      removeAllReminders: () => { ev.popup = [] }, addPopupReminder: (m: number) => { if (m > 40320) throw new Error('reminder too far'); ev.popup.push(m) }, deleteEvent: () => { cal.events.delete(ev.id); cal.log.push('delete ' + ev.title) },
    })
    cal.events.set(ev.id, ev); cal.log.push('create ' + title)
    return ev
  }
  const ctx: any = {
    CalendarApp: { getDefaultCalendar: () => ({ createAllDayEvent: mkEvent, getEventById: (id: string) => cal.events.get(id) || null }) },
    ScriptApp: { getOAuthToken: () => 'tok', getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => ({}) }) }) }), deleteTrigger: () => {} },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'admin@x.com' }) },
    Logger: { log: (m: string) => logs.push(String(m)) },
    MailApp: { sendEmail: (m: any) => { mailCalls++; if (opts.mailThrows || opts.mailThrowsOn === mailCalls) throw new Error('quota'); mails.push(m) } },
    LockService: { getScriptLock: () => ({ tryLock: () => !opts.locked, releaseLock: () => {} }) },
    CacheService: { getScriptCache: () => ({ get: (k: string) => cache[k] ?? null, put: (k: string, v: string) => { cache[k] = v } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => { if (v.length > 9000) throw new Error('Argument too large: value'); props[k] = v }, deleteProperty: (k: string) => { delete props[k] }, getProperties: () => ({ ...props }) }) },
    UrlFetchApp: {
      fetch: (url: string, o: any) => {
        headers.push(o.headers)
        if (url.endsWith('/orgs/mthanglee') && (!o.method || o.method === 'get')) return opts.giao ? { getResponseCode: () => 200, getContentText: () => JSON.stringify({ fields: enc(opts.giao.org).mapValue.fields }) } : { getResponseCode: () => 404, getContentText: () => '{}' }
        if (url.includes('/orgs/mthanglee?updateMask') && opts.giao) { const f = JSON.parse(o.payload).fields; for (const k of Object.keys(f)) opts.giao.org[k] = f[k].stringValue; patches.push({ url, body: JSON.parse(o.payload) }); return { getResponseCode: () => 200, getContentText: () => '{}' } }
        if (url.endsWith(':runQuery') && JSON.parse(o.payload).structuredQuery.from[0].collectionId === 'weddings') {
          const q = JSON.parse(o.payload).structuredQuery
          queries.push(q)
          const filters = q.where.compositeFilter ? q.where.compositeFilter.filters.map((f: any) => f.fieldFilter) : [q.where.fieldFilter]
          const val = (v: any) => v.timestampValue ?? v.stringValue ?? Number(v.integerValue)
          const ok = (x: any) => filters.every((f: any) => { const a = x[f.field.fieldPath], b = val(f.value); return a != null && (f.op === 'GREATER_THAN' ? a > b : f.op === 'GREATER_THAN_OR_EQUAL' ? a >= b : f.op === 'LESS_THAN' ? a < b : f.op === 'LESS_THAN_OR_EQUAL' ? a <= b : a === b) })
          const hits = (opts.giao?.weddings || []).filter(ok)
          reads += Math.max(1, hits.length)
          return { getResponseCode: () => 200, getContentText: () => JSON.stringify(hits.length ? hits.map((x: any) => ({ document: { name: `projects/p/databases/(default)/documents/orgs/mthanglee/weddings/${x.id}`, fields: enc(x).mapValue.fields } })) : [{ readTime: 'x' }]) }
        }
        if (!o.method || o.method === 'get') {
          if (url.includes('/payrollConfig/main')) return opts.cong ? { getResponseCode: () => 200, getContentText: () => JSON.stringify({ fields: enc(opts.cong.config).mapValue.fields }) } : { getResponseCode: () => 404, getContentText: () => '{}' }
          if (url.includes('/payroll')) { reads += (opts.cong?.entries || []).length; return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ documents: (opts.cong?.entries || []).map((x: any) => ({ name: `projects/p/databases/(default)/documents/orgs/mthanglee/payroll/${x.id}`, fields: enc(x).mapValue.fields })) }) } }
        }
        if (url.endsWith(':runQuery') && JSON.parse(o.payload).structuredQuery.from[0].collectionId === 'payroll') {
          const q = JSON.parse(o.payload).structuredQuery
          const filters = q.where.compositeFilter ? q.where.compositeFilter.filters.map((f: any) => f.fieldFilter) : [q.where.fieldFilter]
          const val = (v: any) => v.integerValue !== undefined ? Number(v.integerValue) : v.stringValue
          const ok = (x: any) => filters.every((f: any) => { const a = x[f.field.fieldPath], b = val(f.value); return f.op === 'GREATER_THAN' ? a > b : f.op === 'GREATER_THAN_OR_EQUAL' ? a >= b : f.op === 'LESS_THAN' ? a < b : f.op === 'LESS_THAN_OR_EQUAL' ? a <= b : a === b })
          const hits = (opts.cong?.entries || []).filter(ok)
          reads += Math.max(1, hits.length)
          return { getResponseCode: () => 200, getContentText: () => JSON.stringify(hits.length ? hits.map((x: any) => ({ document: { name: `projects/p/databases/(default)/documents/orgs/mthanglee/payroll/${x.id}`, fields: enc(x).mapValue.fields } })) : [{ readTime: 'x' }]) }
        }
        if (url.endsWith(':runQuery')) { queries.push(JSON.parse(o.payload)); const st = opts.queryStatus ?? 200; return { getResponseCode: () => st, getContentText: () => st === 200 ? JSON.stringify(store.docs) : 'denied' } }
        if (opts.patchStatus) return { getResponseCode: () => opts.patchStatus, getContentText: () => 'denied' }
        patches.push({ url, body: JSON.parse(o.payload) })
        // reflect the patch so a second run sees it
        const id = decodeURIComponent(url.split('/invites/')[1].split('?')[0])
        const d: any = (store.docs as any[]).find(x => x.document?.name.endsWith('/' + id))
        if (d) d.document.fields.notifiedSig = JSON.parse(o.payload).fields.notifiedSig
        return { getResponseCode: () => 200, getContentText: () => '{}' }
      },
    },
  }
  if (opts.giao) {
    const g = opts.giao
    class FakeDate extends Date { constructor(...a: any[]) { if (a.length) super(...(a as [any])); else super(g.now) } static now() { return g.now } }
    ctx.Date = FakeDate
  }
  vm.createContext(ctx)
  vm.runInContext(code, ctx)
  return { ctx, mails, patches, logs, queries, headers, props, cache, cal, reads: () => reads }
}

describe('Apps Script runtime', () => {
  it('mails each new submission once and marks it notified', () => {
    const a = { bride: 'Linh', groom: 'Thắng', date: '2027-02-15' }
    const s = sandbox([inviteDoc('t1', a), inviteDoc('t2', { bride: 'X' })])
    s.ctx.kiemTraPhieu()
    expect(s.mails.map(m => m.subject)).toEqual(['Phiếu mới: Linh & Thắng – Cưới 15/02/2027', 'Phiếu mới: X – Cưới'])
    expect(s.patches).toHaveLength(2)
    expect(s.patches[0].url).toContain('/invites/t1?updateMask.fieldPaths=notifiedSig')
    s.ctx.kiemTraPhieu()
    expect(s.mails).toHaveLength(2)
  })
  it('does not mark notified when the email fails, and the run fails so Google reports it', () => {
    const s = sandbox([inviteDoc('t1', { bride: 'Linh' })], { mailThrows: true })
    expect(() => s.ctx.kiemTraPhieu()).toThrow()
    expect(s.patches).toEqual([])
  })
  it('C1: bills Firestore calls to the Sổ Tay project, and caiDat fails loudly when Firestore refuses', () => {
    const s = sandbox([inviteDoc('t1', { bride: 'Linh' })])
    s.ctx.kiemTraPhieu()
    expect(s.headers[0]['X-Goog-User-Project']).toBe('sotay-mthanglee')
    const bad = sandbox([], { queryStatus: 403 })
    expect(() => bad.ctx.caiDat()).toThrow(/403/)
    expect(bad.logs.join('\n')).not.toContain('Đã cài xong')
  })
  it('I1: an overlapping run does nothing, and a sent email is not resent even if marking failed', () => {
    const busy = sandbox([inviteDoc('t1', { bride: 'Linh' })], { locked: true })
    busy.ctx.kiemTraPhieu()
    expect(busy.mails).toEqual([])
    const s = sandbox([inviteDoc('t1', { bride: 'Linh' })])
    const realFetch = s.ctx.UrlFetchApp.fetch
    s.ctx.UrlFetchApp.fetch = (u: string, o: any) => u.includes('updateMask') ? { getResponseCode: () => 500, getContentText: () => 'x' } : realFetch(u, o)
    expect(() => s.ctx.kiemTraPhieu()).toThrow()
    s.ctx.UrlFetchApp.fetch = realFetch
    s.ctx.kiemTraPhieu()
    expect(s.mails).toHaveLength(1)
  })
  it('I4: only reads forms submitted since the last good check', () => {
    const s = sandbox([inviteDoc('t1', { bride: 'Linh' })], { props: { lastCheck: '2026-11-18T09:00:00.000Z' } })
    s.ctx.kiemTraPhieu()
    const f = JSON.stringify(s.queries[0])
    expect(f).toContain('submittedAt')
    expect(f).toContain('2026-11-18T08:55:00.000Z')
    expect(s.props.lastCheck).not.toBe('2026-11-18T09:00:00.000Z')
  })
  it('skips a broken invite and still mails the others', () => {
    const s = sandbox([inviteDoc('bad', null), inviteDoc('ok', { bride: 'Linh' })])
    s.ctx.kiemTraPhieu()
    expect(s.mails).toHaveLength(1)
  })
  it('says it is an update when the invite was applied before', () => {
    const s = sandbox([inviteDoc('t1', { bride: 'Linh' }, { appliedAt: { timestampValue: '2026-11-18T09:00:00Z' } })])
    s.ctx.kiemTraPhieu()
    expect(s.mails[0].subject.startsWith('Khách bổ sung phiếu:')).toBe(true)
  })
  it('exposes caiDat and guiThu', () => {
    const s = sandbox([])
    expect(typeof s.ctx.caiDat).toBe('function')
    expect(typeof s.ctx.guiThu).toBe('function')
  })

  describe('chấm công mails', () => {
    const NOW = Date.now() // the script compares with the real clock, so a fixed time breaks once it is 30 min old
    const cfg = (paid = {}) => ({ people: [{ id: 'h', name: 'Hiếu Trần', email: 'hieu@x.com' }, { id: 't', name: 'Tân Tân' }], items: [], paid })
    const ent = (id: string, o: any = {}) => ({ id, date: '2026-12-01', personId: 'h', person: 'Hiếu Trần', item: 'Chỉnh sửa ảnh cưới phóng sự cơ bản – 2 máy', price: 600000, createdAt: NOW + 1000, updatedAt: NOW, ...o })
    it('first run only sets the start mark; later sets go to the editor once', () => {
      const s = sandbox([], { cong: { config: cfg(), entries: [ent('old', { createdAt: NOW - 1000 })] } })
      s.ctx.kiemTraPhieu()
      expect(s.mails).toEqual([])
      expect(s.props.congSince).toBeTruthy()
      s.props.congSince = String(NOW)
      const s2 = sandbox([], { props: { ...s.props }, cong: { config: cfg(), entries: [ent('old', { createdAt: NOW - 1000 }), ent('n1'), ent('n2', { personId: 't', person: 'Tân Tân' })] } })
      s2.ctx.kiemTraPhieu()
      expect(s2.mails.map((m: any) => [m.to, m.subject])).toEqual([['hieu@x.com', 'Chấm công 01/12: Chỉnh sửa ảnh cưới phóng sự cơ bản – 2 máy – 600.000đ']])
      expect((s2.mails[0] as any).name).toBe('MThanglee Studio')
      s2.ctx.kiemTraPhieu()
      expect(s2.mails).toHaveLength(1)
    })
    it('mails the statement once when a month is marked paid, and again only if marked anew', () => {
      const props = { congSince: String(NOW + 5000) }
      const s = sandbox([], { props, cong: { config: cfg({ '2026-12': { h: NOW + 9000 } }), entries: [ent('n1'), ent('n2', { date: '2026-12-02' })] } })
      s.ctx.kiemTraPhieu()
      expect(s.mails.map((m: any) => m.subject)).toEqual(['Đã thanh toán công tháng 12/2026 – 1.200.000đ'])
      expect((s.mails[0] as any).body).toContain('- 02/12 Chỉnh sửa ảnh cưới phóng sự cơ bản – 2 máy: 600.000đ')
      s.ctx.kiemTraPhieu()
      expect(s.mails).toHaveLength(1)
    })
    it('never re-mails an old set after it drops off the sent list', () => {
      const s = sandbox([], { props: { congSince: '1', congSent: JSON.stringify({ old: 2 }) }, cong: { config: cfg(), entries: [ent('old', { createdAt: 2 })] } })
      s.ctx.kiemTraPhieu()
      s.ctx.kiemTraPhieu()
      expect(s.mails).toEqual([])
      expect(Number(s.props.congSince)).toBeGreaterThan(2)
    })
    it('C1: a quiet minute reads almost nothing, however many sets are logged', () => {
      const old = Array.from({ length: 300 }, (_, i) => ent('o' + i, { createdAt: NOW - 86400000 * 3 }))
      const s = sandbox([], { props: { congSince: String(NOW - 86400000 * 10), congMark: String(NOW - 60000) }, cong: { config: cfg(), entries: old } })
      s.ctx.kiemTraPhieu()
      expect(s.mails).toEqual([])
      expect(s.reads()).toBeLessThanOrEqual(2)
    })
    it('I1: a form that cannot be marked does not hold back chấm công mails', () => {
      const s = sandbox([inviteDoc('t1', { bride: 'Linh' })], { patchStatus: 403, props: { congSince: String(NOW - 5000) }, cong: { config: cfg(), entries: [ent('n1')] } })
      expect(() => s.ctx.kiemTraPhieu()).toThrow()
      expect(s.mails.map((m: any) => m.to)).toContain('hieu@x.com')
    })
    it('I1: even when the form query itself fails, chấm công mails still go', () => {
      const s = sandbox([], { queryStatus: 500, props: { congSince: String(NOW - 5000) }, cong: { config: cfg(), entries: [ent('n1')] } })
      expect(() => s.ctx.kiemTraPhieu()).toThrow(/500/)
      expect(s.mails.map((m: any) => m.to)).toEqual(['hieu@x.com'])
    })
    it('I3: each mail is recorded as soon as it goes, so a later failure never re-sends it', () => {
      const props = { congSince: String(NOW - 5000) }
      const s = sandbox([], { props, mailThrowsOn: 2, cong: { config: cfg(), entries: [ent('n1'), ent('n2', { createdAt: NOW + 2000 })] } })
      expect(() => s.ctx.kiemTraPhieu()).toThrow()
      expect(s.mails).toHaveLength(1)
      s.ctx.kiemTraPhieu()
      expect(s.mails).toHaveLength(2)
      expect(Object.keys(JSON.parse(s.props.congSent)).sort()).toEqual(['n1', 'n2'])
      s.ctx.kiemTraPhieu()
      expect(s.mails).toHaveLength(2)
    })
    it('reads money stored as a double too', () => {
      const s = sandbox([], { props: { congSince: String(NOW - 5000) }, cong: { config: cfg(), entries: [ent('n1')] } })
      const realFetch = s.ctx.UrlFetchApp.fetch
      s.ctx.UrlFetchApp.fetch = (u: string, o: any) => { const r = realFetch(u, o); const t = r.getContentText(); return { getResponseCode: r.getResponseCode, getContentText: () => t.replace(/"price":\{"integerValue":"600000"\}/g, '"price":{"doubleValue":600000}') } }
      s.ctx.kiemTraPhieu()
      expect(s.mails[0].subject).toContain('600.000đ')
    })
    describe('báo cáo tháng', () => {
      const props = () => ({ congSince: String(NOW + 5000) })
      const withReport = (report: any) => ({ ...cfg(), report })
      it('R1: mails the month statement once per request', () => {
        const s = sandbox([], { props: props(), cong: { config: withReport({ '2026-12': { h: NOW + 9000 } }), entries: [ent('n1'), ent('n2', { date: '2026-12-02' })] } })
        s.ctx.kiemTraPhieu()
        expect(s.mails.map((m: any) => [m.to, m.subject, m.name])).toEqual([['hieu@x.com', 'Báo cáo công tháng 12/2026 – 1.200.000đ', 'MThanglee Studio']])
        expect((s.mails[0] as any).body).toContain('(chưa thanh toán)')
        s.ctx.kiemTraPhieu()
        expect(s.mails).toHaveLength(1)
      })
      it('R2: pressing again (a new time) sends again', () => {
        const config = withReport({ '2026-12': { h: NOW + 9000 } })
        const s = sandbox([], { props: props(), cong: { config, entries: [ent('n1')] } })
        s.ctx.kiemTraPhieu()
        config.report['2026-12'].h = NOW + 20000
        s.ctx.kiemTraPhieu()
        expect(s.mails).toHaveLength(2)
      })
      it('R3: no email or no sets sends nothing and is not retried', () => {
        const s = sandbox([], { props: props(), cong: { config: withReport({ '2026-12': { t: NOW + 9000 }, '2026-10': { h: NOW + 9000 } }), entries: [ent('n1'), ent('t1', { personId: 't', person: 'Tân Tân', createdAt: NOW })] } })
        s.ctx.kiemTraPhieu()
        expect(s.mails).toEqual([])
        expect(Object.keys(JSON.parse(s.props.congReportSent)).sort()).toEqual(['2026-10:h', '2026-12:t'])
      })
      it('R4: a failed send is retried next minute', () => {
        const s = sandbox([], { props: props(), mailThrowsOn: 1, cong: { config: withReport({ '2026-12': { h: NOW + 9000 } }), entries: [ent('n1', { createdAt: NOW })] } })
        expect(() => s.ctx.kiemTraPhieu()).toThrow()
        expect(JSON.parse(s.props.congReportSent || '{}')).toEqual({})
        s.ctx.kiemTraPhieu()
        expect(s.mails.map((m: any) => m.subject)).toEqual(['Báo cáo công tháng 12/2026 – 600.000đ'])
      })
    })
    it('does nothing without the chấm công settings', () => {
      const s = sandbox([inviteDoc('t1', { bride: 'Linh' })])
      s.ctx.kiemTraPhieu()
      expect(s.mails).toHaveLength(1)
    })
  })
})

describe('hạn bàn giao', () => {
  const at = (d: string, hhmm = '07:05') => Date.parse(`${d}T${hhmm}:00+07:00`)
  const people = { people: [{ id: 'h', name: 'Hiếu Trần', email: 'hieu@x.com' }, { id: 't', name: 'Tân Tân', email: 'tan@x.com', hidden: true }], items: [] }
  const wd = (id: string, o: any = {}) => ({ id, kind: 'Cưới', bride: 'Thanh Huyền', groom: 'Văn Thương', date: '2026-11-24', hasVideo: false, photo: { link: '', history: [] }, video: { link: '', history: [] }, serverAt: '2026-11-25T00:00:00Z', ...o })
  const run = (giao: any, props: Record<string, string> = {}) => sandbox([], { props, cong: { config: people, entries: [] }, giao })
  it('G1: the first morning sets the start day; deadlines already past are never mailed nor put on the calendar', () => {
    const giao = { org: { admin: 'a' }, weddings: [wd('old', { date: '2026-11-01' }), wd('cur')], now: at('2026-12-02') }
    const s = run(giao)
    s.ctx.kiemTraPhieu()
    expect(giao.org.deliverSince).toBe('2026-12-02')
    expect(s.mails.map((m: any) => m.subject)).toEqual(['Còn 2 ngày giao ảnh – Thanh Huyền & Văn Thương (hạn 04/12)'])
    expect([...s.cal.events.values()].map((e: any) => e.title)).toEqual(['Hạn giao ảnh – Thanh Huyền & Văn Thương'])
  })
  it('does nothing before 7 in the morning on the first day', () => {
    const giao = { org: { admin: 'a' }, weddings: [wd('cur')], now: at('2026-12-02', '06:30') }
    const s = run(giao)
    s.ctx.kiemTraPhieu()
    expect(giao.org.deliverSince).toBeUndefined()
    expect(s.mails).toEqual([])
  })
  it('G2: mails the owner and the assignee once a day; hidden editors get nothing', () => {
    const giao = { org: { admin: 'a', deliverSince: '2026-11-01' }, weddings: [wd('a', { photoBy: { id: 'h', name: 'Hiếu Trần' } }), wd('b', { bride: 'Hảo', groom: 'Vy', date: '2026-11-22', photoBy: { id: 't', name: 'Tân Tân' } })], now: at('2026-12-02') }
    const s = run(giao)
    s.ctx.kiemTraPhieu()
    expect(s.mails.map((m: any) => [m.to, m.subject, m.name])).toEqual([
      ['admin@x.com,hieu@x.com', 'Còn 2 ngày giao ảnh – Thanh Huyền & Văn Thương (hạn 04/12)', 'MThanglee Studio'],
      ['admin@x.com', 'Hôm nay hạn giao ảnh – Hảo & Vy', 'MThanglee Studio'],
      ['hieu@x.com', 'Giao việc: chỉnh ảnh – Thanh Huyền & Văn Thương (hạn 04/12)', 'MThanglee Studio']])
    s.ctx.kiemTraPhieu()
    expect(s.mails).toHaveLength(3)
    giao.now = at('2026-12-03'); s.ctx.kiemTraPhieu()
    expect(s.mails.map((m: any) => m.subject).slice(3)).toEqual(['Trễ 1 ngày giao ảnh – Hảo & Vy'])
  })
  it('G3: one event per deadline, guest = assignee; reassigning updates it; delivering deletes it', () => {
    const w = wd('a', { photoBy: { id: 'h', name: 'Hiếu Trần' }, hasVideo: true })
    const giao = { org: { admin: 'a', deliverSince: '2026-11-01' }, weddings: [w], now: at('2026-12-02') }
    const s = run(giao)
    s.ctx.kiemTraPhieu()
    const evs = () => [...s.cal.events.values()].map((e: any) => [e.title, e.date.toISOString(), [...e.guests].join(), e.popup.join()])
    expect(evs()).toEqual([['Hạn giao ảnh – Thanh Huyền & Văn Thương', '2026-12-03T17:00:00.000Z', 'hieu@x.com', '2880'], ['Hạn giao video – Thanh Huyền & Văn Thương', '2026-12-18T17:00:00.000Z', '', '2880']])
    // minute runs: a change shows up by serverAt
    Object.assign(w, { date: '2026-11-25', photoBy: undefined, serverAt: '2026-12-02T00:10:00Z' }); delete (w as any).photoBy
    giao.now = at('2026-12-02', '07:11'); s.ctx.kiemTraPhieu()
    expect(evs().map(e => e.slice(0, 3))).toEqual([['Hạn giao ảnh – Thanh Huyền & Văn Thương', '2026-12-04T17:00:00.000Z', ''], ['Hạn giao video – Thanh Huyền & Văn Thương', '2026-12-19T17:00:00.000Z', '']])
    Object.assign(w, { photo: { link: '', history: [], deliveredAt: 5 }, serverAt: '2026-12-02T00:12:00Z' })
    giao.now = at('2026-12-02', '07:13'); s.ctx.kiemTraPhieu()
    expect(evs().map(e => e[0])).toEqual(['Hạn giao video – Thanh Huyền & Văn Thương'])
    expect(s.cal.log.filter((l: string) => l.startsWith('create'))).toHaveLength(2)
    expect(s.mails.filter((m: any) => !m.subject.startsWith('Giao việc'))).toHaveLength(1)   // minute runs never send reminders
  })
  it('G5: a cancelled or hidden wedding loses its event; an unknown one is cleaned up on the next morning', () => {
    const w = wd('a')
    const giao = { org: { admin: 'a', deliverSince: '2026-11-01' }, weddings: [w], now: at('2026-12-02') }
    const s = run(giao)
    s.ctx.kiemTraPhieu()
    expect(s.cal.events.size).toBe(1)
    Object.assign(w, { cancelled: true, serverAt: '2026-12-02T00:20:00Z' })
    giao.now = at('2026-12-02', '07:21'); s.ctx.kiemTraPhieu()
    expect(s.cal.events.size).toBe(0)
    Object.assign(w, { cancelled: false, serverAt: '2026-12-02T00:30:00Z' })
    giao.now = at('2026-12-02', '07:31'); s.ctx.kiemTraPhieu()
    expect(s.cal.events.size).toBe(1)
    giao.weddings = []
    giao.now = at('2026-12-03'); s.ctx.kiemTraPhieu()
    expect(s.cal.events.size).toBe(0)
  })
  it('C1: only today\'s mail marks are kept, and each event is stored on its own (no 9KB list)', () => {
    const many = Array.from({ length: 150 }, (_, i) => wd('w' + i, { hasVideo: true, date: '2026-11-24' }))
    const giao = { org: { admin: 'a', deliverSince: '2026-11-01' }, weddings: many, now: at('2026-12-02') }
    const s = run(giao)
    s.ctx.kiemTraPhieu()
    expect(s.cal.events.size).toBe(300)
    expect(s.props.giaoEvents).toBeUndefined()
    expect(Object.keys(s.props).filter(k => k.startsWith('giaoEv:'))).toHaveLength(300)
    giao.now = at('2026-12-04'); s.ctx.kiemTraPhieu()
    expect(Object.values(JSON.parse(s.props.giaoSent)).every(d => d === '2026-12-04')).toBe(true)
  })
  it('C2: a reminder setting over 4 weeks is capped, and an event is remembered as soon as it exists', () => {
    const giao = { org: { admin: 'a', deliverSince: '2026-11-01', deliverRemindDays: 40 }, weddings: [wd('a')], now: at('2026-12-02') }
    const s = run(giao)
    s.ctx.kiemTraPhieu()
    expect([...s.cal.events.values()].map((e: any) => e.popup)).toEqual([[40320]])
    // a reminder call that fails after the event is made never leads to a second event
    const s2 = run({ org: { admin: 'a', deliverSince: '2026-11-01' }, weddings: [wd('b')], now: at('2026-12-02') })
    const real = s2.ctx.CalendarApp.getDefaultCalendar
    let boom = true
    s2.ctx.CalendarApp.getDefaultCalendar = () => { const c = real(); const mk = c.createAllDayEvent; c.createAllDayEvent = (...a: any[]) => { const ev = mk(...a); if (boom) { boom = false; ev.removeAllReminders = () => { throw new Error('x') } } return ev }; return c }
    expect(() => s2.ctx.kiemTraPhieu()).toThrow()
    s2.ctx.kiemTraPhieu()
    expect(s2.cal.log.filter((l: string) => l.startsWith('create'))).toHaveLength(1)
  })
  it('C3: after a failed morning run it retries at most hourly, not every minute', () => {
    const giao = { org: { admin: 'a', deliverSince: '2026-11-01' }, weddings: [wd('a')], now: at('2026-12-02') }
    const s = sandbox([], { props: {}, cong: { config: people, entries: [] }, giao, mailThrows: true })
    expect(() => s.ctx.kiemTraPhieu()).toThrow()
    const dateQueries = () => s.queries.filter((q: any) => JSON.stringify(q).includes('"date"')).length
    expect(dateQueries()).toBe(1)
    for (const m of ['07:06', '07:30', '08:04']) { giao.now = at('2026-12-02', m); try { s.ctx.kiemTraPhieu() } catch { /* mail still failing */ } }
    expect(dateQueries()).toBe(1)
    giao.now = at('2026-12-02', '08:06'); try { s.ctx.kiemTraPhieu() } catch { /* still failing */ }
    expect(dateQueries()).toBe(2)
  })
  it('I1: a set over 30 days late gets no more mails and leaves the calendar', () => {
    const giao = { org: { admin: 'a', deliverSince: '2026-10-01' }, weddings: [wd('a', { date: '2026-10-20' })], now: at('2026-11-28') }
    const s = run(giao)
    s.ctx.kiemTraPhieu()   // due 30/10: 29 days late
    expect(s.mails).toHaveLength(1); expect(s.cal.events.size).toBe(1)
    giao.now = at('2026-12-01'); s.ctx.kiemTraPhieu()   // 32 days late
    expect(s.mails).toHaveLength(1); expect(s.cal.events.size).toBe(0)
  })
  it('I3: changing the day settings moves the events within a minute (no mails)', () => {
    const giao: any = { org: { admin: 'a', deliverSince: '2026-11-01' }, weddings: [wd('a')], now: at('2026-12-02') }
    const s = run(giao)
    s.ctx.kiemTraPhieu()
    giao.org.deliverPhotoDays = 12; giao.now = at('2026-12-02', '07:20'); s.ctx.kiemTraPhieu()
    expect([...s.cal.events.values()].map((e: any) => e.date.toISOString())).toEqual(['2026-12-05T17:00:00.000Z'])
    expect(s.mails).toHaveLength(1)
  })
  it('G6: assigning sends the editor one mail at once (also for those already assigned), never twice, again to a new person', () => {
    const p2 = { ...people, people: [...people.people, { id: 'n', name: 'Nguyên', email: 'nguyen@x.com' }] }
    const ws: any[] = [
      wd('a', { hasVideo: true, videoBy: { id: 'n', name: 'Nguyên' }, photoBy: { id: 'h', name: 'Hiếu Trần' } }),
      wd('b', { bride: 'Hảo', groom: 'Vy', hasVideo: true, videoBy: { id: 'n', name: 'Nguyên' }, photo: { link: '', history: [], deliveredAt: 5 }, photoBy: { id: 'h', name: 'Hiếu Trần' } }),
    ]
    const giao = { org: { admin: 'a', deliverSince: '2026-11-01' }, weddings: ws, now: at('2026-12-02', '20:15') }
    const s = sandbox([], { props: { giaoDay: '2026-12-02', giaoMark: '2026-12-02T13:00:00Z', giaoCfg: '10/25/2' }, cong: { config: p2, entries: [] }, giao })
    s.ctx.kiemTraPhieu()   // first run of this version: everyone already assigned is told once
    const sent = () => s.mails.map((m: any) => [m.to, m.subject])
    expect(sent()).toEqual([
      ['hieu@x.com', 'Giao việc: chỉnh ảnh – Thanh Huyền & Văn Thương (hạn 04/12)'],
      ['nguyen@x.com', 'MThanglee Studio giao việc: 2 bộ cần giao']])
    expect(s.mails[1].body).toContain('- Dựng video – Hảo & Vy')
    giao.now = at('2026-12-02', '20:16'); s.ctx.kiemTraPhieu()
    expect(s.mails).toHaveLength(2)
    Object.assign(ws[0], { photoBy: { id: 'n', name: 'Nguyên' }, serverAt: '2026-12-02T13:20:00Z' })
    giao.now = at('2026-12-02', '20:21'); s.ctx.kiemTraPhieu()
    expect(sent().slice(2)).toEqual([['nguyen@x.com', 'Giao việc: chỉnh ảnh – Thanh Huyền & Văn Thương (hạn 04/12)']])
    // the owner assigning himself gets no assignment mail
    Object.assign(ws[1], { bride: 'Hảo2' }); ws.push(wd('c', { bride: 'Tự', groom: 'Làm', photoBy: { id: 'o', name: 'Thắng Lê' }, serverAt: '2026-12-02T13:25:00Z' }))
    const s2 = sandbox([], { props: { giaoDay: '2026-12-02', giaoMark: '2026-12-02T13:24:00Z', giaoCfg: '10/25/2', giaoAsV1: '1' }, cong: { config: { ...p2, people: [...p2.people, { id: 'o', name: 'Thắng Lê', email: 'ADMIN@x.com' }] }, entries: [] }, giao })
    giao.now = at('2026-12-02', '20:26'); s2.ctx.kiemTraPhieu()
    expect(s2.mails).toEqual([])
  })
  it('keeps going when one mail fails, and retries it within the hour without mailing the others twice', () => {
    const giao = { org: { admin: 'a', deliverSince: '2026-11-01' }, weddings: [wd('a'), wd('b', { bride: 'Hảo', groom: 'Vy', date: '2026-11-22' })], now: at('2026-12-02') }
    const s = sandbox([], { props: {}, cong: { config: people, entries: [] }, giao, mailThrowsOn: 1 })
    expect(() => s.ctx.kiemTraPhieu()).toThrow()
    expect(s.mails).toHaveLength(1)
    giao.now = at('2026-12-02', '08:06'); s.ctx.kiemTraPhieu()
    expect(s.mails).toHaveLength(2)
    expect(new Set(s.mails.map((m: any) => m.subject)).size).toBe(2)
  })
})

describe('Apps Script syntax', () => {
  it('uses no logical assignment (??= ||= &&=), which Apps Script refuses to save', () => {
    expect(code).not.toMatch(/\?\?=|\|\|=|&&=/)
  })
})
