import { makeupDoneBy, normClock } from './ceremony'
import type { Wedding } from './types'

/** Key times of the day, earliest first; crew arrivals flagged. Same rules as the client form. */
export function dayMarks(w: Wedding): { t: string; l: string; crew: boolean }[] {
  const t = w.times || {}, dh = w.kind === 'Đính hôn', out: { t: string; l: string; crew: boolean }[] = []
  const add = (v: string, l: string, crew = false) => { if (v) out.push({ t: v, l, crew }) }
  if (w.kind === 'Hôn phối') {
    add(makeupDoneBy(t.tMass, 105), 'Ekip đến nhà thờ', true)
    add(makeupDoneBy(t.tMass, 90), 'Cô dâu & gia đình có mặt')
    add(normClock(t.tMass), 'Thánh lễ')
  } else if (w.kind === 'Tiệc báo hỷ') {
    add(makeupDoneBy(t.tWelcome, 90), 'Ekip có mặt', true)
    add(normClock(t.tWelcome), 'Đón khách')
    add(normClock(t.tParty), 'Đãi tiệc')
  } else {
    add(makeupDoneBy(t.tDepart, dh ? 60 : 90), 'Ekip đến nhà trai', true)
    add(makeupDoneBy(t.tArrive, dh ? 75 : 105), 'Ekip đến nhà gái', true)
    add(makeupDoneBy(t.tArrive, dh ? 60 : 90), 'Xong trang điểm')
    add(normClock(t.tArrive), 'Trình lễ')
    add(normClock(t.tRuoc), 'Rước dâu')
    add(normClock(t.tWelcome), 'Đón khách')
  }
  return out.sort((a, b) => a.t.localeCompare(b.t))
}

