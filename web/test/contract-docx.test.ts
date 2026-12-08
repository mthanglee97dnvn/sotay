import { it, expect } from 'vitest'
import { writeFileSync } from 'node:fs'
import { Packer } from 'docx'
import { strFromU8, unzipSync } from 'fflate'
import { contractDoc, printLayout } from '../src/ui/contractDocx'

const w = { id: 'x', kind: 'Cưới', date: '2026-12-04', bride: 'Phan Bùi Trung Anh', groom: '', hasVideo: true, times: {} } as never
const c = { name: 'Phan Bùi Trung Anh', address: '09 Huy Cận, Hoà Cường, Đà Nẵng', phone: '0982023567', pkgId: 'tron-goi-nang-cao', price: 17000000, travel: 1580000, deposit: 2000000, start: '05:30', signed: '2026-06-16' }

it('opens in Word as print pages, in Vietnamese', async () => {
  const out = printLayout(new Uint8Array(await Packer.toBuffer(contractDoc(w, c))))
  const z = unzipSync(out)
  const settings = strFromU8(z['word/settings.xml'])
  expect(settings).toContain('<w:view w:val="print"/>')
  expect(settings).not.toContain('displayBackgroundShape')
  expect(strFromU8(z['word/styles.xml'])).toContain('w:val="vi-VN"')
  if (process.env.CONTRACT_OUT) writeFileSync(process.env.CONTRACT_OUT, out)
})
