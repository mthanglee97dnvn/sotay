import { useState } from 'preact/hooks'
import { payConfig, payReady, savePayList } from '../data/payroll'
import { isEmail, money, parseMoney, type PayConfig } from '../domain/payroll'

const newId = () => Math.random().toString(36).slice(2, 10)

/** Thêm → Chấm công: the editors and the editing price list (admin only). Past entries keep their own names and prices. */
export function PayrollSettings() {
  const cfg = payConfig.value
  // Until the saved lists have loaded, any change would be made to an empty copy and wipe them.
  if (!payReady.value) return <p class="muted">Đang tải danh sách…</p>
  const save = (fn: (c: PayConfig) => PayConfig) => {
    const before = payConfig.value, after = fn(before)
    if (after.people !== before.people) void savePayList('people', after.people)
    if (after.items !== before.items) void savePayList('items', after.items)
  }
  const addPerson = () => { const n = (prompt('Tên người edit') ?? '').trim(); if (n) save(c => ({ ...c, people: [...c.people, { id: newId(), name: n }] })) }
  const addItem = () => { const n = (prompt('Tên hạng mục') ?? '').trim(); if (n) save(c => ({ ...c, items: [...c.items, { id: newId(), name: n, price: 0 }] })) }
  return <>
    <h2>Người edit</h2>
    <p class="muted small">Nhập email để người edit nhận mail mỗi khi anh ghi công và khi anh đánh dấu đã trả tiền.</p>
    <div class="list">
      {cfg.people.map(p => <PersonRow key={p.id} id={p.id} />)}
    </div>
    <button class="btn" onClick={addPerson}>Thêm người edit</button>
    <h2>Bảng giá chỉnh sửa</h2>
    <p class="muted small">Đổi giá chỉ áp dụng cho các bộ ghi sau đó; bộ đã ghi giữ giá cũ.</p>
    <div class="list">{cfg.items.map(i => <ItemRow key={i.id} id={i.id} />)}</div>
    <button class="btn" onClick={addItem}>Thêm hạng mục</button>
  </>
}

function ItemRow({ id }: { id: string }) {
  const i = payConfig.value.items.find(x => x.id === id)!
  const [bad, setBad] = useState(false)
  const set = (b: Partial<typeof i>) => void savePayList('items', payConfig.value.items.map(x => x.id === id ? { ...x, ...b } : x))
  return <div class={`item pay-set${i.hidden ? ' is-hidden' : ''}`} data-item={id}>
    <input type="text" class="grow" aria-label="Tên hạng mục" value={i.name} onBlur={e => { const v = (e.target as HTMLInputElement).value.trim(); if (v && v !== i.name) set({ name: v }) }} />
    <label class="pay-price"><span class="sr-only">Giá</span><input type="text" aria-label="Giá" inputMode="numeric" value={money(i.price).replace('đ', '')} aria-invalid={bad}
      onBlur={e => { const n = parseMoney((e.target as HTMLInputElement).value); setBad(n === null); if (n !== null && n !== i.price) set({ price: n }) }} /></label>
    <button class="btn ghost sm" onClick={() => set({ hidden: !i.hidden })}>{i.hidden ? 'Hiện' : 'Ẩn'}</button>
  </div>
}

function PersonRow({ id }: { id: string }) {
  const p = payConfig.value.people.find(x => x.id === id)!
  const [bad, setBad] = useState(false)
  const set = (b: Partial<typeof p>) => void savePayList('people', payConfig.value.people.map(x => x.id === id ? { ...x, ...b } : x))
  return <div class={`item pay-set pay-person-set${p.hidden ? ' is-hidden' : ''}`} data-person={id}>
    <input type="text" class="grow" aria-label="Tên người edit" value={p.name} onBlur={e => { const v = (e.target as HTMLInputElement).value.trim(); if (v && v !== p.name) set({ name: v }) }} />
    <button class="btn ghost sm" onClick={() => set({ hidden: !p.hidden })}>{p.hidden ? 'Hiện' : 'Ẩn'}</button>
    <input type="email" class="pay-email" aria-label={`Email của ${p.name}`} placeholder="Email (không bắt buộc)" value={p.email ?? ''} aria-invalid={bad} autoComplete="off"
      onBlur={e => { const v = (e.target as HTMLInputElement).value.trim().toLowerCase(); const ok = !v || isEmail(v); setBad(!ok); if (ok && v !== (p.email ?? '')) void savePayList('people', payConfig.value.people.map(x => { if (x.id !== id) return x; const { email: _e, ...rest } = x; return v ? { ...rest, email: v } : rest })) }} />
  </div>
}
