/** Chấm công: editors' sets logged against the editing price list, totalled per person per month (admin only). */

export interface PayEntry {
  id: string
  date: string // YYYY-MM-DD
  personId: string
  /** Name when logged; shown only if the person is no longer in the list. */
  person: string
  item: string
  /** Price when logged, so later price changes leave past months alone. */
  price: number
  weddingId?: string
  weddingName?: string
  note?: string
  createdAt: number
  updatedAt: number
}
export interface PayPerson { id: string; name: string; email?: string; hidden?: boolean }
export interface PayItem { id: string; name: string; price: number; hidden?: boolean }
/** paid[month][personId] = when the owner marked that month paid for that person;
 *  report[month][personId] = when the owner last asked to mail that person the month's statement. */
export interface PayConfig { people: PayPerson[]; items: PayItem[]; paid?: Record<string, Record<string, number>>; report?: Record<string, Record<string, number>> }

export const SEED_ITEMS: PayItem[] = ([
  ['Chỉnh sửa ảnh đính hôn phóng sự – 2 máy', 400000],
  ['Chỉnh sửa ảnh đính hôn truyền thống', 250000],
  ['Chỉnh sửa ảnh cưới phóng sự cơ bản – 2 máy', 600000],
  ['Chỉnh sửa ảnh cưới phóng sự cơ bản – 3 máy', 800000],
  ['Chỉnh sửa ảnh tiệc báo hỷ phóng sự', 400000],
  ['Chỉnh sửa ảnh tiệc báo hỷ truyền thống', 250000],
  ['Chỉnh sửa ảnh hôn phối phóng sự', 400000],
  ['Chỉnh sửa ảnh outdoor cơ bản – 2 máy', 600000],
  ['Chỉnh sửa ảnh outdoor cơ bản – 3 máy', 900000],
] as const).map(([name, price], i) => ({ id: `i${i + 1}`, name, price }))

export const money = (n: number) => `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`

/** "600.000", "600000", "600k", "1,2tr" → number of đồng; null if it isn't a sum. */
export function parseMoney(s: string): number | null {
  const t = s.trim().toLowerCase().replace(/\s+/g, '').replace(/đ$/, '')
  const tr = t.match(/^(\d+)(?:tr|triệu)(\d{1,3})$/) // "1tr2" = 1,2 triệu, "1tr25" = 1,25 triệu
  if (tr) return Math.round(parseFloat(`${tr[1]}.${tr[2]}`) * 1000000)
  const m = t.match(/^(\d+(?:[.,]\d+)?)(k|tr|triệu)$/)
  if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * (m[2] === 'k' ? 1000 : 1000000))
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) return +t.replace(/[.,]/g, '')
  return /^\d+$/.test(t) ? +t : null
}

