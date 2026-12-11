// Hợp đồng chụp ảnh: everything that changes per couple, as plain data. The Word file itself is built in
// ui/contractDocx.ts from this, so the wording here can be tested without Word.
import type { Wedding } from './types'
import { derived } from './note'
import { normClock } from './ceremony'

export interface Pkg { id: string; name: string; heading: string; price: number; items: string[] }

/** Packages offered in the contract. First draft from the owner's "Trọn gói ngày cưới nâng cao" contract (16/06/2026). */
export const PACKAGES: Pkg[] = [{
  id: 'tron-goi-nang-cao',
  name: 'Trọn gói ngày cưới nâng cao',
  heading: 'Trọn gói quay phim chụp ảnh phóng sự cưới nâng cao',
  price: 17_000_000,
  items: [
    '2 Thợ chụp ảnh & 2 Thợ quay phim',
    'Hỗ trợ tư vấn và lên ý tưởng quay chụp cho ngày cưới',
    'EKIP có mặt tại nhà trai trước giờ xuất phát 90 phút',
    'EKIP có mặt tại nhà gái trước giờ làm lễ 90 phút',
    'Hỗ trợ setup đèn led trợ sáng tại gia tiên nhà cô dâu',
    'Hỗ trợ phụ kiện chụp ảnh cho cô dâu trước khi lễ diễn ra (quạt giấy, dù giấy, pháo kim tuyến)',
    'Chụp ảnh váy cưới với manocanh tại sân khấu nhà hàng (nếu có)',
    'Chụp ảnh set phụ kiện (thiệp cưới, nhẫn, hoa, giày cưới,…) cho cô dâu tại nhà hàng (nếu có)',
    'Chỉnh sửa toàn bộ ảnh đẹp của lễ cưới',
    'Dựng video hoàn thiện có độ dài từ 5 đến 7 phút',
    'Giao file ảnh chỉnh sửa hoàn thiện qua Google Photo trong vòng 7 ngày sau khi kết thúc lễ',
    'Giao file video hoàn thiện qua Google Drive trong vòng 25 ngày sau khi kết thúc lễ',
    'Studio lưu trữ sản phẩm hoàn thiện 5 tháng',
  ],
}]

export const STUDIO = {
  name: 'MTHANGLEE STUDIO', address: '248 Nguyễn Phước Nguyên, An Khê, Thanh Khê, Đà Nẵng', phone: '0766552110',
  bank: { account: '521106886', holder: 'Lê Minh Thắng', bank: 'VIB' },
}

export interface ContractInput {
  name: string; address: string; phone: string
  pkgId: string; price: number; travel: number; deposit: number
  start: string   // "05:30"
  signed: string  // "2026-06-16", the day the contract is written
}

/** "17000000" → "17.000.000" */
export const money = (n: number) => Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
const DAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy']
const ymd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d } }
const pad = (n: number) => String(n).padStart(2, '0')
/** "2026-06-16" → "Thứ ba, ngày 16 tháng 06 năm 2026" */
export const longDate = (s: string) => { const { y, m, d } = ymd(s); return `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ngày ${pad(d)} tháng ${pad(m)} năm ${y}` }
/** "Trọn gói ngày cưới" → "Trọn Gói Ngày Cưới" (how the package is named in the opening sentence). */
export const titleCase = (s: string) => s.split(' ').map(w => w.charAt(0).toLocaleUpperCase('vi') + w.slice(1)).join(' ')

/** What the form starts with for this couple: the bride signs (switchable), the earliest ekip time is when work starts. */
export function contractDefaults(w: Wedding, today: string): ContractInput {
  const times = [derived(w, 'tCrewGroom'), derived(w, 'tCrewBride'), derived(w, 'tMakeupDone'), derived(w, 'tCrewChurch')].map(t => normClock(t)).filter(Boolean).sort()
  const pkg = PACKAGES[0]
  return {
    name: w.bride || w.groom || '', address: w.addrBride || w.addrGroom || '', phone: w.phoneBride || w.phoneGroom || '',
    pkgId: pkg.id, price: pkg.price, travel: 0, deposit: 2_000_000, start: times[0] || '', signed: today,
  }
}

export interface ContractText {
  dateLine: string; when: string; pkgTitle: string; pkg: Pkg
  rows: [string, string][]; total: string; deposit: string; rest: string; fileName: string
}
export function contractText(w: Wedding, c: ContractInput): ContractText {
  const pkg = PACKAGES.find(p => p.id === c.pkgId) || PACKAGES[0]
  const { y, m, d } = ymd(w.date || c.signed)
  const [hh, mm] = (normClock(c.start) || '').split(':')
  const total = (c.price || 0) + (c.travel || 0)
  const rows: [string, string][] = [[pkg.name, `${money(c.price)} vnđ`]]
  if (c.travel > 0) rows.push(['Phí di chuyển', `${money(c.travel)} vnđ`])
  const slug = (c.name || 'Khach-hang').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return {
    dateLine: longDate(c.signed),
    when: `${hh ? `${hh} giờ ${mm}, ` : ''}ngày ${pad(d)} tháng ${pad(m)} năm ${y}`,
    pkgTitle: titleCase(pkg.name), pkg,
    rows, total: `${money(total)} vnđ`,
    deposit: `${money(c.deposit)} VNĐ`, rest: `${money(Math.max(0, total - (c.deposit || 0)))} VNĐ`,
    fileName: `Hop-dong_${slug}_${pad(d)}-${pad(m)}-${y}.docx`,
  }
}
