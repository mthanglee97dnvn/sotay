import { contractText, type ContractInput, type ContractText } from './contract'
import type { Wedding } from './types'

/** What the client signs: copied once when the link is sent, never recomputed. */
export interface Frozen { c: ContractInput; t: ContractText; wedding: { bride: string; groom: string; date: string } }
export type ContractStatus = 'sent' | 'signed' | 'void'
export interface ContractDoc {
  org: string; weddingId: string; frozen: Frozen; hash: string; studioSig: string
  status: ContractStatus; sentAt: unknown
  clientName?: string; clientSig?: string; signedAt?: unknown; ua?: string
}

export const freeze = (w: Wedding, c: ContractInput): Frozen =>
  ({ c: { ...c }, t: contractText(w, c), wedding: { bride: w.bride || '', groom: w.groom || '', date: w.date || '' } })

const sorted = (v: unknown): unknown => Array.isArray(v) ? v.map(sorted)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted((v as Record<string, unknown>)[k])])) : v

/** SHA-256 of the frozen contract, so both copies can be matched to what was sent. */
export async function contractHash(f: Frozen): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(sorted(f))))
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('')
}

export const contractCode = (token: string) => { const s = token.slice(0, 8).toUpperCase(); return `${s.slice(0, 4)}-${s.slice(4)}` }
export const signUrl = (token: string) => `https://sotay.mthangleestudio.com/hop-dong.html#${token}`
export const signMessage = (url: string) =>
  `Chào bạn! Mình gửi hai bạn hợp đồng chụp ảnh, bạn đọc kỹ rồi ký giúp mình ngay trên điện thoại nhé 🥰\n${url}`
export const nameOk = (s: string) => s.trim().split(/\s+/).filter(Boolean).length >= 2
