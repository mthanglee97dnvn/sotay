import { targetBuild, updateAction, chunkAction, signingIn } from '../domain/update'
import { toast } from './toast'

// Phones keep the old page: on start and each time the app comes back, check for a new version.
// Nothing open: reload once. Any sheet open, a field being typed in, or a Google sign-in finishing: offer it instead.
const KEY = 'sotay-reloaded-for', CHUNK = 'sotay-chunk-reload'
const log = (...a: unknown[]) => console.info('[Sổ Tay cập nhật]', ...a)
const ss = {
  get: (k: string) => { try { return sessionStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string) => { try { sessionStorage.setItem(k, v) } catch { /* private mode: we will only offer next time */ } },
  keys: () => { try { return Object.keys(sessionStorage) } catch { return [] } },
}
const busy = () => !!document.querySelector('section.sheet, [role=dialog]')
  || !!(document.activeElement as HTMLElement | null)?.matches?.('input, textarea, select')
  || signingIn(ss.keys())
const offer = () => toast('Có bản Sổ Tay mới', false, { label: 'Tải lại', run: () => location.reload() })
let last = 0
async function check() {
  // Throttled, never switched off: an offer the user missed (the toast lasts 5 s) comes back next time.
  if (Date.now() - last < 60_000) return
  last = Date.now()
  const cur = (document.querySelector('script[type="module"][src*="/assets/index-"]') as HTMLScriptElement | null)?.src
  if (!cur) return
  try {
    const res = await fetch('/', { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
    const target = targetBuild(await res.text(), cur)
    const act = updateAction(target, busy(), ss.get(KEY))
    if (act !== 'none') log(act, target)
    if (act === 'reload') { ss.set(KEY, target); location.reload() }
    else if (act === 'offer') offer()
  } catch (e) { log('không kiểm được bản mới', e) /* offline or slow: try next time */ }
}
export function startAutoUpdate() {
  if (import.meta.env.MODE === 'mock') return
  void check()
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check() })
  // A part of the app (a sheet, a tab) could not load: its file was replaced by a newer version.
  window.addEventListener('vite:preloadError', e => {
    const act = chunkAction(busy(), !!ss.get(CHUNK))
    log('tải phần app lỗi →', act, (e as Event & { payload?: unknown }).payload)
    if (act === 'reload') { e.preventDefault(); ss.set(CHUNK, '1'); location.reload() }
    else if (act === 'offer') offer()
  })
}