export const monthOf = (date: string) => date.slice(0, 7)
export function shiftMonth(m: string, d: number): string {
  const [y, mo] = m.split('-').map(Number), n = y * 12 + (mo - 1) + d
  return `${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}`
}
const ddmm = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`

export interface PayRow { personId: string; name: string; count: number; total: number; entries: PayEntry[] }

/** One row per person for the month, highest total first; names come from the current list (renames apply). */
export function monthTotals(entries: PayEntry[], month: string, cfg: PayConfig): PayRow[] {
  const rows = new Map<string, PayRow>()
  for (const x of entries) {
    if (monthOf(x.date) !== month) continue
    const r = rows.get(x.personId) ?? { personId: x.personId, name: cfg.people.find(p => p.id === x.personId)?.name || x.person, count: 0, total: 0, entries: [] }
    r.count++; r.total += x.price; r.entries.push(x); rows.set(x.personId, r)
  }
  for (const r of rows.values()) r.entries.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
  return [...rows.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'vi'))
}

/** Plain text to send the editor for checking before payday. */
export function statement(row: PayRow, month: string): string {
  const [y, m] = month.split('-')
  return [`CHẤM CÔNG THÁNG ${m}/${y} – ${row.name}`,
    ...row.entries.map(x => `- ${ddmm(x.date)} ${x.item}${x.weddingName ? ` (${x.weddingName})` : ''}: ${money(x.price)}`),
    `Tổng: ${row.count} bộ – ${money(row.total)}`].join('\n')
}

/** Whether the month was marked paid for this person, and how many sets were logged after that. */
export function paidState(row: PayRow, month: string, cfg: PayConfig): { paid: false } | { paid: true; at: number; after: number } {
  const at = cfg.paid?.[month]?.[row.personId]
  return at ? { paid: true, at, after: row.entries.filter(x => x.createdAt > at).length } : { paid: false }
}

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())

const MAIL_END = 'MThanglee Studio'
const lineOf = (x: PayEntry) => `- ${ddmm(x.date)} ${x.item}${x.weddingName ? ` (${x.weddingName})` : ''}: ${money(x.price)}`
const monthLabel = (month: string) => { const [y, m] = month.split('-'); return `${m}/${y}` }

/** Mail to the editor when a set is logged for them (row = their month so far, including this set). */
export function entryMail(x: PayEntry, row: PayRow): { subject: string; body: string } {
  return {
    subject: `Chấm công ${ddmm(x.date)}: ${x.item} – ${money(x.price)}`,
    body: [`Chào ${row.name},`, '', 'MThanglee Studio vừa ghi công cho bạn:', lineOf(x), '',
      `Tháng ${monthLabel(monthOf(x.date))} tới giờ: ${row.count} bộ – ${money(row.total)}.`, 'Có gì chưa đúng bạn trả lời mail này cho MThanglee Studio nhé.', '', MAIL_END].join('\n'),
  }
}

/** Mail to the editor when the owner marks their month paid. */
export function paidMail(row: PayRow, month: string): { subject: string; body: string } {
  return {
    subject: `Đã thanh toán công tháng ${monthLabel(month)} – ${money(row.total)}`,
    body: [`Chào ${row.name},`, '', `MThanglee Studio đã thanh toán công tháng ${monthLabel(month)} cho bạn: ${row.count} bộ – ${money(row.total)}.`, '',
      'Chi tiết:', ...row.entries.map(lineOf), '', 'Cảm ơn bạn nhiều!', MAIL_END].join('\n'),
  }
}

const dayMonth = (t: number) => { const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` }

/** Mail with the month's statement, sent when the owner presses "Gửi báo cáo". */
export function reportMail(row: PayRow, month: string, cfg: PayConfig): { subject: string; body: string } {
  const ps = paidState(row, month, cfg)
  const status = !ps.paid ? 'chưa thanh toán' : `đã thanh toán ${dayMonth(ps.at)}${ps.after ? `, ${ps.after} bộ ghi sau chưa thanh toán` : ''}`
  return {
    subject: `Báo cáo công tháng ${monthLabel(month)} – ${money(row.total)}`,
    body: [`Chào ${row.name},`, '', `MThanglee Studio gửi bạn bảng công tháng ${monthLabel(month)}: ${row.count} bộ – ${money(row.total)} (${status}).`, '',
      'Chi tiết:', ...row.entries.map(lineOf), '', 'Có gì chưa đúng bạn trả lời mail này cho MThanglee Studio nhé.', '', MAIL_END].join('\n'),
  }
}

// ── Chấm công tự động từ thẻ Bàn giao ──
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
const KIND_WORD: Record<string, string> = { 'Đính hôn': 'dinh hon', 'Cưới': 'cuoi', 'Tiệc báo hỷ': 'tiec bao hy', 'Hôn phối': 'hon phoi' }

/** Best price item for a couple's photo set: by ceremony kind, then phóng sự / truyền thống and camera count
 *  read from the calendar title ("Phóng sự cưới - … (3 Chụp)"); 2 cameras and phóng sự when the title says nothing. */
export function pickItem(w: { kind: string; source?: { title?: string } }, items: PayItem[]): PayItem | undefined {
  const word = KIND_WORD[w.kind]
  if (!word) return undefined
  const title = plain(w.source?.title || '')
  const style = title.includes('truyen thong') ? 'truyen thong' : 'phong su'
  const cams = /([23])\s*(may|chup)/.exec(title)?.[1] || '2'
  const pool = items.filter(i => !i.hidden && plain(i.name).includes(word))
  const score = (i: PayItem) => { const n = plain(i.name); return (n.includes(style) ? 2 : 0) + (n.includes(`${cams} may`) ? 1 : 0) }
  return pool.reduce<PayItem | undefined>((best, i) => !best || score(i) > score(best) ? i : best, undefined)
}

/** The chấm công entry tied to a couple's photo set (one set, one editor). */
export const entryOfWedding = (entries: PayEntry[], weddingId: string) => entries.find(x => x.weddingId === weddingId)
