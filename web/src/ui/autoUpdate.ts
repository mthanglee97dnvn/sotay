import { targetBuild, updateAction } from '../domain/update'
import { toast } from './toast'

// Phones keep the old page: on start and each time the app comes back, check for a new version.
// Nothing open: reload once. Any sheet open or a field being typed in: offer it instead, never lose typing.
const KEY = 'sotay-reloaded-for'
let last = 0
const busy = () => !!document.querySelector('section.sheet, [role=dialog]') || !!(document.activeElement as HTMLElement | null)?.matches?.('input, textarea, select')
const tried = () => { try { return sessionStorage.getItem(KEY) } catch { return null } }
async function check() {
  // Throttled, never switched off: an offer the user missed (the toast lasts 5 s) comes back next time.
  if (Date.now() - last < 60_000) return
  last = Date.now()
  const cur = (document.querySelector('script[type="module"][src*="/assets/index-"]') as HTMLScriptElement | null)?.src
  if (!cur) return
  try {
    const target = targetBuild(await (await fetch('/', { cache: 'no-store' })).text(), cur)
    const act = updateAction(target, busy(), tried())
    if (act === 'reload') { try { sessionStorage.setItem(KEY, target) } catch { /* private mode: offer next time */ } location.reload() }
    else if (act === 'offer') { toast('Có bản Sổ Tay mới', false, { label: 'Tải lại', run: () => location.reload() }) }
  } catch { /* offline: try next time */ }
}
export function startAutoUpdate() {
  if (import.meta.env.MODE === 'mock') return
  void check()
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check() })
}
