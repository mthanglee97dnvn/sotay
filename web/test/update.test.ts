import { describe, it, expect } from 'vitest'
import { newerBuild, targetBuild, updateAction, signingIn, hasDraft } from '../src/domain/update'

const NEW = '<script type="module" src="/assets/index-NEW1.js"></script>', OLD = '/assets/index-OLD1.js'
describe('auto update', () => {
  it('tells whether a newer app build is out', () => {
    expect(newerBuild(NEW, OLD)).toBe(true)
    expect(newerBuild('<script type="module" src="/assets/index-OLD1.js"></script>', 'https://x/assets/index-OLD1.js')).toBe(false)
    expect(newerBuild('<html>offline</html>', OLD)).toBe(false)
    expect(targetBuild(NEW, OLD)).toBe('index-NEW1.js')
    expect(targetBuild('<html>offline</html>', OLD)).toBe('')
  })
  it('reloads once when idle, offers when busy or already tried', () => {
    expect(updateAction('', false, null)).toBe('none')
    expect(updateAction('index-NEW1.js', false, null)).toBe('reload')
    expect(updateAction('index-NEW1.js', true, null)).toBe('offer')            // a sheet or a field in use: never lose typing
    expect(updateAction('index-NEW1.js', false, 'index-NEW1.js')).toBe('offer') // stale cache after the reload: no loop
    expect(updateAction('index-NEW2.js', false, 'index-NEW1.js')).toBe('reload')
  })
  it('sees text typed outside a sheet, not search or ticks', () => {
    expect(hasDraft([{ type: 'text', value: 'Gọi chốt lịch' }])).toBe(true)
    expect(hasDraft([{ type: 'email', value: 'a@gmail.com' }, { type: 'checkbox', value: 'on' }])).toBe(true)
    expect(hasDraft([{ type: 'textarea', value: ' x ' }])).toBe(true)
    expect(hasDraft([{ type: 'search', value: 'Lan' }, { type: 'checkbox', value: 'on' }, { type: 'month', value: '2026-12' }, { type: 'text', value: '  ' }])).toBe(false)
  })
  it('knows when a Google sign-in by redirect is finishing', () => {
    expect(signingIn(['firebase:pendingRedirect:AIza:[DEFAULT]', 'x'])).toBe(true)
    expect(signingIn(['sotay-reloaded-for'])).toBe(false)
  })
})
