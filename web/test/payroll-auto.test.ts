import { describe, it, expect } from 'vitest'
import { pickItem, entryOfWedding, SEED_ITEMS, type PayEntry } from '../src/domain/payroll'

const w = (kind: string, title?: string) => ({ kind, source: title ? { title } : undefined })
const name = (x: ReturnType<typeof pickItem>) => x?.name

describe('chấm công tự động theo người chỉnh ảnh', () => {
  it('picks the price item from the ceremony kind, style and cameras', () => {
    expect(name(pickItem(w('Cưới', 'Phóng sự cưới - Kim Ngân / FB (2 Chụp)'), SEED_ITEMS))).toBe('Chỉnh sửa ảnh cưới phóng sự cơ bản – 2 máy')
    expect(name(pickItem(w('Cưới', 'Phóng sự cưới - Kim Ngân / FB (3 Chụp, 1 Quay)'), SEED_ITEMS))).toBe('Chỉnh sửa ảnh cưới phóng sự cơ bản – 3 máy')
    expect(name(pickItem(w('Đính hôn', 'Truyền thống đính hôn - Mai / Page (1 Chụp)'), SEED_ITEMS))).toBe('Chỉnh sửa ảnh đính hôn truyền thống')
    expect(name(pickItem(w('Đính hôn', 'Phóng sự đính hôn - Mai / Page (2 Chụp)'), SEED_ITEMS))).toBe('Chỉnh sửa ảnh đính hôn phóng sự – 2 máy')
    expect(name(pickItem(w('Tiệc báo hỷ'), SEED_ITEMS))).toBe('Chỉnh sửa ảnh tiệc báo hỷ phóng sự')
    expect(name(pickItem(w('Hôn phối', 'Phóng sự hôn phối - Ngọc Anh / Page (2 Chụp)'), SEED_ITEMS))).toBe('Chỉnh sửa ảnh hôn phối phóng sự')
  })
  it('skips hidden items and kinds with no item', () => {
    const items = SEED_ITEMS.map(i => i.name.includes('cưới phóng sự cơ bản – 2') ? { ...i, hidden: true } : i)
    expect(name(pickItem(w('Cưới', 'Phóng sự cưới - A (2 Chụp)'), items))).toBe('Chỉnh sửa ảnh cưới phóng sự cơ bản – 3 máy')
    expect(pickItem(w('Cưới'), SEED_ITEMS.filter(i => !i.name.includes('cưới')))).toBeUndefined()
  })
  it('finds the entry already logged for a couple', () => {
    const e = { id: 'e1', weddingId: 'w1' } as PayEntry
    expect(entryOfWedding([{ id: 'e0' } as PayEntry, e], 'w1')).toBe(e)
    expect(entryOfWedding([e], 'w2')).toBeUndefined()
  })
})
