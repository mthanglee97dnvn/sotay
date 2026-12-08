import { useEffect, useState } from 'preact/hooks'
import { getFirestore, doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore/lite'
import { app } from '../firebase'
import { contractCode, nameOk, type ContractDoc } from '../domain/contractSign'
import { toMs, vnTime } from '../domain/contractBlocks'
import { Logo } from '../ui/Logo'
import { SignPad } from '../ui/SignPad'
import { ContractView } from './ContractView'

const db = getFirestore(app)
type State = 'loading' | 'missing' | 'error' | 'void' | 'sign' | 'signed'

export function SignApp() {
  const token = location.hash.slice(1).replace(/[^0-9A-Za-z]/g, '')
  const [st, setSt] = useState<State>('loading')
  const [d, setD] = useState<ContractDoc | null>(null)
  const [name, setName] = useState('')
  const [ok, setOk] = useState(false)
  const [png, setPng] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    const s = await getDoc(doc(db, 'contracts', token))
    if (!s.exists()) return setSt('missing')
    const v = s.data() as ContractDoc
    setD(v); setName(n => n || v.frozen.c.name)
    setSt(v.status === 'void' ? 'void' : v.status === 'signed' ? 'signed' : 'sign')
  }
  useEffect(() => { if (token.length < 20) setSt('missing'); else load().catch(() => setSt('error')) }, [])

  const ready = nameOk(name) && ok && !!png && !busy
  const submit = async () => {
    if (!ready) return
    setBusy(true)
    try {
      await updateDoc(doc(db, 'contracts', token), { status: 'signed', clientName: name.trim().slice(0, 100), clientSig: png, signedAt: serverTimestamp(), ua: navigator.userAgent.slice(0, 300) })
      await load(); scrollTo(0, 0)
    } catch {
      // Someone may have signed on another phone, or the studio sent a newer version.
      const before = st
      await load().catch(() => {})
      if (before === 'sign') alert('Chưa gửi được. Bạn kiểm tra mạng rồi bấm gửi lại giúp mình nhé!')
    } finally { setBusy(false) }
  }

  if (st === 'loading') return <main class="boot">Đang mở hợp đồng…</main>
  if (st === 'missing') return <Msg title="Link chưa đúng" text="Bạn nhắn lại mình để lấy link hợp đồng mới nhé!" />
  if (st === 'error') return <Msg title="Chưa mở được hợp đồng" text="Bạn kiểm tra kết nối mạng rồi tải lại trang giúp mình nhé." />
  if (st === 'void' || !d) return <Msg title="Hợp đồng đã cập nhật" text="Hợp đồng này đã được thay bằng bản mới. Bạn mở link mới mình gửi nhé!" />

  const code = contractCode(token)
  const signedAt = toMs(d.signedAt)
  return <main class="page signpage">
    <header class="brand">
      <Logo />
      <span class="rule" aria-hidden="true" />
      <h1>{st === 'signed' ? 'Đã ký hợp đồng' : 'Hợp đồng chụp ảnh'}</h1>
      {st === 'signed'
        ? <p>Hai bạn đã ký lúc {signedAt ? vnTime(signedAt) : 'vừa xong'}. Cảm ơn hai bạn đã tin tưởng MThanglee!</p>
        : <p>Hai bạn đọc kỹ hợp đồng rồi ký ở cuối trang giúp mình nhé.</p>}
      <small>Mã hợp đồng {code}</small>
    </header>
    {st === 'signed' && <DownloadPdf d={d} code={code} />}
    <ContractView f={d.frozen} studioSig={d.studioSig} clientSig={st === 'signed' ? d.clientSig : png} clientName={st === 'signed' ? d.clientName : name.trim()} />
    {st === 'sign' && <section class="card signcard" aria-label="Ký hợp đồng">
      <h2>Ký hợp đồng</h2>
      <label class="field"><span>Họ tên người ký</span>
        <input type="text" autocomplete="name" maxLength={100} value={name} onInput={e => setName((e.target as HTMLInputElement).value)} />
        {name.trim() && !nameOk(name) && <span class="hint">Bạn ghi đủ họ và tên giúp mình nhé</span>}</label>
      <label class="check"><input type="checkbox" checked={ok} onChange={e => setOk((e.target as HTMLInputElement).checked)} />
        <span>Mình đã đọc kỹ và đồng ý với nội dung hợp đồng</span></label>
      <SignPad onChange={setPng} label="Chữ ký" />
      <button class="btn primary" disabled={!ready} onClick={submit}>{busy ? 'Đang gửi…' : 'Ký và gửi hợp đồng'}</button>
      <p class="muted small">Sau khi ký, hai bên đều tải được cùng một bản PDF có đủ chữ ký.</p>
    </section>}
  </main>
}

function DownloadPdf({ d, code }: { d: ContractDoc; code: string }) {
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try {
      const { contractPdf, pdfName } = await import('../ui/contractPdf')
      const name = pdfName(d)
      const blob = new Blob([(await contractPdf(d, code)).slice().buffer as ArrayBuffer], { type: 'application/pdf' })
      const file = new File([blob], name, { type: blob.type })
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: name }).catch(() => {})
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
    } catch { alert('Chưa tạo được file. Bạn thử lại giúp mình nhé!') }
    finally { setBusy(false) }
  }
  return <button class="btn primary signdl" disabled={busy} onClick={go}>{busy ? 'Đang tạo file…' : 'Tải hợp đồng (PDF)'}</button>
}

const Msg = ({ title, text }: { title: string; text: string }) => <main class="gate"><Logo /><h1>{title}</h1><p class="muted">{text}</p></main>
