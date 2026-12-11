// Builds the "Hợp đồng chụp ảnh" Word file (.docx) in the browser, laid out like the owner's contract
// (Letter, Times New Roman 12). Loaded only when someone downloads a contract, so the app itself stays light.
import { AlignmentType, BorderStyle, Document, Footer, LineRuleType, Packer, PageBreak, PageNumber, Paragraph, Table, TableCell, TableRow, TabStopType, TextRun, WidthType } from 'docx'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { Wedding } from '../domain/types'
import { STUDIO, contractText, type ContractInput } from '../domain/contract'

const FONT = 'Times New Roman'
// Spacing measured from the owner's contract PDF (Word, Letter, Times New Roman 12): lines "1.5" (20.8 pt) for the
// parties and the opening, single (13.8 pt) for the package list, 1.15 (16 pt) on page 2. Twips: 20 = 1 pt.
const L1 = 240, L115 = 276, L15 = 360
type Opt = { before?: number; after?: number; line?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; indent?: number; tabs?: number[] }
const P = (children: TextRun[] | string, o: Opt = {}) => new Paragraph({
  children: typeof children === 'string' ? [new TextRun(children)] : children,
  spacing: { before: o.before ?? 0, after: o.after ?? 0, line: o.line ?? L115, lineRule: LineRuleType.AUTO },
  alignment: o.align, indent: o.indent ? { left: o.indent } : undefined,
  tabStops: o.tabs?.map(position => ({ type: TabStopType.LEFT, position })),
})
const B = (t: string) => new TextRun({ text: t, bold: true })
const R = (t: string) => new TextRun(t)
// "Label : value", the colon and the value on fixed tab stops like the original (colon 185.7 pt from the margin).
const field = (label: string, value: string, valueAt: number, bold = false) =>
  P([R(label), R('\t:'), new TextRun({ text: `\t${value}`, bold })], { line: L15, tabs: [3714, valueAt] })
const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const LINE = { style: BorderStyle.SINGLE, size: 4, color: '000000' }
const TEXT_W = 10084  // 12240 page − 1136 left − 1020 right (a hair more on the right so the studio address stays on one line)

