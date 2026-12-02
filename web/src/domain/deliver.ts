// Hạn bàn giao: when photos and video are due after a ceremony, and the reminder mail and calendar text.
// Pure: used by the app and bundled into the Apps Script.
import { addDays, daysUntil, dateLong, dmy, vnTime } from './vn-date'
import { coupleName, type Org, type Wedding } from './types'

export type DKind = 'photo' | 'video'
export interface DeliverCfg { photoDays: number; videoDays: number; remindDays: number; since?: string }
export interface Deadline { kind: DKind; due: string; left: number; delivered?: number }

const APP = 'https://sotay.mthangleestudio.com/'
const clamp = (n: number | undefined, d: number) => Math.max(1, Math.min(90, Math.round(typeof n === "number" && isFinite(n) ? n : d)))

/** Contract defaults: photos 10 days after the ceremony, video 25 (the later end of 20–25), remind 2 days before. */
export const deliverCfg = (o: Partial<Org> = {}): DeliverCfg => ({
  // Google Calendar refuses a reminder further than 4 weeks ahead.
  photoDays: clamp(o.deliverPhotoDays, 10), videoDays: clamp(o.deliverVideoDays, 25), remindDays: Math.min(28, clamp(o.deliverRemindDays, 2)), since: o.deliverSince,
})

const dayGap = (from: string, to: string) => daysUntil(to, new Date(vnTime(from, '12:00')))

export function deadlines(w: Wedding, cfg: DeliverCfg, today: string): Deadline[] {
  if (!w.date) return []
  const one = (kind: DKind, days: number): Deadline => {
    const due = addDays(w.date, days), at = w[kind]?.deliveredAt
    return { kind, due, left: dayGap(today, due), ...(at ? { delivered: at } : {}) }
  }
  return w.hasVideo ? [one('photo', cfg.photoDays), one('video', cfg.videoDays)] : [one('photo', cfg.photoDays)]
}

/** A set more than this many days late is dropped from reminders, the calendar and the list (forgotten to mark, or delivered long ago). */
export const LATE_MAX = 30
/** Whether a deadline is still followed: not delivered, from the start day on, at most LATE_MAX days late. */
export const tracked = (d: Pick<Deadline, 'due' | 'delivered'>, today: string, since: string | undefined) =>
  !!since && !d.delivered && d.due >= since && d.due >= addDays(today, -LATE_MAX)

export function reminderFor(due: string, today: string, remindDays: number): 'before' | 'today' | 'late' | null {
  const left = dayGap(today, due)
  return left === remindDays ? 'before' : left === 0 ? 'today' : left < 0 ? 'late' : null
}

const p2 = (n: number) => String(n).padStart(2, '0')
export const leftText = (d: Pick<Deadline, 'left' | 'delivered'>) => {
  if (d.delivered) { const t = new Date(d.delivered); return `Đã giao ${p2(t.getDate())}/${p2(t.getMonth() + 1)}` }
  return d.left > 0 ? `còn ${d.left} ngày` : d.left === 0 ? 'hạn hôm nay' : `trễ ${-d.left} ngày`
}

const what = (k: DKind) => k === 'photo' ? 'ảnh' : 'video'
export const whoLabel = (k: DKind) => k === 'photo' ? 'Người chỉnh ảnh' : 'Người dựng video'

/** Internal reminder to the owner and the assigned editor. */
/** `greet`: whom the mail greets; '' when the assignee doesn't receive it (then it greets the owner). */
export function deliverMail(w: Wedding, kind: DKind, due: string, today: string, assignee?: string, greet = assignee): { subject: string; body: string } {
  const name = coupleName(w), left = dayGap(today, due), k = what(kind)
  const subject = left > 0 ? `Còn ${left} ngày giao ${k} – ${name} (hạn ${due.slice(8, 10)}/${due.slice(5, 7)})`
    : left === 0 ? `Hôm nay hạn giao ${k} – ${name}` : `Trễ ${-left} ngày giao ${k} – ${name}`
  const lead = left > 0 ? `Còn ${left} ngày tới hạn giao ${k} cho ${name}.` : left === 0 ? `Hôm nay là hạn giao ${k} cho ${name}.` : `Đã trễ ${-left} ngày so với hạn giao ${k} cho ${name}.`
  return {
    subject,
    body: [`Chào ${greet || 'anh'},`, '', lead, `- Lễ: ${w.kind}, ${dateLong(w.date)}`, `- Hạn giao ${k}: ${dateLong(due)}`, `- ${whoLabel(kind)}: ${assignee || 'chưa chia'}`, '',
      'Giao xong nhớ báo để MThanglee Studio đánh dấu "Đã giao" trên Sổ Tay nhé.', `Mở Sổ Tay: ${APP}`, '', 'MThanglee Studio'].join('\n'),
  }
}

export const deliverEvent = (w: Wedding, kind: DKind, due: string) => ({
  title: `Hạn giao ${what(kind)} – ${coupleName(w)}`, description: `Lễ ${w.kind} ${dmy(w.date)} · Mở Sổ Tay: ${APP}`, date: due,
})

/** The Cần bàn giao list has one entry per couple: shown while any item is followed, or once every item is
 *  delivered until the final "Đã giao" confirmation (`deliverDone`). `urgent` = days left on the most pressing open item. */
export function coupleDeliver(w: Wedding, cfg: DeliverCfg, today: string) {
  const items = w.date && w.date <= today && !w.cancelled ? deadlines(w, cfg, today) : []
  const open = items.filter(d => !d.delivered)
  const allDone = items.length > 0 && open.length === 0
  const inList = !w.deliverDone && !!cfg.since && (open.some(d => tracked(d, today, cfg.since)) || (allDone && items.some(d => d.due >= cfg.since!)))
  const urgent = open.length ? Math.min(...open.map(d => d.left)) : null
  return { items, allDone, inList, urgent }
}

const job = (k: DKind) => k === 'photo' ? 'chỉnh ảnh' : 'dựng video'
const dm2 = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
/** One mail telling an editor which sets were just given to them. */
export function assignMail(name: string, items: { w: Wedding; kind: DKind; due: string }[], today: string, remindDays: number): { subject: string; body: string } {
  const one = items.length === 1 ? items[0] : null
  return {
    subject: one ? `Giao việc: ${job(one.kind)} – ${coupleName(one.w)} (hạn ${dm2(one.due)})` : `MThanglee Studio giao việc: ${items.length} bộ cần giao`,
    body: [`Chào ${name},`, '', 'MThanglee Studio vừa giao cho bạn:',
      ...items.map(x => { const j = job(x.kind); return `- ${j[0].toUpperCase() + j.slice(1)} – ${coupleName(x.w)} (${x.w.kind} ${dmy(x.w.date)}): hạn ${dm2(x.due)}, ${leftText({ left: dayGap(today, x.due) })}` }),
      '', `Sổ Tay sẽ gửi mail nhắc bạn trước hạn ${remindDays} ngày, đúng ngày hạn và mỗi sáng nếu trễ.`, `Mở Sổ Tay: ${APP}`, '', 'MThanglee Studio'].join('\n'),
  }
}
