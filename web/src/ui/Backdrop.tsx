// Nền động (chosen 03/12/2026, "nền 5"): the logo's swash runs across the top of the app and a small gold light
// travels along it. The curve is a static SVG; the light is an HTML layer moved with transform only (keyframes
// sampled along the same curve, x in % of the width, y in px), so the phone's compositor runs it without touching
// the main thread. It sits behind everything, never under fingers; reduced motion keeps the curve, drops the light.
export function Backdrop() {
  return <div class="bgfx" aria-hidden="true">
    <svg viewBox="0 0 1000 300" preserveAspectRatio="none"><path d="M-20 250C180 40 420 -10 560 120S860 300 1040 60" /></svg>
    <div class="bgrun"><i /></div>
  </div>
}
