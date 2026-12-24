import { signal, effect } from '@preact/signals'
import { collection, doc, onSnapshot, setDoc, deleteDoc } from 'firebase/firestore'
import { db } from '../db'
import { ORG } from '../firebase'
import { guardedWrite, role } from './org'
import { SEED_ITEMS, entryOfWedding, pickItem, type PayConfig, type PayEntry, type PayItem, type PayPerson } from '../domain/payroll'
import { coupleName, type Wedding } from '../domain/types'

/** Chấm công data; listened to only for the admin (rules refuse everyone else). */
export const payEntries = signal<PayEntry[]>([])
export const payConfig = signal<PayConfig>({ people: [], items: [] })
export const payReady = signal(false)
const col = () => collection(db, 'orgs', ORG, 'payroll')
const cfgDoc = () => doc(db, 'orgs', ORG, 'payrollConfig', 'main')

let unsubs: (() => void)[] = []
effect(() => {
  const admin = role.value === 'admin'
  unsubs.forEach(u => u()); unsubs = []
  if (!admin) { payEntries.value = []; payConfig.value = { people: [], items: [] }; payReady.value = false; return }
  unsubs.push(onSnapshot(col(), s => { payEntries.value = s.docs.map(d => ({ ...(d.data() as Omit<PayEntry, 'id'>), id: d.id })) }))
  unsubs.push(onSnapshot(cfgDoc(), s => {
    // First time ever (doc missing on the server): start with the owner's editing price list.
    if (!s.exists() && !s.metadata.fromCache) { void savePayConfig({ people: [], items: SEED_ITEMS }); return }
    const d = s.data() as Partial<PayConfig> | undefined
    payConfig.value = { people: d?.people ?? [], items: d?.items ?? [], paid: d?.paid ?? {}, report: d?.report ?? {} }
    payReady.value = true
  }))
})

export function savePayEntry(e: Omit<PayEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: number }): string {
  const id = e.id || doc(col()).id
  const { id: _omit, ...data } = e
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined && v !== ''))
  guardedWrite(setDoc(doc(col(), id), { ...clean, createdAt: e.createdAt ?? Date.now(), updatedAt: Date.now() }))
  return id
}
export const deletePayEntry = (id: string) => guardedWrite(deleteDoc(doc(col(), id)))
export const savePayConfig = (cfg: PayConfig) => guardedWrite(setDoc(cfgDoc(), cfg))
/** Replace one field only (people, items, paid or report), so a stale copy of the others can never overwrite them.
 *  mergeFields replaces the field whole: a plain merge would never drop a key from the nested `paid` map. */
export const savePayList = <K extends keyof PayConfig>(k: K, v: PayConfig[K]) => guardedWrite(setDoc(cfgDoc(), { [k]: v }, { mergeFields: [k] }))

/** Bàn giao → Chấm công: choosing a photo editor logs the set for them, counted in the month of the wedding.
 *  Another editor moves it (a new entry, so the new editor gets the chấm công mail); "Chưa chia" removes it.
 *  An entry already logged by hand for this couple is reused, never doubled. */
export function syncPhotoEntry(w: Wedding, person: PayPerson | null, item?: PayItem) {
  if (!payReady.value) return
  const cur = entryOfWedding(payEntries.value, w.id)
  if (!person) { if (cur) deletePayEntry(cur.id); return }
  if (cur && cur.personId === person.id && !item) return
  const it = item ? { name: item.name, price: item.price } : cur ? { name: cur.item, price: cur.price } : pickItem(w, payConfig.value.items)
  if (!it) return
  const base = { date: w.date, personId: person.id, person: person.name, item: it.name, price: it.price, weddingId: w.id, weddingName: coupleName(w), note: cur?.note }
  if (cur && cur.personId === person.id) { savePayEntry({ ...base, id: cur.id, createdAt: cur.createdAt }); return }
  if (cur) deletePayEntry(cur.id)
  savePayEntry(base)
}
