// SPIKE: moving backgrounds to choose from (localStorage 'sotay2-bg' = 1..6). Behind the page, never under fingers,
// only transform/opacity animations (compositor), paused by the browser when the app is in the background.
const BG = (() => { try { return localStorage.getItem('sotay2-bg') || '1' } catch { return '1' } })()
const n = (k: number) => Array.from({ length: k }, (_, i) => i)
const Lantern = () => <svg viewBox="0 0 40 90" aria-hidden="true"><path d="M20 0v18" stroke="currentColor" stroke-width="1.2" /><rect x="13" y="16" width="14" height="4" rx="1" fill="currentColor" /><ellipse cx="20" cy="42" rx="15" ry="22" fill="var(--lan)" /><path d="M8 32q12 6 24 0M6 42q14 6 28 0M8 52q12 6 24 0" stroke="rgba(0,0,0,.18)" fill="none" /><rect x="13" y="63" width="14" height="4" rx="1" fill="currentColor" /><path d="M16 67v16M20 67v20M24 67v16" stroke="var(--lan)" stroke-width="1.2" /></svg>
export function Backdrop() {
  return <div class={'bgfx bg' + BG} aria-hidden="true">
    {BG === '1' && n(9).map(i => <i style={{ '--i': i }} />)}
    {BG === '2' && n(3).map(i => <i style={{ '--i': i }} />)}
    {BG === '3' && n(14).map(i => <i style={{ '--i': i }} />)}
    {BG === '4' && n(3).map(i => <span style={{ '--i': i }}><Lantern /></span>)}
    {BG === '5' && <svg class="swash" viewBox="0 0 1000 300" preserveAspectRatio="none"><path id="bg-sw" d="M-20 250C180 40 420 -10 560 120S860 300 1040 60" /><circle r="6"><animateMotion dur="9s" repeatCount="indefinite" rotate="auto"><mpath href="#bg-sw" /></animateMotion></circle></svg>}
    {BG === '6' && <i />}
  </div>
}
