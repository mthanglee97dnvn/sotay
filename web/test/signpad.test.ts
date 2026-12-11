import { describe, it, expect } from 'vitest'
import { exportSize, inkCount } from '../src/ui/signpad-core'

describe('khung ký', () => {
  it('caps the exported picture at 600×240 and keeps the shape', () => {
    expect(exportSize(390, 156, 3)).toEqual({ w: 600, h: 240 })
    expect(exportSize(200, 80, 1)).toEqual({ w: 200, h: 80 })
    expect(exportSize(300, 300, 3)).toEqual({ w: 240, h: 240 })
  })
  it('counts ink across strokes', () => {
    expect(inkCount([[{ x: 0, y: 0 }, { x: 1, y: 1 }], [{ x: 2, y: 2 }]])).toBe(3)
  })
})
