import { describe, it, expect, vi } from 'vitest'
import { run, digits } from '../src/ui/motion-core'

const vtDoc = () => {
  const calls: (() => unknown)[] = []
  return { calls, startViewTransition: (cb: () => unknown) => { calls.push(cb); const p = Promise.resolve().then(cb); return { finished: p.then(() => {}, () => {}), updateCallbackDone: p } } }
}
describe('motion core', () => {
  it('runs the update once without the API, or when motion is reduced', async () => {
    const u = vi.fn()
    await run({}, false, u); expect(u).toHaveBeenCalledTimes(1)
    const d = vtDoc(); await run(d, true, u); expect(u).toHaveBeenCalledTimes(2); expect(d.calls.length).toBe(0)
  })
  it('runs the update once inside a view transition, with before/after hooks', async () => {
    const d = vtDoc(), order: string[] = []
    await run(d, false, () => order.push('update'), { before: () => order.push('before'), after: () => order.push('after'), done: () => order.push('done') })
    expect(order).toEqual(['before', 'update', 'after', 'done'])
  })
  it('never loses the update when the transition machinery throws', async () => {
    const u = vi.fn()
    await run({ startViewTransition: () => { throw new Error('busy') } }, false, u)
    expect(u).toHaveBeenCalledTimes(1)
  })
  it('splits a number into digits for the odometer', () => {
    expect(digits(72)).toEqual([7, 2]); expect(digits(0)).toEqual([0]); expect(digits(105)).toEqual([1, 0, 5])
  })
})
