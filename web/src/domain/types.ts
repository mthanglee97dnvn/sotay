export type Role = 'admin' | 'editor' | 'viewer'
export type Kind = 'Cưới' | 'Đính hôn' | 'Tiệc báo hỷ' | 'Hôn phối'
export const KINDS: Kind[] = ['Cưới', 'Đính hôn', 'Tiệc báo hỷ', 'Hôn phối']
export type ChannelKind = 'fanpage' | 'fb' | 'zalo' | 'instagram' | 'other'
export type TimeKey = 'tMakeup' | 'tDepart' | 'tArrive' | 'tRuoc' | 'tWelcome' | 'tParty' | 'tMass'

export interface Product { link: string; history: { link: string; at: number }[]; deliveredAt?: number }

export interface Wedding {
  id: string
  kind: Kind
  date: string // YYYY-MM-DD
  bride: string
  groom: string
  phoneBride: string
  phoneGroom: string
  addrBride: string
  addrGroom: string
  addrRest: string
  /** Hôn phối: church / parish name and address. */
  addrChurch?: string
  times: Partial<Record<TimeKey, string>>
  channel: { kind: ChannelKind; url: string }
  notes: string
  hasVideo: boolean
  consultDone: boolean
  photo: Product
  video: Product
  coupleKey: string
  createdByEmail: string
  updatedAt: number
  /** Set when the profile comes from a Google Calendar booking. */
  source?: { cal: string; eventId: string; bookingId: string; title: string; /** Every event merged into this profile. */ eventIds?: string[] }
  cancelled?: boolean
  calNote?: string
  syncSig?: string
  /** The profile's one client-form link (invite token). */
  formToken?: string
  /** Hidden from Sổ Tay by the owner (calendars untouched); listed under Thêm → Đã ẩn. */
  hidden?: boolean
  hiddenAt?: number
  /** Deleted for good in Sổ Tay: a data-free marker so calendar sync never recreates it. */
  purged?: boolean
  /** Purged markers only: hashes of the booking's phones and names, so the same booking is recognised without keeping the data. */
  purgeKeys?: string[]
  /** Fields the calendar filled; locked in the app and cleared if removed from the calendar. */
  calFields?: string[]
  /** Who edits the photos / cuts the video (a Chấm công person; name copied for non-admins). */
  photoBy?: { id: string; name: string }
  videoBy?: { id: string; name: string }
  /** Cần bàn giao: the final 'Đã giao' once every item is delivered; the couple leaves the list. */
  deliverDone?: number
}

export interface Task {
  id: string
  title: string
  body: string
  due: number | null
  done: boolean
  weddingId: string | null
  assigneeEmail: string | null
  createdByEmail: string
  updatedAt: number
}

export interface Org {
  admin: string
  roles: Record<string, 'editor' | 'viewer'>
  consultLeadDays?: number
  /** Hạn bàn giao settings (days after the ceremony; reminder lead). */
  deliverPhotoDays?: number
  deliverVideoDays?: number
  deliverRemindDays?: number
  /** Set by the mail script on its first deadline check: older deadlines are never reminded. */
  deliverSince?: string
  framevisCalId?: string
  createdAt?: number
}

export type InviteStatus = 'open' | 'submitted' | 'applied'
export interface Invite {
  token: string
  org: string
  weddingId: string
  kind: Kind
  status: InviteStatus
  answers: Record<string, string>
  /** Copy of the profile's client-facing fields, kept fresh by editors; what the form shows. */
  prefill?: Record<string, string>
  /** The prefill the client saw when they last submitted. */
  base?: Record<string, string>
  submittedAt?: unknown
  seen: boolean
  createdByEmail: string
  createdAt?: unknown
  appliedAt?: unknown
  appliedSig?: string
  notifiedSig?: string
}

export interface Unmatched { id: string; name: string; day: string; link: string; video: string; raw?: unknown }

export const coupleName = (w: Pick<Wedding, 'bride' | 'groom'>) =>
  [w.bride, w.groom].map(s => (s || '').trim()).filter(Boolean).join(' & ') || 'Chưa có tên'

/** A freelancer the studio can ask when the ekip is fully booked. */
export type Job = 'chup' | 'quay' | 'ca'
export interface Freelancer { id: string; name: string; fb: string; does: Job; note: string; updatedAt: number }
