// "Mở rộng tại chỗ": what you tap grows into what it opens (View Transitions). Browsers without the API,
// or phones set to reduce motion, get the plain update: nothing breaks, nothing waits.
import { useEffect, useState } from 'preact/hooks'
import { run, digits, type VTDoc } from './motion-core'

const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return true } }
// Row ⇄ sheet morphs animate the size of a snapshot, which a phone handles easily but a big screen repaints every frame
// (measured stutter on a 1000 px wide window). There the sheet just pops in with transform/opacity (styles.css).
const small = () => { try { return matchMedia('(max-width: 799px)').matches } catch { return false } }
const doc = document as unknown as VTDoc
const name = (el: Element | null | undefined, n: string) => { if (el) (el as HTMLElement).style.viewTransitionName = n }
const sheet = () => document.querySelector('section.sheet')
// The sheet and scrim have their own entrance animation; once the morph has brought them in, switch it off for good on
// these elements (toggling a class back would restart it and the sheet would jump at the end).
const settled = () => document.querySelectorAll<HTMLElement>('section.sheet, .scrim').forEach(e => (e.style.animation = 'none'))
const scrim = () => document.querySelector('.scrim')
const mark = (on: boolean) => document.documentElement.classList.toggle('morphing', on)
const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight }

/** A whole view changes (filter, back): old list fades, new one rises. */
export const swap = (update: () => void) => void run(doc, reduce(), update, { before: () => mark(true), done: () => mark(false) })

/** A row (or card) grows into the profile sheet. */
export function morphOpen(from: Element | null, update: () => void) {
  void run(doc, reduce() || !small(), update, {
    before: () => { mark(true); name(from, 'hero') },
    enter: () => name(from, ''),
    after: () => { settled(); name(sheet(), 'hero'); name(scrim(), 'scrim') },
    done: () => { name(sheet(), ''); name(scrim(), ''); mark(false) },
  })
}
/** The profile sheet shrinks back into its row, when that row is on screen. */
export function morphClose(id: string | undefined, update: () => void) {
  if (!small()) return swap(update)  // big screen: a plain cross-fade (composited), no size morph
  let to: Element | null = null
  void run(doc, reduce(), update, {
    before: () => { mark(true); name(sheet(), 'hero'); name(scrim(), 'scrim') },
    enter: () => { name(sheet(), ''); name(scrim(), '') },
    after: () => { to = id ? document.querySelector(`[data-morph="${CSS.escape(id)}"]`) : null; if (to && visible(to)) name(to, 'hero'); else to = null },
    done: () => { name(to, ''); mark(false) },
  })
}
/** A row leaves its list (delivered, consulted): it slides away, the rows below glide up. */
export function removeRow(btn: Element, commit: () => void) {
  // Name every row on the page so rows in the groups below glide up too, not only in this list.
  const scope = btn.closest('main'), row = btn.closest('.wrows > *')
  const named = () => (scope ? [...scope.querySelectorAll('.wrows > *')] : [])
  void run(doc, reduce() || !scope, commit, {
    before: () => { mark(true); named().forEach((c, i) => name(c, c === row ? 'gone' : 'r' + i)) },
    done: () => { named().forEach(c => name(c, '')); mark(false) },
  })
}

/** The big numbers roll digit by digit, like an odometer: from 0 when the app opens, then on every change. */
let opened = false
export function Roll({ n }: { n: number }) {
  const still = reduce()
  const [shown, setShown] = useState(still || opened ? n : 0)
  useEffect(() => {
    if (still) return setShown(n)
    const t = setTimeout(() => { opened = true; setShown(n) }, opened ? 0 : 250)
    return () => clearTimeout(t)
  }, [n])
  const ds = digits(n), cur = String(shown).padStart(ds.length, '0').slice(-ds.length).split('').map(Number)
  // The real number is text (copy, search, screen readers); the rolling digits are drawn by CSS only.
  return <span class="odo"><span class="sr-only">{n}</span>{ds.map((_, i) =>
    <span class="odo-col" aria-hidden="true" style={{ transform: `translateY(${-cur[i]}em)`, transitionDelay: `${i * 80}ms` }} />)}</span>
}

// ---- Buttons: icons act out what they do ----
/** After a copy: the copy icon draws itself into a tick for a moment, then turns back. */
export function copied(btn: Element | null) {
  const path = btn?.querySelector('svg path') as SVGPathElement | null
  if (!path) return
  const d = path.getAttribute('d')!
  path.setAttribute('d', 'M5 12.5l4.5 4.5L19.5 7'); path.classList.remove('ic-draw'); void path.getBoundingClientRect(); path.classList.add('ic-draw')
  setTimeout(() => { path.setAttribute('d', d); path.classList.remove('ic-draw') }, 1400)
}
/** A soft ripple spreads from where the finger touched (buttons that change state or open something). */
if (typeof document !== 'undefined') document.addEventListener('pointerdown', e => {
  const b = (e.target as Element | null)?.closest?.('.btn, .consult, .bigcard, .fab, .nav button, .swipe-del') as HTMLElement | null
  if (!b || reduce()) return
  const r = b.getBoundingClientRect()
  b.style.setProperty('--rx', `${e.clientX - r.left}px`); b.style.setProperty('--ry', `${e.clientY - r.top}px`)
  b.style.setProperty('--rs', String(Math.ceil((Math.hypot(r.width, r.height) * 2) / 16)))
  b.classList.remove('rip'); void b.offsetWidth; b.classList.add('rip')
  setTimeout(() => b.classList.remove('rip'), 650)
}, { passive: true })
