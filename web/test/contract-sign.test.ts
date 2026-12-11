import { describe, it, expect } from 'vitest'
import { contractDefaults, contractText } from '../src/domain/contract'
import { contractCode, contractHash, freeze, nameOk, signMessage, signUrl } from '../src/domain/contractSign'
import type { Wedding } from '../src/domain/types'

const w = { id: 'x', kind: 'Cưới', date: '2026-12-04', bride: 'Phan Bùi Trung Anh', groom: 'Nguyễn Văn A', phoneBride: '0982023567',
  addrBride: '09 Huy Cận, Hoà Cường, Đà Nẵng', times: { tDepart: '07:00' } } as unknown as Wedding
const c = { ...contractDefaults(w, '2026-06-16'), travel: 1580000 }

describe('hợp đồng ký điện tử', () => {
  it('freezes exactly what the contract text says', () => {
    const f = freeze(w, c)
    expect(f.t.total).toBe(contractText(w, c).total)
    expect(f.wedding).toEqual({ bride: 'Phan Bùi Trung Anh', groom: 'Nguyễn Văn A', date: '2026-12-04' })
  })
  it('hash ignores key order and changes with the content', async () => {
    const f = freeze(w, c)
    const shuffled = JSON.parse(JSON.stringify({ wedding: f.wedding, t: f.t, c: Object.fromEntries(Object.entries(f.c).reverse()) }))
    expect(await contractHash(shuffled)).toBe(await contractHash(f))
    expect(await contractHash({ ...f, t: { ...f.t, total: '1 vnđ' } })).not.toBe(await contractHash(f))
    expect(await contractHash(f)).toMatch(/^[0-9a-f]{64}$/)
  })
  it('short code, link and message', () => {
    expect(contractCode('abcdEFGH123456789012345678901234')).toBe('ABCD-EFGH')
    expect(signUrl('tok')).toBe('https://sotay.mthangleestudio.com/hop-dong.html#tok')
    const m = signMessage('https://u')
    expect(m.endsWith('\nhttps://u')).toBe(true)
    expect(m).toContain('hai bạn')
    expect(m).not.toContain('anh chị')
  })
  it('a name needs at least two words', () => {
    expect(nameOk('Anh')).toBe(false)
    expect(nameOk(' Phan Bùi ')).toBe(true)
  })
})

// The smoke test seeds this frozen contract; it must stay what freeze() produces today.
import { readFileSync, writeFileSync } from 'node:fs'
it('smoke fixture is current', () => {
  const file = new URL('./fixtures/contract-frozen.json', import.meta.url)
  const now = JSON.stringify(freeze(w, c), null, 1)
  if (process.env.UPDATE_FIXTURES) writeFileSync(file, now)
  expect(readFileSync(file, 'utf8')).toBe(now)
})
