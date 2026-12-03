/** The bits of document the motion helpers need: lets tests run without a browser. */
export type VTDoc = { startViewTransition?: (cb: () => unknown) => { finished: Promise<unknown>; updateCallbackDone?: Promise<unknown> } }
type Hooks = { before?: () => void; enter?: () => void; after?: () => void; done?: () => void }
// Rendering is paused inside the update callback: wait for Preact (a microtask) with timers, never requestAnimationFrame.
const settle = () => new Promise<void>(r => setTimeout(() => setTimeout(r, 0), 0))

/**
 * Runs `update` exactly once: inside a view transition when the browser has one and motion is allowed, plainly otherwise.
 * `before` runs on the old view (name the element that should morph), `enter` just before the update (clear old names),
 * `after` on the new view (name the element it morphs into), `done` when it ends (clear names).
 */
export async function run(doc: VTDoc, reduce: boolean, update: () => void, h: Hooks = {}) {
  if (reduce || !doc.startViewTransition) return update()
  let ran = false
  const go = () => { if (!ran) { ran = true; update() } }
  try {
    h.before?.()
    const t = doc.startViewTransition(async () => { h.enter?.(); go(); await settle(); h.after?.() })
    await t.finished.catch(() => {})
  } catch { go() }
  finally { go(); h.done?.() }
}
/** 72 → [7, 2], for the rolling number. */
export const digits = (n: number) => String(Math.max(0, Math.round(n))).split('').map(Number)
