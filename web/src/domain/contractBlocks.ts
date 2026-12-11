import { STUDIO, type ContractInput, type ContractText } from './contract'

/** One piece of the contract, with the spacing measured from the owner's Word file (points). */
export type Run = [text: string, bold?: boolean]
export type Block =
  | { k: 'head'; date: string }
  | { k: 'h'; text: string; before: number; lh: number }
  | { k: 'field'; label: string; value: string; valueAt: number; bold?: boolean }
  | { k: 'p'; runs: Run[]; before: number; lh: number }
  | { k: 'when'; text: string }
  | { k: 'item'; text: string }
  | { k: 'dash'; text: string; lh: number }
  | { k: 'gap'; h: number }
  | { k: 'table'; rows: [string, string][]; total: string }
  | { k: 'break' }

const L15 = 20.7, L1 = 13.8, L115 = 15.87

export function contractBlocks(c: ContractInput, t: ContractText): Block[] {
  const field = (label: string, value: string, valueAt: number, bold = false): Block => ({ k: 'field', label, value, valueAt, bold })
  return [
    { k: 'head', date: t.dateLine },
    { k: 'h', text: 'BÊN SỬ DỤNG DỊCH VỤ', before: 27.7, lh: L15 },
    field('Tên khách hàng', c.name, 210.3), field('Địa chỉ /Address', c.address, 210.3), field('Điện thoại /Telephone Number', c.phone, 210.3),
    { k: 'h', text: 'BÊN CUNG CẤP DỊCH VỤ QUAY PHIM, CHỤP HÌNH', before: 20.8, lh: L15 },
    field('Tên đơn vị cung cấp', STUDIO.name, 216, true), field('Địa chỉ/Address', STUDIO.address, 216), field('Điện thoại /Telephone Number', STUDIO.phone, 216),
    { k: 'p', runs: [['Sau khi bàn bạc, thỏa thuận thống nhất, 2 bên (hai bên) đồng ý kí hợp đồng '], [t.pkgTitle, true], [' với nội dung chi tiết như sau:']], before: 22.5, lh: L15 },
    { k: 'h', text: 'Thời gian thực hiện :', before: 2, lh: L15 },
    { k: 'when', text: `Vào lúc : ${t.when}` },
    { k: 'h', text: `${t.pkg.heading} :`, before: 6, lh: L1 },
    ...t.pkg.items.map((text): Block => ({ k: 'item', text })),
    { k: 'break' },
    { k: 'h', text: 'GIÁ TRỊ HỢP ĐỒNG VÀ PHƯƠNG THỨC THANH TOÁN', before: 0, lh: L115 },
    { k: 'h', text: 'Giá trị hợp đồng:', before: 16, lh: L115 },
    { k: 'gap', h: L115 },
    { k: 'table', rows: t.rows, total: t.total },
    { k: 'gap', h: L1 },
    { k: 'h', text: 'Phương thức thanh toán:', before: 2, lh: L115 },
    { k: 'dash', text: `Đặt cọc chốt lịch : ${t.deposit} sau khi kí hợp đồng`, lh: L115 },
    { k: 'dash', text: `Thanh toán hoàn tất : ${t.rest} sau khi hoàn thành buổi chụp từ 01 đến 02 ngày`, lh: L115 },
    { k: 'h', text: 'Thông tin chuyển khoản:', before: 12, lh: L1 },
    { k: 'dash', text: `Số Tk ngân hàng : ${STUDIO.bank.account}`, lh: L1 },
    { k: 'dash', text: `Chủ tài khoản : ${STUDIO.bank.holder}`, lh: L1 },
    { k: 'dash', text: `Ngân Hàng : ${STUDIO.bank.bank}`, lh: L1 },
    { k: 'h', text: 'TRÁCH NHIỆM CỦA HAI BÊN', before: 30, lh: L115 },
    { k: 'h', text: 'Trách nhiệm của khách hàng :', before: 16, lh: L115 },
    { k: 'dash', text: 'Hỗ trợ cho studio trong quá trình chuẩn bị ý tưởng và quá trình chụp ảnh', lh: L115 },
    { k: 'dash', text: 'Thanh toán đúng thời hạn ngay sau hoàn tất buổi chụp từ 01 đến 02 ngày', lh: L115 },
    { k: 'h', text: 'Trách nhiệm của studio :', before: 16, lh: L115 },
    { k: 'dash', text: 'Gặp gỡ và trao đổi nội dung với khách hàng trước khi thực hiện.', lh: L115 },
    { k: 'dash', text: 'Thực hiện việc chỉnh sửa và hoàn thiện file ảnh trong thời gian 7 ngày', lh: L115 },
    { k: 'dash', text: 'Thực hiện việc chỉnh sửa và hoàn thiện video trong thời gian 20 - 25 ngày', lh: L115 },
  ]
}

/** "14:32 ngày 08/12/2026" in Vietnam time. */
export function vnTime(ms: number): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', hourCycle: 'h23' })
    .formatToParts(new Date(ms)).map(x => [x.type, x.value]))
  return `${p.hour}:${p.minute} ngày ${p.day}/${p.month}/${p.year}`
}
export const toMs = (v: unknown): number | null => typeof v === 'number' ? v
  : v instanceof Date ? v.getTime() : (v as { toMillis?: () => number } | null)?.toMillis?.() ?? null
