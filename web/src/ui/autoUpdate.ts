import { newerBuild } from '../domain/update'
import { openWedding, openTask, openInvites } from './sheets'
import { toast } from './toast'

// Phones keep the old page: on start and each time the app comes back, check for a new version.
// Nothing open: reload at once. A sheet open (maybe unsaved typing): offer it instead.
let last = 0, offered = false
async function check() {
  if (Date.now() - last < 60_000 || offered) return
  last = Date.now()
  const cur = (document.querySelector('script[type="module"][src*="/assets/index-"]') as HTMLScriptElement | null)?.src
  if (!cur) return
  try {
    const html = await (await fetch('/', { cache: 'no-store' })).text()
    if (!newerBuild(html, cur)) return
    if (!openWedding.value && !openTask.value && !openInvites.value) location.reload()
    else { offered = true; toast('Có bản Sổ Tay mới', false, { label: 'Tải lại', run: () => location.reload() }) }
  } catch { /* offline: try next time */ }
}
export function startAutoUpdate() {
  if (import.meta.env.MODE === 'mock') return
  void check()
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check() })
}
