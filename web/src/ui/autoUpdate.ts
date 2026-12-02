import { targetBuild, updateAction, signingIn, hasDraft } from '../domain/update'
import { toast } from './toast'

// Phones keep the old page: on start, each time the app comes back, and when a part of the app fails to load,
// check for a new version. Every automatic reload goes through one gate: a newer build is confirmed, nothing is
// being edited or signed in, and the "tried this build" marker was saved (so a stale cache can never loop).
const KEY = 'sotay-reloaded-for'
const log = (...a: unknown[]) => console.info('[Sổ Tay cập nhật]', ...a)
const ss = {
  get: (k: string) => { try { return sessionStorage.getItem(k) } catch { return null } },
  /** True only when the value really stuck: without it a reload could repeat forever. */
  set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); return sessionStorage.getItem(k) === v } catch { return false } },
  keys: () => { try { return Object.keys(sessionStorage) } catch { return [] } },
}
const busy = () => !!document.querySelector('section.sheet, [role=dialog]')
  || !!(document.activeElement as HTMLElement | null)?.matches?.('input, textarea, select')
  || hasDraft([...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].map(e => ({ type: e.tagName === 'TEXTAREA' ? 'textarea' : e.type, value: e.value })))
  || signingIn(ss.keys())
const reloadNow = () => {
  if (busy() && !confirm('Tải lại để dùng bản mới? Phần đang nhập chưa lưu sẽ mất.')) return
  location.reload()
}
const offer = () => toast('Có bản Sổ Tay mới', false, { label: 'Tải lại', run: reloadNow })
const timeout = (ms: number) => {
  if ('timeout' in AbortSignal) return AbortSignal.timeout(ms)
  const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal  // iOS < 16
}
let last = 0
async function check(why: string, force = false) {
  // Throttled, never switched off: an offer the user missed (the toast lasts 5 s) comes back next time.
  if (!force && Date.now() - last < 60_000) return
  const cur = (document.querySelector('script[type="module"][src*="/assets/index-"]') as HTMLScriptElement | null)?.src
  if (!cur) return
  try {
    const res = await fetch('/', { cache: 'no-store', signal: timeout(10_000) })
    const target = targetBuild(await res.text(), cur)
    last = Date.now()  // only a check that reached the server counts; a phone just waking up retries next time
    const act = updateAction(target, busy(), ss.get(KEY))
    if (act !== 'none') log(why, act, target)
    if (act === 'reload' && ss.set(KEY, target)) location.reload()
    else if (act !== 'none') offer()
  } catch (e) { log(why, 'không kiểm được bản mới', e) /* offline or slow: try next time */ }
}
export function startAutoUpdate() {
  if (import.meta.env.MODE === 'mock') return
  void check('mở app')
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check('quay lại app') })
  window.addEventListener('pageshow', e => { if (e.persisted) void check('quay lại app') })
  // A part of the app failed to load: a new version replaced its file, or the network dropped.
  // Reload only if a newer build is confirmed; a weak signal alone must not turn the app into an offline error page.
  window.addEventListener('vite:preloadError', () => { if (navigator.onLine) void check('phần app tải lỗi', true) })
}
