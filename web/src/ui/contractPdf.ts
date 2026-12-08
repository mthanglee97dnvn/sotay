import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { contractBlocks, toMs, vnTime, type Run } from '../domain/contractBlocks'
import { STUDIO } from '../domain/contract'
import type { ContractDoc } from '../domain/contractSign'

type Faces = { r: PDFFont; b: PDFFont; i: PDFFont; bi: PDFFont }
export type FontLoader = (name: string) => Promise<Uint8Array>
const fetchFont: FontLoader = async name => new Uint8Array(await (await fetch(`/fonts/${name}`)).arrayBuffer())

// Letter page, margins and spacing as measured from the owner's Word contract.
const W = 612, H = 792, ML = 56.8, MR = 51, TOP = 72.6, BOTTOM = 720, TW = W - ML - MR
const ASC = 0.891, INK = rgb(0, 0, 0), GREY = rgb(0.45, 0.45, 0.45)

export const pdfName = (d: ContractDoc) => d.frozen.t.fileName.replace(/\.docx$/, '.pdf')

/** The signed contract as a PDF. Same input → same bytes, so the studio's and the client's copies match. */
export async function contractPdf(d: ContractDoc, code: string, loadFont: FontLoader = fetchFont): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  const [r, b, i, bi] = await Promise.all(['Regular', 'Bold', 'Italic', 'BoldItalic'].map(async s => pdf.embedFont(await loadFont(`serif-${s}.ttf`), { subset: false })))
  const f: Faces = { r, b, i, bi }
  const sent = toMs(d.sentAt) ?? 0, signed = toMs(d.signedAt)
  pdf.setTitle(`Hợp đồng chụp ảnh – ${d.frozen.c.name}`); pdf.setAuthor('MThanglee Studio'); pdf.setCreator('Sổ Tay MThanglee'); pdf.setProducer('Sổ Tay MThanglee')
  pdf.setCreationDate(new Date(sent)); pdf.setModificationDate(new Date(signed ?? sent))

  let page!: PDFPage, y = 0
  const newPage = () => { page = pdf.addPage([W, H]); y = TOP }
  const need = (h: number) => { if (y + h > BOTTOM) newPage() }
  const text = (s: string, x: number, top: number, font: PDFFont, size = 12, color = INK) => page.drawText(s, { x, y: H - top - ASC * size, size, font, color })
  const centre = (s: string, x0: number, w: number, top: number, font: PDFFont, size = 12) => text(s, x0 + (w - font.widthOfTextAtSize(s, size)) / 2, top, font, size)

  // Word-wrap runs of mixed bold/regular into lines that fit `width`.
  const wrap = (runs: Run[], width: number, size = 12) => {
    const words = runs.flatMap(([t, bold]) => t.split(/(?<= )/).filter(Boolean).map(w => ({ w, font: bold ? f.b : f.r })))
    const lines: { w: string; font: PDFFont }[][] = [[]]; let x = 0
    for (const wd of words) {
      const ww = wd.font.widthOfTextAtSize(wd.w.trimEnd(), size)
      if (x + ww > width && lines.at(-1)!.length) { lines.push([]); x = 0 }
      lines.at(-1)!.push(wd); x += wd.font.widthOfTextAtSize(wd.w, size)
    }
    return lines
  }
  const para = (runs: Run[], x0: number, width: number, lh: number) => {
    for (const line of wrap(runs, width)) {
      need(lh); let x = x0
      for (const wd of line) { text(wd.w, x, y, wd.font); x += wd.font.widthOfTextAtSize(wd.w, 12) }
      y += lh
    }
  }

  newPage()
  for (const blk of contractBlocks(d.frozen.c, d.frozen.t)) {
    switch (blk.k) {
      case 'head': {
        const lw = 204.6
        centre(STUDIO.name, ML, lw, y, f.bi)
        ;['Cộng Hòa Xã Hội Chủ Nghĩa Việt Nam', 'Độc lập - Tự do - Hạnh phúc', '--o0o--'].forEach((s, n) => centre(s, ML + lw, TW - lw, y + n * 15.6, f.b))
        y += 3 * 15.6 + 10
        centre('HỢP ĐỒNG CHỤP ẢNH', ML, TW, y, f.b, 18); y += 20.6
        text(blk.date, ML + 254, y, f.i); y += 13.8
        break
      }
      case 'h': y += blk.before; para([[blk.text, true]], ML, TW, blk.lh); break
      case 'p': y += blk.before; para(blk.runs, ML, TW, blk.lh); break
      case 'field': {
        const lines = wrap([[blk.value, blk.bold]], TW - blk.valueAt)
        need(20.7); text(blk.label, ML, y, f.r); text(':', ML + 185.7, y, f.r)
        lines.forEach((l, n) => { if (n) need(20.7); text(l.map(w => w.w).join('').trimEnd(), ML + blk.valueAt, y, blk.bold ? f.b : f.r); y += 20.7 })
        break
      }
      case 'when': y += 2; need(20.7); text('-', ML, y, f.r); para([[blk.text]], ML + 18, TW - 18, 20.7); break
      case 'item': para([[`- ${blk.text}`]], ML + 18, TW - 18, 13.8); break
      case 'dash': para([[`- ${blk.text}`]], ML, TW, blk.lh); break
      case 'gap': y += blk.h; break
      case 'break': newPage(); break
      case 'table': {
        const rows: [string, string, boolean][] = [['Tên Dịch vụ', 'Thành tiền', true], ...blk.rows.map(([a, c]): [string, string, boolean] => [a, c, false]), ['Tổng tiền', blk.total, true]]
        const rh = 16.3, cw = TW / 2
        need(rh * rows.length)
        rows.forEach(([a, c, bold], n) => {
          const top = y + n * rh, fnt = bold ? f.b : f.r
          centre(a, ML, cw, top + 1.6, fnt); centre(c, ML + cw, cw, top + 1.6, fnt)
          page.drawLine({ start: { x: ML, y: H - top }, end: { x: ML + TW, y: H - top }, thickness: 0.5, color: INK })
        })
        const bottom = y + rows.length * rh
        page.drawLine({ start: { x: ML, y: H - bottom }, end: { x: ML + TW, y: H - bottom }, thickness: 0.5, color: INK })
        for (const x of [ML, ML + cw, ML + TW]) page.drawLine({ start: { x, y: H - y }, end: { x, y: H - bottom }, thickness: 0.5, color: INK })
        y = bottom
        break
      }
    }
  }

  // Signatures: studio left, client right.
  y += 34; need(130)
  const cw = TW / 2
  centre('ĐẠI DIỆN STUDIO', ML, cw, y, f.b); centre('KHÁCH HÀNG', ML + cw, cw, y, f.b)
  y += 16
  const sig = async (png: string | undefined, x0: number) => {
    if (!png) return
    const img = await pdf.embedPng(png)
    const s = Math.min(150 / img.width, 60 / img.height)
    page.drawImage(img, { x: x0 + (cw - img.width * s) / 2, y: H - y - 66 + (60 - img.height * s) / 2, width: img.width * s, height: img.height * s })
  }
  await sig(d.studioSig, ML); await sig(d.clientSig, ML + cw)
  y += 72
  centre(STUDIO.bank.holder, ML, cw, y, f.b); if (d.clientName) centre(d.clientName, ML + cw, cw, y, f.b)

  const foot = `Mã hợp đồng ${code} · ${signed ? `Khách ký lúc ${vnTime(signed)}` : 'Khách chưa ký'} · Mã kiểm tra ${d.hash.slice(0, 16)}`
  pdf.getPages().forEach((p, n) => {
    p.drawText(foot, { x: ML, y: 46, size: 8, font: r, color: GREY })
    const num = String(n + 1)
    p.drawText(num, { x: W - MR - r.widthOfTextAtSize(num, 10), y: 46, size: 10, font: r, color: INK })
  })
  return pdf.save({ useObjectStreams: false })
}
