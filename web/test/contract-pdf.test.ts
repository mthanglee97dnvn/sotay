import { describe, it, expect } from 'vitest'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { contractDefaults } from '../src/domain/contract'
import { freeze, type ContractDoc } from '../src/domain/contractSign'
import { contractPdf, pdfName } from '../src/ui/contractPdf'
import type { Wedding } from '../src/domain/types'

const w = { id: 'x', kind: 'Cưới', date: '2026-12-04', bride: 'Phan Bùi Trung Anh', groom: 'Nguyễn Văn A', phoneBride: '0982023567',
  addrBride: '09 Huy Cận, Hoà Cường, Đà Nẵng', times: { tDepart: '07:00' } } as unknown as Wedding
// 1×1 transparent PNG stands in for both signatures.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
const d: ContractDoc = { org: 'mthanglee', weddingId: 'x', frozen: freeze(w, { ...contractDefaults(w, '2026-06-16'), travel: 1580000 }), hash: 'f'.repeat(64),
  studioSig: PNG, status: 'signed', sentAt: Date.UTC(2026, 11, 8, 7), clientName: 'Phan Bùi Trung Anh', clientSig: PNG, signedAt: Date.UTC(2026, 11, 8, 7, 32) }
const load = async (n: string) => new Uint8Array(readFileSync(new URL(`../public/fonts/${n}`, import.meta.url)))

describe('hợp đồng PDF', () => {
  it('keeps Vietnamese text, totals, signatures and the code', async () => {
    const bytes = await contractPdf(d, 'ABCD-EFGH', load)
    const file = join(mkdtempSync(join(tmpdir(), 'hd-')), 'a.pdf')
    writeFileSync(file, bytes)
    if (process.env.CONTRACT_PDF) writeFileSync(process.env.CONTRACT_PDF, bytes)
    const txt = execFileSync('pdftotext', ['-layout', file, '-']).toString()
    for (const s of ['HỢP ĐỒNG CHỤP ẢNH', 'Phan Bùi Trung Anh', '18.580.000 vnđ', 'ĐẠI DIỆN STUDIO', 'Mã hợp đồng ABCD-EFGH', 'Khách ký lúc 14:32 ngày 08/12/2026', 'Đà Nẵng'])
      expect(txt).toContain(s)
    const pages = Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [file]).toString())![1])
    expect(pages).toBeGreaterThanOrEqual(2); expect(pages).toBeLessThanOrEqual(3)
  })
  it('same contract → same file', async () => {
    const a = await contractPdf(d, 'ABCD-EFGH', load), b = await contractPdf(d, 'ABCD-EFGH', load)
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true)
  })
  it('names the file like the Word one', () => {
    expect(pdfName(d)).toBe('Hop-dong_Phan-Bui-Trung-Anh_04-12-2026.pdf')
  })
})