export function contractDoc(w: Wedding, c: ContractInput) {
  const t = contractText(w, c)
  const head = new Table({
    width: { size: TEXT_W, type: WidthType.DXA }, columnWidths: [4092, 5992],
    borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
    rows: [new TableRow({ children: [
      new TableCell({ width: { size: 4092, type: WidthType.DXA }, children: [P([new TextRun({ text: STUDIO.name, bold: true, italics: true })], { align: AlignmentType.CENTER, line: 272 })] }),
      new TableCell({ width: { size: 5992, type: WidthType.DXA }, children: [
        P([B('Cộng Hòa Xã Hội Chủ Nghĩa Việt Nam')], { align: AlignmentType.CENTER, line: 272 }),
        P([B('Độc lập - Tự do - Hạnh phúc')], { align: AlignmentType.CENTER, line: 272 }),
        P([B('--o0o--')], { align: AlignmentType.CENTER, line: 272 })] }),
    ] })],
  })
  const half = TEXT_W / 2
  const cell = (text: string, bold = false) => new TableCell({ width: { size: half, type: WidthType.DXA }, children: [P([new TextRun({ text, bold })], { align: AlignmentType.CENTER, line: 272 })] })
  const price = new Table({
    width: { size: TEXT_W, type: WidthType.DXA }, columnWidths: [half, half],
    borders: { top: LINE, bottom: LINE, left: LINE, right: LINE, insideHorizontal: LINE, insideVertical: LINE },
    rows: [
      new TableRow({ children: [cell('Tên Dịch vụ', true), cell('Thành tiền', true)] }),
      ...t.rows.map(([a, b]) => new TableRow({ children: [cell(a), cell(b)] })),
      new TableRow({ children: [cell('Tổng tiền', true), cell(t.total, true)] }),
    ],
  })
  const dash = (text: string, o: Opt = {}) => P([R(`- ${text}`)], o)
  return new Document({
    creator: STUDIO.name, title: `Hợp đồng chụp ảnh – ${c.name}`,
    // Vietnamese, so Word checks spelling in Vietnamese instead of underlining every word as wrong English.
    styles: { default: { document: { run: { font: FONT, size: 24, language: { value: 'vi-VN', eastAsia: 'vi-VN', bidirectional: 'vi-VN' } } } } },
    sections: [{
      properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1452, bottom: 1440, left: 1136, right: 1020, footer: 990 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT], size: 20 })] })] }) },
      children: [
        head,
        P([new TextRun({ text: 'HỢP ĐỒNG CHỤP ẢNH', bold: true, size: 36 })], { align: AlignmentType.CENTER, before: 200, line: L1 }),
        P([new TextRun({ text: t.dateLine, italics: true })], { indent: 5080, before: 0, line: L1 }),
        P([B('BÊN SỬ DỤNG DỊCH VỤ')], { before: 554, line: L15 }),
        field('Tên khách hàng', c.name, 4206), field('Địa chỉ /Address', c.address, 4206), field('Điện thoại /Telephone Number', c.phone, 4206),
        P([B('BÊN CUNG CẤP DỊCH VỤ QUAY PHIM, CHỤP HÌNH')], { before: 416, line: L15 }),
        field('Tên đơn vị cung cấp', STUDIO.name, 4320, true), field('Địa chỉ/Address', STUDIO.address, 4320), field('Điện thoại /Telephone Number', STUDIO.phone, 4320),
        P([R('Sau khi bàn bạc, thỏa thuận thống nhất, 2 bên (hai bên) đồng ý kí hợp đồng '), B(t.pkgTitle), R(' với nội dung chi tiết như sau:')], { before: 450, line: L15 }),
        P([B('Thời gian thực hiện :')], { line: L15, before: 40 }),
        P([R('-\t'), R(`Vào lúc : ${t.when}`)], { line: L15, before: 40, tabs: [360] }),
        P([B(`${t.pkg.heading} :`)], { line: L1, before: 120 }),
        ...t.pkg.items.map(i => dash(i, { line: L1, indent: 360 })),
        new Paragraph({ children: [new PageBreak()] }),
        P([B('GIÁ TRỊ HỢP ĐỒNG VÀ PHƯƠNG THỨC THANH TOÁN')]),
        P([B('Giá trị hợp đồng:')], { before: 320 }),
        P('', { line: L115 }),
        price,
        P('', { line: L1 }),
        P([B('Phương thức thanh toán:')], { before: 40 }),
        dash(`Đặt cọc chốt lịch : ${t.deposit} sau khi kí hợp đồng`),
        dash(`Thanh toán hoàn tất : ${t.rest} sau khi hoàn thành buổi chụp từ 01 đến 02 ngày`),
        P([B('Thông tin chuyển khoản:')], { before: 240, line: L1 }),
        dash(`Số Tk ngân hàng : ${STUDIO.bank.account}`, { line: L1 }), dash(`Chủ tài khoản : ${STUDIO.bank.holder}`, { line: L1 }), dash(`Ngân Hàng : ${STUDIO.bank.bank}`, { line: L1 }),
        P([B('TRÁCH NHIỆM CỦA HAI BÊN')], { before: 600 }),
        P([B('Trách nhiệm của khách hàng :')], { before: 320 }),
        dash('Hỗ trợ cho studio trong quá trình chuẩn bị ý tưởng và quá trình chụp ảnh'),
        dash('Thanh toán đúng thời hạn ngay sau hoàn tất buổi chụp từ 01 đến 02 ngày'),
        P([B('Trách nhiệm của studio :')], { before: 320 }),
        dash('Gặp gỡ và trao đổi nội dung với khách hàng trước khi thực hiện.'),
        dash('Thực hiện việc chỉnh sửa và hoàn thiện file ảnh trong thời gian 7 ngày'),
        dash('Thực hiện việc chỉnh sửa và hoàn thiện video trong thời gian 20 - 25 ngày'),
      ],
    }],
  })
}

/** docx-js writes <w:displayBackgroundShape/>, which makes Word open the file in Web Layout (one endless page, the
 *  title centred across the window). Swap it for <w:view w:val="print"/> so it opens as normal pages, like the
 *  owner's own contract. */
export function printLayout(docx: Uint8Array): Uint8Array {
  const files = unzipSync(docx)
  const name = 'word/settings.xml'
  files[name] = strToU8(strFromU8(files[name]).replace('<w:displayBackgroundShape/>', '<w:view w:val="print"/>'))
  return zipSync(files, { level: 6 })
}
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** The finished .docx as a Blob (browser) and its file name. */
export async function contractBlob(w: Wedding, c: ContractInput) {
  const raw = new Uint8Array(await (await Packer.toBlob(contractDoc(w, c))).arrayBuffer())
  return { blob: new Blob([printLayout(raw).slice().buffer as ArrayBuffer], { type: DOCX }), name: contractText(w, c).fileName }
}
