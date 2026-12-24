import { useState, useRef } from 'preact/hooks'
import { morphClose, copied } from './motion'
import { weddings, saveWedding, deleteWedding, visibleWeddings, setDelivered, setAssignee } from '../data/weddings'
import { canEdit, isAdmin, myEmail, leadDays, deliverSettings } from '../data/org'
import { fieldsFor, TIME_KEYS, makeupDoneBy, normClock, inputProps } from '../domain/ceremony'
import { emptyWedding, siblingDraft, channelUrl, CHANNELS, diffPatch } from '../domain/wedding'
import { consultDue, consultMessage } from '../domain/consult'
import { daysUntil, dmy, dateLong, todayVN } from '../domain/vn-date'
import { KINDS, coupleName, type Wedding, type Kind, type TimeKey } from '../domain/types'
import { Sheet } from './Shell'
import { openWedding, copyText } from './sheets'
import { toast } from './toast'
import { ICopy, IChat, ICheck } from './icons'
import { WeddingRow, Names } from './Upcoming'
import type { ComponentChildren } from 'preact'
import { deadlines, leftText, whoLabel, type DKind } from '../domain/deliver'
import { payConfig, payEntries, payReady, syncPhotoEntry } from '../data/payroll'
import { entryOfWedding, money } from '../domain/payroll'

const isTime = (k: string): k is TimeKey => (TIME_KEYS as readonly string[]).includes(k)

