import { collection, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'
import { db } from '../db'
import { ORG } from '../firebase'
import { newToken } from '../domain/invite'
import { contractHash, freeze, signUrl, type ContractDoc } from '../domain/contractSign'
import type { ContractInput } from '../domain/contract'
import type { Wedding } from '../domain/types'

export type ContractRow = ContractDoc & { token: string }
const col = () => collection(db, 'contracts')
const ofWedding = (id: string) => query(col(), where('org', '==', ORG), where('weddingId', '==', id))
const ms = (v: unknown) => typeof v === 'number' ? v : (v as { toMillis?: () => number } | null)?.toMillis?.() ?? Date.now()

/** Freezes the contract, replaces any unsigned earlier link for this couple, returns the new link. */
export async function sendContract(w: Wedding, c: ContractInput, studioSig: string): Promise<{ token: string; url: string }> {
  const old = await getDocs(ofWedding(w.id))
  await Promise.all(old.docs.filter(d => d.data().status === 'sent').map(d => updateDoc(d.ref, { status: 'void' })))
  const frozen = freeze(w, c)
  const token = newToken()
  const d: ContractDoc = { org: ORG, weddingId: w.id, frozen, hash: await contractHash(frozen), studioSig, status: 'sent', sentAt: serverTimestamp() }
  await setDoc(doc(db, 'contracts', token), d)
  return { token, url: signUrl(token) }
}

/** The newest contract of this couple that is not replaced (signed beats sent). */
export function latestContract(weddingId: string, cb: (d: ContractRow | null) => void): () => void {
  return onSnapshot(ofWedding(weddingId), s => {
    const rows = s.docs.map(d => ({ ...(d.data() as ContractDoc), token: d.id })).filter(r => r.status !== 'void')
    rows.sort((a, b) => ms(b.sentAt) - ms(a.sentAt))
    cb(rows[0] || null)
  }, () => cb(null))
}

const sigRef = () => doc(db, 'orgs', ORG, 'settings', 'sign')
export const loadStudioSig = async () => ((await getDoc(sigRef())).data()?.png as string | undefined) || null
export const saveStudioSig = (png: string) => setDoc(sigRef(), { png })
