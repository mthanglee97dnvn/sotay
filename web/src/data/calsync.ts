import { signal, effect } from '@preact/signals'
import { doc, collection, writeBatch, getDocs, query, where, serverTimestamp } from 'firebase/firestore'
import { db } from '../db'
import { ORG } from '../firebase'
import { role, orgDoc, myEmail, guardedWrite } from './org'
import { weddings, weddingsFresh } from './weddings'
import { getToken, api, loadGis } from './gcal'
import { planCalendarSync, WINDOW_BACK, WINDOW_AHEAD } from '../domain/calsync-plan'
import type { CalEvt } from '../domain/calparse'
import { todayVN, addDays, vnTime } from '../domain/vn-date'

export const DEFAULT_FRAMEVIS_CAL = '8be6adaa55c616c63c7a632f1689bc68254a176505b575d3178e79a03f69de2c@group.calendar.google.com'
export const calStatus = signal('')
const BASE = 'https://www.googleapis.com/calendar/v3/calendars/'

async function listAll(token: string, cal: string): Promise<CalEvt[]> {
  const out: CalEvt[] = []
  let page = ''
  do {
    const q = new URLSearchParams({
      singleEvents: 'true', maxResults: '2500', showDeleted: 'false',
      // Whole Vietnam days, one day wider than the plan's window, so edge days are never seen as missing.
      timeMin: new Date(vnTime(addDays(todayVN(), -WINDOW_BACK - 1))).toISOString(),
      timeMax: new Date(vnTime(addDays(todayVN(), WINDOW_AHEAD + 1))).toISOString(),
      fields: 'items(id,status,summary,description,start,updated,extendedProperties),nextPageToken',
    })
    if (page) q.set('pageToken', page)
    const r = await api(token, `${BASE}${encodeURIComponent(cal)}/events?${q}`) as { items?: CalEvt[]; nextPageToken?: string }
    out.push(...(r.items || []))
    page = r.nextPageToken || ''
  } while (page)
  return out
}

let busy = false, needTap = false
const hhmm = () => new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })

/** Reads the admin's calendars and updates profiles. Only the admin runs it, after profiles came from the server. */
export async function syncCalendars(interactive = false): Promise<void> {
  if (role.value !== 'admin' || !weddingsFresh.value || busy) return
  let token = ''
  try { token = await getToken(interactive) } catch { /* closed the Google window */ }
  if (!token) { needTap = true; calStatus.value = ''; return }
  busy = true; needTap = false
  calStatus.value = 'Đang đồng bộ lịch…'
  try {
    const o = orgDoc.value
    const fv = (o && o !== 'loading' && o.framevisCalId) || DEFAULT_FRAMEVIS_CAL
    const input: { cal: string; events: CalEvt[] }[] = []
    let fvFailed = false
    for (const cal of [fv, 'primary']) {
      try { input.push({ cal, events: await listAll(token, cal) }) }
      catch (e) {
        if ((e as { auth?: boolean }).auth) throw e
        if (cal === fv) fvFailed = true; else throw e
      }
    }
    const plan = planCalendarSync(input, weddings.value, myEmail())
    const col = collection(db, 'orgs', ORG, 'weddings')
    // Merged data is written first; only then are the duplicate profiles it replaces deleted.
    for (let i = 0; i < plan.writes.length; i += 400) {
      const b = writeBatch(db)
      for (const w of plan.writes.slice(i, i + 400)) b.set(doc(col, w.id), { ...w.patch, serverAt: serverTimestamp() }, { merge: true }) // serverAt: the mail script re-checks changed profiles
      if (!(await guardedWrite(b.commit()))) throw new Error('Chưa lưu được')
    }
    // Client-form links and tasks of a duplicate now point to the profile that replaces it.
    const ids = Object.keys(plan.mergedInto)
    for (let i = 0; i < ids.length; i += 30) for (const q of [
      query(collection(db, 'invites'), where('org', '==', ORG), where('weddingId', 'in', ids.slice(i, i + 30))),
      query(collection(db, 'orgs', ORG, 'tasks'), where('weddingId', 'in', ids.slice(i, i + 30))),
    ]) {
      const s = await getDocs(q)
      if (!s.empty) {
        const b = writeBatch(db)
        s.docs.forEach(d => b.update(d.ref, { weddingId: plan.mergedInto[d.data().weddingId as string] }))
        if (!(await guardedWrite(b.commit()))) throw new Error('Chưa lưu được')
      }
    }
    for (let i = 0; i < plan.deletes.length; i += 400) {
      const b = writeBatch(db)
      for (const id of plan.deletes.slice(i, i + 400)) b.delete(doc(col, id))
      if (!(await guardedWrite(b.commit()))) throw new Error('Chưa lưu được')
    }
    calStatus.value = `Đã đồng bộ lúc ${hhmm()} · ${plan.count} lễ` + (fvFailed ? ' · Không đọc được lịch Framevis' : '')
      + (plan.deletes.length ? ` · Đã gộp ${plan.deletes.length} lễ bị trùng` : '')
      + (plan.guarded.length ? ' · Nhiều lễ không còn trên lịch, chưa đánh dấu huỷ – kiểm tra lại tài khoản Google' : '')
  } catch (e) {
    if ((e as { auth?: boolean }).auth) { needTap = true; calStatus.value = '' }
    else calStatus.value = 'Chưa đồng bộ được lịch, bấm Đồng bộ lại để thử (' + (e as Error).message.slice(0, 80) + ')'
  } finally { busy = false }
}

let started = false
/** Sync on open (once profiles are loaded), every 30 minutes, and on the next tap when Google needs a click. */
export function startCalendarSync() {
  if (started) return
  started = true
  loadGis()
  effect(() => { if (role.value === 'admin' && weddingsFresh.value) syncCalendars() })
  setInterval(() => syncCalendars(), 30 * 60e3)
  // Ask Google again on a tap, at most every 2 minutes (a closed or blocked window must not reopen on every click).
  let lastAsk = 0
  document.addEventListener('click', e => {
    if (!needTap || busy || Date.now() - lastAsk < 120e3) return
    if ((e.target as Element)?.closest?.('[data-calsync]')) return // the button runs its own sync
    lastAsk = Date.now()
    syncCalendars(true)
  }, true)
}
