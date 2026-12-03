// Màn chào (#splash in index.html): stays until its animation has played and the app has something to show
// (the weddings loaded, or the sign-in screen), never longer than 5 s; a tap lifts it at once. It only exists on a cold
// start: switching back to the app from another one does not reload the page.
import { effect } from '@preact/signals'
import { weddingsReady } from '../data/weddings'
import { me } from '../data/org'

const PLAYS = 3200, MAX = 5000
export function runSplash() {
  const el = document.getElementById('splash')
  if (!el) return
  // Tests on the mock build skip it (localStorage 'sotay2-splash' = '1' shows it there, for demos).
  const demo = (() => { try { return localStorage.getItem('sotay2-splash') === '1' } catch { return false } })()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || (import.meta.env.MODE === 'mock' && !demo)) return el.remove()
  const t0 = performance.now()
  let gone = false
  const go = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => el.remove(), 550) }
  el.addEventListener('pointerdown', go)
  setTimeout(go, MAX)
  const stop = effect(() => {
    if (!weddingsReady.value && me.value !== null) return
    setTimeout(go, Math.max(0, PLAYS - (performance.now() - t0)))
    queueMicrotask(() => stop())
  })
}
