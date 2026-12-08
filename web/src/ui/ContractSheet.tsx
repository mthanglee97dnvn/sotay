// "Soạn hợp đồng": fill in the few things the profile does not know (who signs, package, price, travel, deposit),
// then get the Word file. Everything else comes from the wedding profile.
import { signal } from '@preact/signals'
import { useState } from 'preact/hooks'
import type { Wedding } from '../domain/types'
import { PACKAGES, contractDefaults, contractText, money, type ContractInput } from '../domain/contract'
import { coupleName } from '../domain/types'
import { todayVN } from '../domain/vn-date'
import { Sheet } from './Shell'
import { toast } from './toast'

export const openContract = signal<Wedding | null>(null)
const digits = (s: string) => Number(s.replace(/\D/g, '')) || 0

export function ContractSheet() {
  const w = openContract.value!
  const [c, setC] = useState<ContractInput>(() => contractDefaults(w, todayVN()))
  const [busy, setBusy] = useState(false)
  const set = (k: keyof ContractInput, v: string | number) => setC(x => ({ ...x, [k]: v }))
  const t = contractText(w, c)
  const signer = (who: 'bride' | 'groom') => setC(x => ({ ...x, name: (who === 'bride' ? w.bride : w.groom) || '', address: (who === 'bride' ? w.addrBride : w.addrGroom) || x.address, phone: (who === 'bride' ? w.phoneBride : w.phoneGroom) || x.phone }))
  const text = (k: keyof ContractInput, label: string, extra: Record<string, unknown> = {}) =>
    <label class="field"><span>{label}</span><input type="text" value={String(c[k] ?? '')} onInput={e => set(k, (e.target as HTMLInputElement).value)} {...extra} /></label>
  const amount = (k: 'price' | 'travel' | 'deposit', label: string) =>
    <label class="field"><span>{label}</span><input type="text" inputMode="numeric" value={c[k] ? money(c[k]) : ''} placeholder="0" onInput={e => set(k, digits((e.target as HTMLInputElement).value))} /></label>

  async function download() {
    setBusy(true)
    try {
      const { contractBlob } = await import('./contractDocx')
      const { blob, name } = await contractBlob(w, c)
      const file = new File([blob], name, { type: blob.type })
      // Phones: the share sheet opens it straight in Word, Zalo or Files. Computers: a normal download.
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: name }).catch(() => {})
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000)
      }
      toast('Đã tạo hợp đồng')
    } catch (e) { console.error(e); toast('Không tạo được hợp đồng', true) } finally { setBusy(false) }
  }

  return <Sheet title={`Hợp đồng · ${coupleName(w)}`} onClose={() => (openContract.value = null)}>
    <div class="stack">
      <div class="row" role="group" aria-label="Người đứng tên hợp đồng">
        <button class={'btn sm' + (c.name === w.bride ? ' primary' : '')} onClick={() => signer('bride')} disabled={!w.bride}>Cô dâu đứng tên</button>
        <button class={'btn sm' + (c.name === w.groom ? ' primary' : '')} onClick={() => signer('groom')} disabled={!w.groom}>Chú rể đứng tên</button>
      </div>
      <div class="grid2">
        {text('name', 'Tên khách hàng')}
        {text('phone', 'Điện thoại', { type: 'tel' })}
        <div class="full">{text('address', 'Địa chỉ')}</div>
        <label class="field full"><span>Gói dịch vụ</span>
          <select value={c.pkgId} onChange={e => { const p = PACKAGES.find(x => x.id === (e.target as HTMLSelectElement).value)!; setC(x => ({ ...x, pkgId: p.id, price: p.price })) }}>
            {PACKAGES.map(p => <option value={p.id}>{p.name}</option>)}
          </select></label>
        {amount('price', 'Giá gói (vnđ)')}
        {amount('travel', 'Phí di chuyển (vnđ)')}
        {amount('deposit', 'Đặt cọc (vnđ)')}
        {text('start', 'Giờ bắt đầu', { type: 'time' })}
        {text('signed', 'Ngày lập hợp đồng', { type: 'date' })}
      </div>
      <div class="card stack small">
        <div><b>Tổng tiền: {t.total}</b></div>
        <div class="muted">Cọc {t.deposit} · còn lại {t.rest}</div>
        <div class="muted">Thời gian thực hiện: {t.when}</div>
      </div>
      <button class="btn primary" disabled={busy || !c.name} onClick={download}>{busy ? 'Đang tạo…' : 'Tải hợp đồng (.docx)'}</button>
    </div>
  </Sheet>
}