export function WeddingSheet({ extra }: { extra?: (w: Wedding) => ComponentChildren }) {
  const o = openWedding.value!
  const stored = o.id ? weddings.value.find(w => w.id === o.id) : undefined
  const [d, setD] = useState<Wedding>(() => ({ ...emptyWedding(myEmail()), ...(stored || {}), ...(o.draft || {}) } as Wedding))
  const [dirty, setDirty] = useState(!o.id)
  const [base, setBase] = useState<Wedding>(d)
  const edit = canEdit()
  const brideRef = useRef<HTMLInputElement>(null)
  // Fields that come from the calendar are edited in Framevis / Google Calendar, not here.
  const fromCal = !!d.source
  // Only fields the calendar filled are locked; empty ones stay editable (e.g. from the client form).
  const locked = (k: string) => !edit || (fromCal && (d.calFields || []).includes(k))
  const set = (p: Partial<Wedding>) => { setD({ ...d, ...p }); setDirty(true) }
  const get = (k: string) => isTime(k) ? d.times[k] || '' : String((d as unknown as Record<string, unknown>)[k] ?? '')
  const put = (k: string, v: string) => isTime(k) ? set({ times: { ...d.times, [k]: v } }) : set({ [k]: v } as Partial<Wedding>)
  const close = () => { if (dirty && edit && !confirm('Có thay đổi chưa lưu. Đóng và bỏ các thay đổi này?')) return; morphClose(d.id, () => (openWedding.value = null)) }
  const save = () => {
    if (!d.bride.trim() && !d.groom.trim()) { toast('Nhập tên cô dâu hoặc chú rể', true); brideRef.current?.focus(); return }
    const id = d.id ? saveWedding({ id: d.id, ...diffPatch(base, d) }) : saveWedding({ ...d, id: undefined })
    setD({ ...d, id }); setBase({ ...d, id }); setDirty(false); toast('Đã lưu hồ sơ')
    if (!o.id) openWedding.value = { id }
  }
  const siblings = d.coupleKey ? visibleWeddings.value.filter(w => w.coupleKey === d.coupleKey && w.id !== d.id) : []
  const title = d.id ? coupleName(d) : 'Thêm lễ mới'

  return <Sheet title={title} onClose={close} actions={edit && <button class={'btn sm ' + (dirty ? 'primary' : 'ghost')} disabled={!dirty} onClick={save}>{dirty ? 'Lưu' : 'Đã lưu'}</button>}>
    <div class="stack">
      {d.id && <div class="wcover">
        <div class="kick">{d.kind}{d.hasVideo ? ' · Có quay' : ''}</div>
        <div class="names"><Names w={d} /></div>
        {d.date && <div class="when">{dateLong(d.date)}</div>}
      </div>}
      {d.id && d.date && <ConsultBlock w={d} onDone={v => { setD({ ...d, consultDone: v }); setBase({ ...base, consultDone: v }); saveWedding({ id: d.id, consultDone: v }) }} />}
      {d.id && d.date && <DeliverBlock w={d} onChange={patch => { setD({ ...d, ...patch }); setBase({ ...base, ...patch }) }} />}
      {d.id && extra?.(d)}
      {fromCal && <p class="muted small m0">Lịch trình lấy từ {d.source!.cal === 'primary' ? 'Google Lịch' : 'Framevis'}. Sửa trên Framevis / Google Lịch, Sổ Tay sẽ tự cập nhật.</p>}
      <div class="card grid2">
        {fieldsFor(d.kind).map(f => f.sec ? <div class="sec">{f.sec}</div>
          : f.k === 'kind' ? <label class="field"><span id="f-kind">Loại lễ</span>
              <select aria-labelledby="f-kind" disabled={locked('kind')} value={d.kind} onChange={e => set({ kind: (e.target as HTMLSelectElement).value as Kind })}>{KINDS.map(k => <option>{k}</option>)}</select></label>
          : <label class={'field' + (f.full ? ' full' : '')}><span id={'f-' + f.k}>{f.l}</span>
              <input ref={f.k === 'bride' ? brideRef : undefined} {...inputProps(f.type)} aria-labelledby={'f-' + f.k} aria-describedby={(f.type === 'date' && get(f.k!)) || f.hint ? 'f-' + f.k + '-hint' : undefined} disabled={f.derived || locked(f.k!)} value={f.derived ? makeupDoneBy(d.times[f.from!], f.minus) : get(f.k!)} placeholder={f.type === 'time' && !f.derived ? 'vd: 07:30' : f.ph}
                onBlur={f.type === 'time' && !f.derived ? (e => { const v = normClock((e.target as HTMLInputElement).value); if (v && v !== get(f.k!)) put(f.k!, v) }) : undefined}
                onInput={e => put(f.k!, (e.target as HTMLInputElement).value)} />
              {f.type === 'date' && get(f.k!) ? <span class="hint" id={'f-' + f.k + '-hint'}>{dateLong(get(f.k!))}</span> : f.hint && <span class="hint" id={'f-' + f.k + '-hint'}>{f.hint}</span>}</label>)}
        <div class="sec">Liên hệ & dịch vụ</div>
        <label class="field"><span id="f-channel">Khách nhắn qua</span>
          <select aria-labelledby="f-channel" disabled={!edit} value={d.channel.kind} onChange={e => set({ channel: { ...d.channel, kind: (e.target as HTMLSelectElement).value as Wedding['channel']['kind'] } })}>
            {CHANNELS.map(([v, l]) => <option value={v}>{l}</option>)}</select></label>
        <label class="field"><span>Link chat với khách</span>
          <input type="url" disabled={!edit} placeholder="Link hội thoại Messenger / Zalo" value={d.channel.url} onInput={e => set({ channel: { ...d.channel, url: (e.target as HTMLInputElement).value } })} /></label>
        <label class="check full"><input type="checkbox" disabled={!edit || fromCal} checked={d.hasVideo} onChange={e => set({ hasVideo: (e.target as HTMLInputElement).checked })} />Có quay phim (giao thêm video)</label>
        {d.calNote && <div class="full"><div class="sec" style="margin:0 0 4px">Ghi chú trên lịch</div>
          <pre class="small msgbox">{d.calNote}</pre></div>}
        <label class="field full"><span>Ghi chú</span>
          <textarea disabled={!edit} value={d.notes} placeholder="Yêu cầu riêng, lưu ý cho ngày lễ…" onInput={e => set({ notes: (e.target as HTMLTextAreaElement).value })} /></label>
      </div>
      {d.id && <>
        <h2>Lễ khác của cặp này</h2>
        {siblings.length > 0 && <div class="list wrows">{siblings.map(w => <WeddingRow w={w} />)}</div>}
        {edit && <button class="btn" onClick={() => { if (dirty) save(); openWedding.value = { draft: siblingDraft(d) } }}>Thêm lễ khác cho cặp này</button>}
      </>}
      {d.id && edit && !fromCal && <p><button class="btn ghost danger" onClick={() => { if (confirm(`Xoá hồ sơ ${coupleName(d)} (${d.kind} ${dmy(d.date)})? Không khôi phục được.`)) { deleteWedding(d.id); openWedding.value = null; toast('Đã xoá hồ sơ') } }}>Xoá hồ sơ</button></p>}
    </div>
  </Sheet>
}

function ConsultBlock({ w, onDone }: { w: Wedding; onDone: (v: boolean) => void }) {
  const n = daysUntil(w.date)
  if (n < 1) return null // on or after the day there is nothing left to consult
  const due = consultDue(w, leadDays.value)
  const url = channelUrl(w)
  return <div class="card stack" style={due ? 'border-color:var(--accent)' : ''}>
    <div class="row"><div class="grow"><b>{`Còn ${n} ngày tới ${w.kind.toLowerCase()}`}</b>
      <div class="sub">{w.consultDone ? 'Đã tư vấn' : due ? 'Đến lúc hẹn tư vấn' : `Nhắc hẹn tư vấn khi còn ${leadDays.value} ngày`}</div></div></div>
    {!w.consultDone && canEdit() && <div class="row wrap">
      <button class="btn primary sm" onClick={async () => {
        await copyText(consultMessage(w))
        toast(url ? 'Đã chép tin nhắn – dán vào khung chat' : 'Đã chép tin nhắn hẹn tư vấn')
        if (url) window.open(url, '_blank', 'noopener')
      }}><IChat size={18} />Soạn tin hẹn tư vấn</button>
      <button class="btn sm" onClick={e => { const b = e.currentTarget; copyText(consultMessage(w)).then(() => { copied(b); toast('Đã chép tin nhắn') }) }}><ICopy size={18} />Chỉ chép tin</button>
      <button class="btn sm" onClick={() => onDone(true)}>Đã tư vấn</button>
    </div>}
    {w.consultDone && canEdit() && <button class="btn ghost sm" onClick={() => onDone(false)}>Bỏ đánh dấu đã tư vấn</button>}
  </div>
}

