import { useEffect, useRef, useState } from 'preact/hooks'
import { drawStrokes, exportSize, inkCount, MIN_INK, type Pt } from './signpad-core'

/** Finger signature. Emits a black-ink transparent PNG once there is enough ink, else null. */
export function SignPad({ onChange, label = 'Ký tên', hint = 'Ký bằng ngón tay vào khung' }: { onChange: (png: string | null) => void; label?: string; hint?: string }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Pt[][]>([])
  const [has, setHas] = useState(false)

  const paint = () => {
    const c = cv.current!, dpr = devicePixelRatio || 1, r = c.getBoundingClientRect()
    if (c.width !== Math.round(r.width * dpr)) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr) }
    const g = c.getContext('2d')!
    g.clearRect(0, 0, c.width, c.height)
    drawStrokes(g, strokes.current, dpr, getComputedStyle(c).color, 2.6)
  }
  const emit = () => {
    const n = inkCount(strokes.current)
    setHas(n > 0)
    if (n < MIN_INK) return onChange(null)
    const r = cv.current!.getBoundingClientRect(), size = exportSize(r.width, r.height, devicePixelRatio || 1)
    const o = document.createElement('canvas'); o.width = size.w; o.height = size.h
    drawStrokes(o.getContext('2d')!, strokes.current, size.w / r.width, '#111111', 2.6)
    onChange(o.toDataURL('image/png'))
  }
  useEffect(() => { paint(); const f = () => paint(); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])

  const at = (e: PointerEvent): Pt => { const r = cv.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const down = (e: PointerEvent) => { e.preventDefault(); cv.current!.setPointerCapture(e.pointerId); strokes.current.push([at(e)]); paint() }
  const move = (e: PointerEvent) => {
    const s = strokes.current.at(-1)
    if (!s || !(e.buttons & 1) && e.pointerType === 'mouse') return
    if (!cv.current!.hasPointerCapture(e.pointerId)) return
    for (const ev of (e.getCoalescedEvents?.() || [e])) s.push(at(ev))
    paint()
  }
  const up = (e: PointerEvent) => { if (cv.current!.hasPointerCapture(e.pointerId)) cv.current!.releasePointerCapture(e.pointerId); emit() }
  const clear = () => { strokes.current = []; paint(); emit() }

  return (
    <div class="signpad">
      <div class="signpad-head"><span>{label}</span>{has && <button type="button" class="linkbtn" onClick={clear}>Ký lại</button>}</div>
      <div class="signpad-box">
        <canvas ref={cv} aria-label={hint} role="img" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        {!has && <span class="signpad-hint" aria-hidden="true">{hint}</span>}
        <span class="signpad-line" aria-hidden="true" />
      </div>
    </div>
  )
}
