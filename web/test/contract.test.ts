import { describe, it, expect } from 'vitest'
import { contractDefaults, contractText, longDate, money, titleCase } from '../src/domain/contract'
import type { Wedding } from '../src/domain/types'

const w = { id: 'x', kind: 'Cưới', date: '2026-12-04', bride: 'Phan Bùi Trung Anh', groom: 'Nguyễn Văn A', phoneBride: '0982023567', phoneGroom: '0905',
  addrBride: '09 Huy Cận, Hoà Cường, Đà Nẵng', addrGroom: '', addrRest: '', notes: '', times: { tDepart: '07:00', tArrive: '07:30' } } as unknown as Wedding

describe('hợp đồng', () => {
  it('writes dates and money the way the owner does', () => {
    expect(longDate('2026-06-16')).toBe('Thứ ba, ngày 16 tháng 06 năm 2026')
    expect(money(18580000)).toBe('18.580.000')
    expect(titleCase('Trọn gói ngày cưới nâng cao')).toBe('Trọn Gói Ngày Cưới Nâng Cao')
  })
  it('starts from the profile: bride signs, earliest ekip time, package price, 2.000.000 deposit', () => {
    const c = contractDefaults(w, '2026-06-16')
    expect(c).toMatchObject({ name: 'Phan Bùi Trung Anh', phone: '0982023567', address: '09 Huy Cận, Hoà Cường, Đà Nẵng', price: 17000000, deposit: 2000000, start: '05:30' })
  })
  it('adds travel to the total and leaves the rest after the deposit', () => {
    const t = contractText(w, { ...contractDefaults(w, '2026-06-16'), travel: 1580000 })
    expect(t.rows).toEqual([['Trọn gói ngày cưới nâng cao', '17.000.000 vnđ'], ['Phí di chuyển', '1.580.000 vnđ']])
    expect([t.total, t.deposit, t.rest]).toEqual(['18.580.000 vnđ', '2.000.000 VNĐ', '16.580.000 VNĐ'])
    expect(t.when).toBe('05 giờ 30, ngày 04 tháng 12 năm 2026')
    expect(t.fileName).toBe('Hop-dong_Phan-Bui-Trung-Anh_04-12-2026.docx')
  })
  it('no travel fee: no travel row', () => {
    expect(contractText(w, contractDefaults(w, '2026-06-16')).rows).toHaveLength(1)
  })
})
