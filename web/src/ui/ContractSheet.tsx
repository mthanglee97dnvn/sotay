// "Soạn hợp đồng": fill in the few things the profile does not know (who signs, package, price, travel, deposit),
// then get the Word file. Everything else comes from the wedding profile.
import { signal } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import type { Wedding } from '../domain/types'
import { PACKAGES, contractDefaults, contractText, money, type ContractInput } from '../domain/contract'
import { coupleName } from '../domain/types'
import { todayVN } from '../domain/vn-date'
import { Sheet } from './Shell'
import { toast } from './toast'
import { copyText } from './sheets'
import { SignPad } from './SignPad'
import { latestContract, loadStudioSig, saveStudioSig, sendContract, type ContractRow } from '../data/contracts'
import { contractCode, signMessage, signUrl } from '../domain/contractSign'
import { newToken } from '../domain/invite'
import { toMs, vnTime } from '../domain/contractBlocks'

export const openContract = signal<Wedding | null>(null)
const digits = (s: string) => Number(s.replace(/\D/g, '')) || 0

export function ContractSheet() {
  const w = openContract.value!
  const [c, setC] = useState<ContractInput>(() => contractDefaults(w, todayVN()))
  const [busy, setBusy] = useState(false)
  const [row, setRow] = useState<ContractRow | null>(null)
  const [askSig, setAskSig] = useState(false)
  const [sig, setSig] = useState<string | null>(null)
  const [studioSig, setStudioSig] = useState<string | null | undefined>(undefined)
  useEffect(() => latestContract(w.id, setRow), [w.id])
  useEffect(() => { loadStudioSig().then(setStudioSig, () => setStudioSig(null)) }, [])
  const [touched, setTouched] = useState(false)
  const set = (k: keyof ContractInput, v: string | number) => { setTouched(true); setC(x => ({ ...x, [k]: v })) }
  // Reopening: show what was last sent (price, travel, deposit…), not fresh defaults, until anh changes something.
  useEffect(() => { if (row && !touched) setC({ ...row.frozen.c }) }, [row?.token])
  const t = contractText(w, c)
  const signer = (who: 'bride' | 'groom') => (setTouched(true), setC(x => ({ ...x, name: (who === 'bride' ? w.bride : w.groom) || '', address: (who === 'bride' ? w.addrBride : w.addrGroom) || x.address, phone: (who === 'bride' ? w.phoneBride : w.phoneGroom) || x.phone })))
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

  const copyLink = async (url: string) => {
    if (await copyText(signMessage(url))) toast('Đã copy tin nhắn, anh dán gửi khách nhé')
    else toast('Không copy được, anh thử lại nhé', true)
  }
  // Copy first, while the tap still counts as a user action (iPhone refuses the clipboard after a network wait).
  async function send(newSig?: string) {
    const png = newSig || studioSig
    if (!png) { setAskSig(true); return }
    const token = newToken()
    const copied = copyText(signMessage(signUrl(token)))
    setBusy(true)
    try {
      if (newSig) { await saveStudioSig(newSig); setStudioSig(newSig) }
      setAskSig(false)
      await sendContract(w, c, png, token)
      toast(await copied ? 'Đã copy tin nhắn, anh dán gửi khách nhé' : 'Đã tạo link, bấm "Copy lại tin nhắn" để gửi khách')
    } catch (e) { console.error(e); toast('Chưa gửi được, anh đừng gửi link vừa copy nhé', true) } finally { setBusy(false) }
  }
  async function pdf(r: ContractRow) {
    setBusy(true)
    try { await (await import('./savePdf')).savePdf(r, contractCode(r.token)) }
    catch (e) { console.error(e); toast('Không tạo được PDF', true) } finally { setBusy(false) }
  }
  const signedAt = row && toMs(row.signedAt)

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
          <select value={c.pkgId} onChange={e => { const p = PACKAGES.find(x => x.id === (e.target as HTMLSelectElement).value)!; setTouched(true); setC(x => ({ ...x, pkgId: p.id, price: p.price })) }}>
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
      {row && <div class="card stack small contract-status" role="status">
        {row.status === 'signed'
          ? <><div><b>Khách đã ký</b> lúc {signedAt ? vnTime(signedAt) : '…'}</div><div class="muted">{row.clientName} · mã {contractCode(row.token)}</div>
              <button class="btn sm primary" disabled={busy} onClick={() => pdf(row)}>Tải hợp đồng đã ký (PDF)</button></>
          : <><div><b>Đã gửi, chờ khách ký</b></div><div class="muted">Mã {contractCode(row.token)} · soạn lại và gửi thì link cũ tự hết hiệu lực</div>
              <button class="btn sm" onClick={() => copyLink(signUrl(row.token))}>Copy lại tin nhắn kèm link</button></>}
      </div>}
      {askSig ? <div class="card stack">
          <div><b>Ký mẫu của studio</b><div class="muted small">Anh ký một lần, các hợp đồng sau tự gắn chữ ký này.</div></div>
          <SignPad onChange={setSig} label="Chữ ký studio" />
          <div class="row"><button class="btn" onClick={() => setAskSig(false)}>Để sau</button>
            <button class="btn primary" disabled={!sig || busy} onClick={() => send(sig!)}>{busy ? 'Đang gửi…' : 'Lưu chữ ký và gửi'}</button></div>
        </div>
        : <button class="btn primary" disabled={busy || !c.name || studioSig === undefined} onClick={() => send()}>{busy ? 'Đang xử lý…' : row?.status === 'sent' ? 'Gửi lại link ký (bản mới)' : row?.status === 'signed' ? 'Gửi bản mới cho khách ký' : 'Gửi link ký cho khách'}</button>}
      <button class="btn ghost" disabled={busy || !c.name} onClick={download}>Tải bản Word (.docx)</button>
    </div>
  </Sheet>
}
