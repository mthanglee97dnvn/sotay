import { describe, it, expect } from 'vitest'
import { deliverCfg, tracked, LATE_MAX, coupleDeliver, assignMail, deadlines, reminderFor, leftText, deliverMail, deliverEvent } from '../src/domain/deliver'
import { emptyWedding } from '../src/domain/wedding'
import type { Wedding } from '../src/domain/types'
import { newerBuild } from '../src/domain/update'

const w = (o: Partial<Wedding> = {}): Wedding => ({ ...emptyWedding('a@x.vn'), id: 'w1', bride: 'Thanh Huyền', groom: 'Văn Thương', date: '2026-11-24', hasVideo: true, ...o })
const cfg = deliverCfg({})

describe('delivery deadlines', () => {
  it('defaults to 10 / 25 days, reminder 2 days before, and clamps', () => {
    expect(cfg).toEqual({ photoDays: 10, videoDays: 25, remindDays: 2, since: undefined })
    expect(deliverCfg({ deliverPhotoDays: 0, deliverVideoDays: 500, deliverRemindDays: 3, deliverSince: '2026-12-02' })).toEqual({ photoDays: 1, videoDays: 90, remindDays: 3, since: '2026-12-02' })
  })
  it('reminds at most 28 days ahead (Google Calendar refuses more)', () => {
    expect(deliverCfg({ deliverRemindDays: 40 }).remindDays).toBe(28)
  })
  it('tracks a deadline from the start day, until delivered or 30 days late', () => {
    const d = (due: string, delivered?: number) => ({ kind: 'photo' as const, due, left: 0, ...(delivered ? { delivered } : {}) })
    expect(LATE_MAX).toBe(30)
    expect(tracked(d('2026-12-04'), '2026-12-02', '2026-12-02')).toBe(true)
    expect(tracked(d('2026-12-01'), '2026-12-02', '2026-12-02')).toBe(false)   // before the start day
    expect(tracked(d('2026-11-02'), '2026-12-02', '2026-11-01')).toBe(true)    // 30 days late
    expect(tracked(d('2026-11-01'), '2026-12-02', '2026-11-01')).toBe(false)   // 31 days late
    expect(tracked(d('2026-12-04', 5), '2026-12-02', '2026-12-02')).toBe(false)
    expect(tracked(d('2026-12-04'), '2026-12-02', undefined)).toBe(false)
  })
  it('gives photo and video deadlines; no video without filming', () => {
    expect(deadlines(w(), cfg, '2026-12-02')).toEqual([{ kind: 'photo', due: '2026-12-04', left: 2 }, { kind: 'video', due: '2026-12-19', left: 17 }])
    expect(deadlines(w({ hasVideo: false }), cfg, '2026-12-02').map(d => d.kind)).toEqual(['photo'])
    expect(deadlines(w({ date: '' }), cfg, '2026-12-02')).toEqual([])
    expect(deadlines(w({ photo: { link: '', history: [], deliveredAt: 5 } }), cfg, '2026-12-02')[0].delivered).toBe(5)
  })
  it('reminds exactly n days before, on the day, and every day after', () => {
    expect(reminderFor('2026-12-04', '2026-12-02', 2)).toBe('before')
    expect(reminderFor('2026-12-04', '2026-12-01', 2)).toBe(null)
    expect(reminderFor('2026-12-04', '2026-12-03', 2)).toBe(null)
    expect(reminderFor('2026-12-04', '2026-12-04', 2)).toBe('today')
    expect(reminderFor('2026-12-04', '2026-12-09', 2)).toBe('late')
  })
  it('words how much time is left', () => {
    expect(leftText({ kind: 'photo', due: '', left: 3 })).toBe('còn 3 ngày')
    expect(leftText({ kind: 'photo', due: '', left: 0 })).toBe('hạn hôm nay')
    expect(leftText({ kind: 'photo', due: '', left: -2 })).toBe('trễ 2 ngày')
    expect(leftText({ kind: 'photo', due: '', left: -2, delivered: new Date(2026, 11, 3, 10).getTime() })).toBe('Đã giao 03/12')
  })
  it('one entry per couple: waits for every item, then for the final confirmation', () => {
    const c = deliverCfg({ deliverSince: '2026-11-01' })
    const open = coupleDeliver(w(), c, '2026-12-02')
    expect([open.inList, open.allDone, open.urgent, open.items.map(d => d.kind)]).toEqual([true, false, 2, ['photo', 'video']])
    const photoDone = coupleDeliver(w({ photo: { link: '', history: [], deliveredAt: 5 } }), c, '2026-12-02')
    expect([photoDone.inList, photoDone.allDone, photoDone.urgent]).toEqual([true, false, 17])
    const both = w({ photo: { link: '', history: [], deliveredAt: 5 }, video: { link: '', history: [], deliveredAt: 6 } })
    expect([coupleDeliver(both, c, '2026-12-02').inList, coupleDeliver(both, c, '2026-12-02').allDone]).toEqual([true, true])
    expect(coupleDeliver({ ...both, deliverDone: 7 }, c, '2026-12-02').inList).toBe(false)   // confirmed
    expect(coupleDeliver(w(), deliverCfg({ deliverSince: '2026-12-20' }), '2026-12-02').inList).toBe(false)   // before the start day
    expect(coupleDeliver(w({ date: '2026-12-10' }), c, '2026-12-02').inList).toBe(false)   // not held yet
    expect(coupleDeliver(w({ cancelled: true }), c, '2026-12-02').inList).toBe(false)
  })
  it('writes one assignment mail listing every set given to the editor', () => {
    const items = [{ w: w({ date: '2026-11-07', bride: 'Trâm Anh', groom: 'Trọng Khánh' }), kind: 'video' as const, due: '2026-12-02' }, { w: w({ bride: 'Thanh Loan', groom: 'Đắc Ánh' }), kind: 'photo' as const, due: '2026-12-04' }]
    expect(assignMail('Nguyên', items, '2026-12-02', 2)).toEqual({
      subject: 'MThanglee Studio giao việc: 2 bộ cần giao',
      body: `Chào Nguyên,

MThanglee Studio vừa giao cho bạn:
- Dựng video – Trâm Anh & Trọng Khánh (Cưới 07/11/2026): hạn 02/12, hạn hôm nay
- Chỉnh ảnh – Thanh Loan & Đắc Ánh (Cưới 24/11/2026): hạn 04/12, còn 2 ngày

Sổ Tay sẽ gửi mail nhắc bạn trước hạn 2 ngày, đúng ngày hạn và mỗi sáng nếu trễ.
Mở Sổ Tay: https://sotay.mthangleestudio.com/

MThanglee Studio` })
    expect(assignMail('Hiếu Trần', items.slice(1), '2026-12-02', 2).subject).toBe('Giao việc: chỉnh ảnh – Thanh Loan & Đắc Ánh (hạn 04/12)')
  })
  it('tells whether a newer app build is out', () => {
    expect(newerBuild('<script type="module" src="/assets/index-NEW1.js"></script>', '/assets/index-OLD1.js')).toBe(true)
    expect(newerBuild('<script type="module" src="/assets/index-OLD1.js"></script>', 'https://x/assets/index-OLD1.js')).toBe(false)
    expect(newerBuild('<html>offline</html>', '/assets/index-OLD1.js')).toBe(false)
  })
  it('writes the reminder mail', () => {
    expect(deliverMail(w(), 'photo', '2026-12-04', '2026-12-02', 'Hiếu Trần')).toEqual({
      subject: 'Còn 2 ngày giao ảnh – Thanh Huyền & Văn Thương (hạn 04/12)',
      body: `Chào Hiếu Trần,

Còn 2 ngày tới hạn giao ảnh cho Thanh Huyền & Văn Thương.
- Lễ: Cưới, Thứ Ba, 24/11/2026
- Hạn giao ảnh: Thứ Sáu, 04/12/2026
- Người chỉnh ảnh: Hiếu Trần

Giao xong nhớ báo để MThanglee Studio đánh dấu "Đã giao" trên Sổ Tay nhé.
Mở Sổ Tay: https://sotay.mthangleestudio.com/

MThanglee Studio` })
    expect(deliverMail(w(), 'video', '2026-12-19', '2026-12-19').subject).toBe('Hôm nay hạn giao video – Thanh Huyền & Văn Thương')
    const late = deliverMail(w(), 'photo', '2026-12-04', '2026-12-07')
    expect(late.subject).toBe('Trễ 3 ngày giao ảnh – Thanh Huyền & Văn Thương')
    expect(late.body).toContain('Chào anh,')
    expect(late.body).toContain('Đã trễ 3 ngày so với hạn giao ảnh cho Thanh Huyền & Văn Thương.')
    expect(late.body).toContain('- Người chỉnh ảnh: chưa chia')
    expect(deliverMail(w(), 'video', '2026-12-19', '2026-12-19').body).toContain('- Người dựng video: chưa chia')
    const noMail = deliverMail(w(), 'photo', '2026-12-04', '2026-12-04', 'Tân Tân', '').body
    expect(noMail).toContain('Chào anh,'); expect(noMail).toContain('- Người chỉnh ảnh: Tân Tân')
  })
  it('describes the calendar event', () => {
    expect(deliverEvent(w(), 'video', '2026-12-19')).toEqual({ title: 'Hạn giao video – Thanh Huyền & Văn Thương', description: 'Lễ Cưới 24/11/2026 · Mở Sổ Tay: https://sotay.mthangleestudio.com/', date: '2026-12-19' })
  })
})
