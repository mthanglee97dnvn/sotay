// One stroked icon set (24px grid, 1.8 stroke) so every symbol reads the same.
const P = (d: string) => (p: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={p.size || 24} height={p.size || 24} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength={1} d={d} /></svg>
)
export const ICalendar = P('M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z')
export const ICheck = P('M9 11l3 3 8-8M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h11')
export const IMore = P('M5 12h.01M12 12h.01M19 12h.01')
export const IPlus = P('M12 5v14M5 12h14')
export const IClose = P('M6 6l12 12M18 6L6 18')
export const IBack = P('M15 5l-7 7 7 7')
export const ICopy = P('M9 9h10v10H9zM5 15V5h10')
export const IChat = P('M4 5h16v11H8l-4 4V5Z')
export const IInbox = P('M4 13l2-8h12l2 8M4 13v6h16v-6M4 13h5l1 2h4l1-2h5')
export const ISearch = P('M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4')
export const ITrash = P('M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3')
export const IArrow = P('M5 12h14M13 6l6 6-6 6')
export const IRefresh = P('M20 11a8 8 0 0 0-14.6-4.5M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5M20 20v-4h-4')
export const IUsers = P('M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.2a3.5 3.5 0 0 1 0 6.6')
export const ISun = P('M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4')
export const IWallet = P('M3 7.5A2.5 2.5 0 0 1 5.5 5H18v3M3 7.5V18a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3M3 7.5A2.5 2.5 0 0 0 5.5 10H20a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3.5a2 2 0 0 1 0-4H20')
export const ITag = P('M3 12V4h8l10 10-8 8L3 12ZM7.5 7.5h.01')
export const IMoon = P('M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z')
export const IPin = P('M12 21s-6-5.7-6-11a6 6 0 1 1 12 0c0 5.3-6 11-6 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z')
/** Trash with a separate lid, so the lid can pop open when a row is about to be removed. */
export const ITrashLid = (p: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={p.size || 24} height={p.size || 24} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M10 11v6M14 11v6M6 7l1 13h10l1-13" /><path class="lid" d="M4 7h16M9 7V4h6v3" />
  </svg>
)