/** "Chỉnh sửa ảnh cưới phóng sự…" → "Cưới phóng sự…": the select is narrow on a phone. */
const shortItem = (n: string) => { const t = n.replace(/^chỉnh sửa ảnh\s+/i, ''); return t[0].toUpperCase() + t.slice(1) }

/** Hạn bàn giao: each set's deadline, who edits it (admin assigns) and the delivered mark (anyone who can edit). Saved at once. */
function DeliverBlock({ w, onChange }: { w: Wedding; onChange: (p: Partial<Wedding>) => void }) {
  const cfg = deliverSettings.value
  const people = payConfig.value.people.filter(p => !p.hidden)
  return <div class="card stack deliver">
    <div class="sec m0">Bàn giao</div>
    {deadlines(w, cfg, todayVN()).map(dl => {
      const byKey = dl.kind === 'photo' ? 'photoBy' : 'videoBy', by = w[byKey], k = dl.kind === 'photo' ? 'ảnh' : 'video'
      const state = dl.delivered ? '' : dl.left < 0 ? ' late' : dl.left <= cfg.remindDays ? ' due' : ''
      const mark = (on: boolean) => { setDelivered(w.id, dl.kind, on); const p = { ...w[dl.kind] }; if (on) p.deliveredAt = Date.now(); else delete p.deliveredAt; onChange({ [dl.kind]: p }) }
      const assign = (pid: string) => {
        const p = people.find(x => x.id === pid); const v = p ? { id: p.id, name: p.name } : null
        setAssignee(w.id, dl.kind, v); onChange({ [byKey]: v ?? undefined })
        if (dl.kind === 'photo') syncPhotoEntry(w, p ?? null)
      }
      const entry = dl.kind === 'photo' && by ? entryOfWedding(payEntries.value, w.id) : undefined
      const items = payConfig.value.items.filter(i => !i.hidden)
      return <div class="dl" key={dl.kind}>
        <div><b>Hạn giao {k}: {dl.due.slice(8, 10)}/{dl.due.slice(5, 7)}</b> <span class="sub">· </span><span class={'sub' + state}>{leftText(dl)}</span></div>
        {isAdmin()
          ? <label class="field"><span id={'f-by-' + dl.kind}>{whoLabel(dl.kind as DKind)}</span>
              <select aria-labelledby={'f-by-' + dl.kind} value={by?.id || ''} onChange={e => assign((e.target as HTMLSelectElement).value)}>
                <option value="">Chưa chia</option>
                {people.map(p => <option value={p.id}>{p.name}</option>)}
                {by && !people.some(p => p.id === by.id) && <option value={by.id}>{by.name}</option>}
              </select></label>
          : <div class="small">{whoLabel(dl.kind as DKind)}: {by?.name || 'chưa chia'}</div>}
        {isAdmin() && dl.kind === 'photo' && by && payReady.value && <label class="field"><span id="f-pay-item">Hạng mục chấm công</span>
          <select aria-labelledby="f-pay-item" value={entry ? entry.item : ''} onChange={e => {
            const it = items.find(i => i.name === (e.target as HTMLSelectElement).value), p = payConfig.value.people.find(x => x.id === by.id)
            if (it && p) syncPhotoEntry(w, p, it)
          }}>
            {!entry && <option value="">Chưa chấm công – chọn hạng mục</option>}
            {items.map(i => <option value={i.name}>{shortItem(i.name)}</option>)}
            {entry && !items.some(i => i.name === entry.item) && <option value={entry.item}>{shortItem(entry.item)}</option>}
          </select>
          {entry && <span class="hint">Đã chấm công cho {entry.person} · {money(entry.price)} · tính vào tháng {entry.date.slice(5, 7)}/{entry.date.slice(0, 4)}</span>}</label>}
        {canEdit() && (dl.delivered
          ? <button class="btn sm fit" onClick={() => mark(false)}>Bỏ đánh dấu đã giao</button>
          : <button class="btn sm fit" onClick={() => mark(true)}><ICheck size={16} />Đã giao {k}</button>)}
      </div>
    })}
  </div>
}
