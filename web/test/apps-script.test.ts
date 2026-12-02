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
const enc = (v: any): any => typeof v === 'string' ? sv(v) : typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } } : { nullValue: null }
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

function sandbox(docs: unknown[], opts: { mailThrows?: boolean; mailThrowsOn?: number; queryStatus?: number; locked?: boolean; props?: Record<string, string>; cong?: { config: any; entries: any[] }; patchStatus?: number } = {}) {
  let reads = 0, mailCalls = 0
  const mails: { subject: string }[] = [], patches: { url: string; body: any }[] = [], logs: string[] = [], queries: any[] = [], headers: any[] = []
  const store = { docs }
  const props: Record<string, string> = { ...(opts.props || {}) }
  const cache: Record<string, string> = {}
  const ctx: any = {
    ScriptApp: { getOAuthToken: () => 'tok', getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => ({}) }) }) }), deleteTrigger: () => {} },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'admin@x.com' }) },
    Logger: { log: (m: string) => logs.push(String(m)) },
    MailApp: { sendEmail: (m: any) => { mailCalls++; if (opts.mailThrows || opts.mailThrowsOn === mailCalls) throw new Error('quota'); mails.push(m) } },
    LockService: { getScriptLock: () => ({ tryLock: () => !opts.locked, releaseLock: () => {} }) },
    CacheService: { getScriptCache: () => ({ get: (k: string) => cache[k] ?? null, put: (k: string, v: string) => { cache[k] = v } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => { props[k] = v } }) },
    UrlFetchApp: {
      fetch: (url: string, o: any) => {
        headers.push(o.headers)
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
  vm.createContext(ctx)
  vm.runInContext(code, ctx)
  return { ctx, mails, patches, logs, queries, headers, props, cache, reads: () => reads }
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

describe('Apps Script syntax', () => {
  it('uses no logical assignment (??= ||= &&=), which Apps Script refuses to save', () => {
    expect(code).not.toMatch(/\?\?=|\|\|=|&&=/)
  })
})
