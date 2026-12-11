import { describe, it, expect } from 'vitest'
import { fieldsFor } from '../src/domain/ceremony'
import { timelineNote } from '../src/domain/note'
import { parseBooking } from '../src/domain/calparse'
import { inviteMessage, mergeAnswers, validateAnswers } from '../src/domain/invite'
import { emptyWedding } from '../src/domain/wedding'
import { dayMarks } from '../src/domain/daymarks'
import type { Wedding } from '../src/domain/types'

const hp = { ...emptyWedding('a@b.c'), id: 'x', kind: 'Hôn phối', date: '2026-12-20', bride: 'Maria Ngọc Anh', groom: 'Giuse Minh Quân',
  phoneBride: '0905111222', phoneGroom: '0905333444', addrChurch: 'Nhà thờ Chính toà Đà Nẵng, 156 Trần Phú', times: { tMass: '09:00' } } as Wedding

describe('phiếu Hôn phối', () => {
  it('asks only for the couple and the church, with the two church times worked out', () => {
    const f = fieldsFor('Hôn phối')
    expect(f.filter(x => x.sec).map(x => x.sec)).toEqual(['Cô dâu & chú rể', 'Nhà thờ'])
    expect(f.map(x => x.k).filter(Boolean)).toEqual(['kind', 'date', 'bride', 'groom', 'phoneBride', 'phoneGroom', 'tFamChurch', 'tCrewChurch', 'addrChurch', 'tMass'])
    expect(f.find(x => x.k === 'tFamChurch')).toMatchObject({ derived: true, from: 'tMass', minus: 90 })
    expect(f.find(x => x.k === 'tCrewChurch')).toMatchObject({ derived: true, from: 'tMass', minus: 105 })
    expect(f.find(x => x.k === 'kind')!.opts).toContain('Hôn phối')
    expect(fieldsFor('Cưới').some(x => x.k === 'addrChurch' || x.sec === 'Nhà thờ')).toBe(false)
  })
  it('needs the church address; takes it and the mass time from the client', () => {
    expect(validateAnswers('Hôn phối', { date: '2026-12-20', bride: 'A', groom: 'B', phoneGroom: '1' })).toEqual(['Tên và địa chỉ nhà thờ / giáo xứ'])
    const p = mergeAnswers(emptyWedding('a@b.c'), { kind: 'Hôn phối', addrChurch: 'Giáo xứ Thanh Đức', tMass: '16:30' })
    expect(p).toMatchObject({ kind: 'Hôn phối', addrChurch: 'Giáo xứ Thanh Đức', times: { tMass: '16:30' } })
    expect(inviteMessage('Hôn phối', 'u')).toContain('lễ hôn phối')
  })
  it('timeline: crew 1h45 and family 1h30 before the mass', () => {
    expect(dayMarks(hp)).toEqual([
      { t: '07:15', l: 'Ekip đến nhà thờ', crew: true },
      { t: '07:30', l: 'Cô dâu & gia đình có mặt', crew: false },
      { t: '09:00', l: 'Thánh lễ', crew: false }])
  })
  it('copy note has a church section and reads back through the calendar sync', () => {
    const n = timelineNote(hp)
    expect(n).toContain(`* Nhà thờ
- Tên nhà thờ : Nhà thờ Chính toà Đà Nẵng, 156 Trần Phú
- SĐT cô dâu : 0905111222
- SĐT chú rể : 0905333444
- Giờ cử hành thánh lễ hôn phối : 9h00
- Giờ cô dâu và gia đình có mặt : 7h30 (7h15 Ekip có mặt)`)
    expect(n).not.toContain('Nhà trai')
    const b = parseBooking({ id: 'e', summary: 'Phóng sự hôn phối - Ngọc Anh / Page (2 Chụp)', description: n, start: { dateTime: '2026-12-20T07:00:00+07:00' } } as never)!
    expect(b).toMatchObject({ kind: 'Hôn phối', addrChurch: 'Nhà thờ Chính toà Đà Nẵng, 156 Trần Phú', phoneBride: '0905111222', phoneGroom: '0905333444' })
    expect(b.times).toEqual({ tMass: '09:00' })
  })
})

import { readFileSync } from 'node:fs'
import { ANSWER_KEYS } from '../src/domain/ceremony'
it('every answer the client form can send is allowed by the security rules', () => {
  const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8')
  const allowed = /a\.keys\(\)\.hasOnly\(\[([^\]]+)\]\)/.exec(rules)![1].match(/'([^']+)'/g)!.map(s => s.slice(1, -1))
  for (const k of [...ANSWER_KEYS, 'note']) expect(allowed, k).toContain(k)
})

import { contractDefaults } from '../src/domain/contract'
it('a Hôn phối contract starts when the ekip reaches the church', () => {
  expect(contractDefaults(hp, '2026-12-01').start).toBe('07:15')
})
