import { useState } from 'preact/hooks'
import { sendForm } from './sendForm'
import { newInvites } from '../data/invites'
import { applyInvite, createInvite, linkForWedding } from '../data/invite-actions'
import { weddings } from '../data/weddings'
import { coupleName, KINDS, type Kind } from '../domain/types'
import { dateLong } from '../domain/vn-date'
import { Sheet } from './Shell'
import { openInvites, openWedding, copyText } from './sheets'
import { toast } from './toast'
import { ICopy, IPin } from './icons'
import { copied } from './motion'
import type { Invite } from '../domain/types'
import type { ComponentChildren } from 'preact'

export function InvitesSheet() {
  const list = newInvites.value
  return <Sheet title={`Phiếu mới (${list.length})`} onClose={() => (openInvites.value = false)}>
    {!list.length && <p class="empty"><b>Không còn phiếu mới</b>Phiếu khách gửi sẽ hiện ở đây.</p>}
    <div class="stack">{list.map(inv => {
      const w = weddings.value.find(x => x.id === inv.weddingId)
      return <InviteCard key={inv.token} inv={inv} w={w} actions={<div class="row">
        <button class="btn primary sm" onClick={() => applyInvite(inv).then(ok => ok && toast('Đã đưa vào hồ sơ'))}>Đưa vào hồ sơ</button>
        {w && <button class="btn sm" onClick={() => { openInvites.value = false; openWedding.value = { id: w.id } }}>Xem hồ sơ</button>}
      </div>} />
    })}</div>
  </Sheet>
}

export function SendFormSheet() {
  const w = sendForm.value?.wedding
  const [kind, setKind] = useState<Kind>(w?.kind || 'Cưới')
  const [msg, setMsg] = useState('')
  const make = async () => {
    const r = w ? await linkForWedding(w) : createInvite(null, kind)
    setMsg(r.message)
    toast((await copyText(r.message)) ? 'Đã chép tin nhắn kèm link phiếu – dán gửi khách' : 'Chép tin nhắn bên dưới gửi khách')
  }
  return <Sheet title={w ? `Phiếu cho ${coupleName(w)}` : 'Gửi phiếu cho khách'} onClose={() => (sendForm.value = null)}>
    <div class="stack">
      {!msg && <>
        <p class="muted">Khách mở link trên điện thoại, không cần đăng nhập. Phiếu gửi xong sẽ vào thẳng hồ sơ{w ? '' : ' mới'}, lần tới mở app anh thấy thông báo "phiếu mới".</p>
        {w ? <p class="muted">Mỗi hồ sơ một link. Khách mở ra thấy sẵn thông tin đang có trong hồ sơ, chỉ cần bổ sung phần còn thiếu.</p>
          : <label class="field"><span>Loại lễ</span><select value={kind} onChange={e => setKind((e.target as HTMLSelectElement).value as Kind)}>{KINDS.map(k => <option>{k}</option>)}</select></label>}
        <button class="btn primary" onClick={make}>{w ? 'Chép link và tin nhắn' : 'Tạo link và chép tin nhắn'}</button>
      </>}
      {msg && <>
        <textarea readOnly value={msg} style="min-height:130px" />
        <button class="btn" onClick={e => { const b = e.currentTarget; copyText(msg).then(() => { copied(b); toast('Đã chép') }) }}><ICopy size={18} />Chép lại</button>
      </>}
    </div>
  </Sheet>
}

// One submitted form: couple and date on top, bride's side | groom's side, venue, then the times as chips.
const TIMES = ['tMakeup', 'tDepart', 'tArrive', 'tRuoc', 'tWelcome', 'tParty', 'tMass'] as const
const TIME_LABEL: Record<(typeof TIMES)[number], string> = {
  tMakeup: 'Makeup', tDepart: 'Nhà trai xuất phát', tArrive: 'Trình lễ ở nhà gái', tRuoc: 'Rước dâu', tWelcome: 'Đón khách', tParty: 'Đãi tiệc', tMass: 'Thánh lễ hôn phối',
}
const Tel = ({ n }: { n: string }) => <a class="inv-tel" href={'tel:' + n.replace(/\s/g, '')}>{n}</a>
function InviteCard({ inv, w, actions }: { inv: Invite; w?: { bride: string; groom: string }; actions: ComponentChildren }) {
  const a = inv.answers, kind = a.kind || inv.kind
  const bride = a.bride || w?.bride || '', groom = a.groom || w?.groom || ''
  const times = TIMES.filter(k => a[k]).sort((x, y) => a[x]!.localeCompare(a[y]!))
  const side = (title: string, name: string, phone?: string, addr?: string) => <div class="inv-side">
    <div class="inv-k">{title}</div>
    <div class="inv-v b">{name || '—'}</div>
    {phone && <Tel n={phone} />}
    {addr && <div class="inv-addr"><IPin size={15} />{addr}</div>}
  </div>
  const party = kind === 'Tiệc báo hỷ' || kind === 'Hôn phối'
  return <article class="card inv">
    <header class="inv-head">
      <div class="inv-names">{coupleName({ bride, groom })}</div>
      <div class="inv-when">{inv.appliedAt && <span class="tag">Khách bổ sung</span>}<span class="tag">{kind}</span>{a.date && <span>{dateLong(a.date)}</span>}</div>
    </header>
    <div class="inv-two">
      {side(party ? 'Cô dâu' : 'Cô dâu · nhà gái', bride, a.phoneBride, a.addrBride)}
      {side(party ? 'Chú rể' : 'Chú rể · nhà trai', groom, a.phoneGroom, a.addrGroom)}
    </div>
    {a.addrChurch && <div class="inv-block"><div class="inv-k">Nhà thờ</div><div class="inv-addr"><IPin size={15} />{a.addrChurch}</div></div>}
    {a.addrRest && <div class="inv-block"><div class="inv-k">Nhà hàng</div><div class="inv-addr"><IPin size={15} />{a.addrRest}</div></div>}
    {!!times.length && <div class="inv-times">{times.map(k => <span class="inv-time"><b>{a[k]}</b>{TIME_LABEL[k]}</span>)}</div>}
    {a.note && <div class="inv-block"><div class="inv-k">Ghi chú</div><div class="inv-v">{a.note}</div></div>}
    {actions}
  </article>
}
