export type Pt = { x: number; y: number }
/** The PNG we store: the pad's size at screen density, never bigger than 600×240. */
export function exportSize(w: number, h: number, dpr: number) {
  const s = Math.min(dpr, 600 / w, 240 / h)
  return { w: Math.round(w * s), h: Math.round(h * s) }
}
export const inkCount = (strokes: Pt[][]) => strokes.reduce((n, s) => n + s.length, 0)
export const MIN_INK = 20

/** Smooth stroke: quadratic curves through the midpoints. */
export function drawStrokes(g: CanvasRenderingContext2D, strokes: Pt[][], scale: number, color: string, width: number) {
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = width * scale; g.lineCap = 'round'; g.lineJoin = 'round'
  for (const s of strokes) {
    if (s.length === 1) { g.beginPath(); g.arc(s[0].x * scale, s[0].y * scale, width * scale / 2, 0, 7); g.fill(); continue }
    g.beginPath(); g.moveTo(s[0].x * scale, s[0].y * scale)
    for (let i = 1; i < s.length - 1; i++) {
      const m = { x: (s[i].x + s[i + 1].x) / 2, y: (s[i].y + s[i + 1].y) / 2 }
      g.quadraticCurveTo(s[i].x * scale, s[i].y * scale, m.x * scale, m.y * scale)
    }
    const l = s[s.length - 1]; g.lineTo(l.x * scale, l.y * scale); g.stroke()
  }
}
