// Builds the "Hợp đồng chụp ảnh" Word file (.docx) in the browser, laid out like the owner's contract
// (Letter, Times New Roman 12). Loaded only when someone downloads a contract, so the app itself stays light.
import { AlignmentType, BorderStyle, Document, LevelFormat, Packer, PageBreak, Paragraph, Table, TableCell, TableRow, TabStopType, TextRun, WidthType } from 'docx'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { Wedding } from '../domain/types'
import { STUDIO, contractText, type ContractInput } from '../domain/contract'

const FONT = 'Times New Roman'
const P = (children: TextRun[] | string, o: Record<string, unknown> = {}) =>
  new Paragraph({ children: typeof children === 'string' ? [new TextRun(children)] : children, ...o })
const B = (t: string) => new TextRun({ text: t, bold: true })
const gap = (n = 1) => Array.from({ length: n }, () => P(''))
// "Label : value" lines with the colon and the value on fixed tab stops, like the original.
const field = (label: string, value: string, bold = false) => P([new TextRun(label), new TextRun('\t:'), new TextRun({ text: `\t${value}`, bold })],
  { tabStops: [{ type: TabStopType.LEFT, position: 3100 }, { type: TabStopType.LEFT, position: 3500 }], spacing: { after: 80 } })
const dash = (t: string, bold = false) => P([new TextRun({ text: `-  ${t}`, bold })], { spacing: { after: 40 } })
const heading = (t: string) => P([B(t)], { spacing: { before: 240, after: 120 } })
const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const LINE = { style: BorderStyle.SINGLE, size: 4, color: '000000' }

export function contractDoc(w: Wedding, c: ContractInput) {
  const t = contractText(w, c)
  const head = new Table({
    width: { size: 9360, type: WidthType.DXA }, columnWidths: [3600, 5760],
    borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
    rows: [new TableRow({ children: [
      new TableCell({ width: { size: 3600, type: WidthType.DXA }, children: [P([new TextRun({ text: STUDIO.name, bold: true, italics: true })], { alignment: AlignmentType.CENTER })] }),
      new TableCell({ width: { size: 5760, type: WidthType.DXA }, children: [
        P([B('Cộng Hòa Xã Hội Chủ Nghĩa Việt Nam')], { alignment: AlignmentType.CENTER }),
        P([B('Độc lập - Tự do - Hạnh phúc')], { alignment: AlignmentType.CENTER }),
        P([B('--o0o--')], { alignment: AlignmentType.CENTER })] }),
    ] })],
  })
  const cell = (text: string, w: number, bold = false) => new TableCell({ width: { size: w, type: WidthType.DXA }, children: [P([new TextRun({ text, bold })], { alignment: AlignmentType.CENTER })] })
  const price = new Table({
    width: { size: 9000, type: WidthType.DXA }, columnWidths: [5000, 4000], alignment: AlignmentType.CENTER,
    borders: { top: LINE, bottom: LINE, left: LINE, right: LINE, insideHorizontal: LINE, insideVertical: LINE },
    rows: [
      new TableRow({ children: [cell('Tên Dịch vụ', 5000, true), cell('Thành tiền', 4000, true)] }),
      ...t.rows.map(([a, b]) => new TableRow({ children: [cell(a, 5000), cell(b, 4000)] })),
      new TableRow({ children: [cell('Tổng tiền', 5000, true), cell(t.total, 4000, true)] }),
    ],
  })
  return new Document({
    creator: STUDIO.name, title: `Hợp đồng chụp ảnh – ${c.name}`,
    // Vietnamese, so Word checks spelling in Vietnamese instead of underlining every word as wrong English.
    styles: { default: { document: { run: { font: FONT, size: 24, language: { value: 'vi-VN', eastAsia: 'vi-VN', bidirectional: 'vi-VN' } } } } },
    numbering: { config: [{ reference: 'pkg', levels: [{ level: 0, format: LevelFormat.BULLET, text: '-', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 300 } } } }] }] },
    sections: [{
      properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1080, bottom: 1080, left: 1260, right: 1260 } } },
      children: [
        head,
        P([new TextRun({ text: 'HỢP ĐỒNG CHỤP ẢNH', bold: true, size: 32 })], { alignment: AlignmentType.CENTER, spacing: { before: 240 } }),
        P([new TextRun({ text: t.dateLine, italics: true })], { alignment: AlignmentType.CENTER, spacing: { after: 240 } }),
        heading('BÊN SỬ DỤNG DỊCH VỤ'),
        field('Tên khách hàng', c.name), field('Địa chỉ /Address', c.address), field('Điện thoại /Telephone Number', c.phone),
        heading('BÊN CUNG CẤP DỊCH VỤ QUAY PHIM, CHỤP HÌNH'),
        field('Tên đơn vị cung cấp', STUDIO.name, true), field('Địa chỉ/Address', STUDIO.address), field('Điện thoại /Telephone Number', STUDIO.phone),
        ...gap(),
        P([new TextRun('Sau khi bàn bạc, thỏa thuận thống nhất, 2 bên (hai bên) đồng ý kí hợp đồng '), B(t.pkgTitle), new TextRun(' với nội dung chi tiết như sau:')], { spacing: { after: 120 }, alignment: AlignmentType.JUSTIFIED }),
        P([B('Thời gian thực hiện :')], { spacing: { after: 80 } }),
        dash(`Vào lúc : ${t.when}`),
        P([B(`${t.pkg.heading} :`)], { spacing: { before: 160, after: 60 } }),
        ...t.pkg.items.map(i => new Paragraph({ children: [new TextRun(i)], numbering: { reference: 'pkg', level: 0 } })),
        new Paragraph({ children: [new PageBreak()] }),
        heading('GIÁ TRỊ HỢP ĐỒNG VÀ PHƯƠNG THỨC THANH TOÁN'),
        P([B('Giá trị hợp đồng:')], { spacing: { after: 120 } }),
        price,
        ...gap(),
        P([B('Phương thức thanh toán:')], { spacing: { after: 60 } }),
        dash(`Đặt cọc chốt lịch : ${t.deposit} sau khi kí hợp đồng`),
        dash(`Thanh toán hoàn tất : ${t.rest} sau khi hoàn thành buổi chụp từ 01 đến 02 ngày`),
        P([B('Thông tin chuyển khoản:')], { spacing: { before: 200, after: 60 } }),
        dash(`Số Tk ngân hàng : ${STUDIO.bank.account}`), dash(`Chủ tài khoản : ${STUDIO.bank.holder}`), dash(`Ngân Hàng : ${STUDIO.bank.bank}`),
        ...gap(),
        heading('TRÁCH NHIỆM CỦA HAI BÊN'),
        P([B('Trách nhiệm của khách hàng :')], { spacing: { after: 60 } }),
        dash('Hỗ trợ cho studio trong quá trình chuẩn bị ý tưởng và quá trình chụp ảnh'),
        dash('Thanh toán đúng thời hạn ngay sau hoàn tất buổi chụp từ 01 đến 02 ngày'),
        P([B('Trách nhiệm của studio :')], { spacing: { before: 200, after: 60 } }),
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
  return { blob: new Blob([printLayout(raw)], { type: DOCX }), name: contractText(w, c).fileName }
}
