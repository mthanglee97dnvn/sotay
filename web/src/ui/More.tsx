import { useEffect } from 'preact/hooks'
import { moreSub, type MoreSub } from './moreSub'
import { PayrollSettings } from './PayrollSettings'
import { isAdmin, canEdit, me, signOut, leadDays, setLeadDays, orgDoc, setFramevisCal, deliverSettings, setDeliverDays } from '../data/org'
import { DEFAULT_FRAMEVIS_CAL } from '../data/calsync'
import { visibleWeddings } from '../data/weddings'
import { tasks } from '../data/tasks'
import { Members } from './Members'
import { Hidden, hiddenWeddings } from './Hidden'
import { gcalOn, gcalStatus, enableGcal } from '../data/gcal'
import { summarize } from '../domain/summary'
import { go } from './Shell'
import type { ComponentChildren } from 'preact'
import { themeChoice, setTheme, type ThemeChoice } from '../theme'


export function More({ importer }: { importer?: ComponentChildren }) {
  // Shared so the Chấm công tab can open its settings here; back to the menu whenever Thêm closes.
  const sub = moreSub.value, setSub = (v: MoreSub) => (moreSub.value = v)
  useEffect(() => () => { moreSub.value = 'menu' }, [])
  const m = me.value
  const back = (title: string, body: ComponentChildren) => <main class="page"><button class="btn ghost sm" onClick={() => setSub('menu')}>‹ Thêm</button><h1>{title}</h1>{body}</main>
  if (sub === 'members') return back('Thành viên', <Members />)
  if (sub === 'summary') return back('Tóm tắt', <Summary />)
  if (sub === 'import') return back('Nhập dữ liệu cũ', importer)
  if (sub === 'hidden') return back('Đã ẩn', <Hidden />)
  if (sub === 'payroll' && isAdmin()) return back('Chấm công', <PayrollSettings />)
  const nHidden = hiddenWeddings.value.length
  return <main class="page">
    <h1>Thêm</h1>
    <p class="kicker">Cài đặt &amp; tóm tắt</p>
    {isAdmin() && <div class="list">
      <button class="item" onClick={() => setSub('summary')}><div class="grow"><div class="title">Tóm tắt</div><div class="sub">Số lễ theo tháng, tư vấn, việc chưa xong</div></div></button>
      <button class="item" onClick={() => setSub('members')}><div class="grow"><div class="title">Thành viên</div><div class="sub">Thêm Gmail, cấp quyền sửa hoặc chỉ xem</div></div></button>
      <button class="item" onClick={() => setSub('payroll')}><div class="grow"><div class="title">Chấm công</div><div class="sub">Người edit và bảng giá chỉnh sửa</div></div></button>
      {importer && <button class="item" onClick={() => setSub('import')}><div class="grow"><div class="title">Nhập dữ liệu cũ</div><div class="sub">Từ file .json xuất ở bản Sổ Tay trước</div></div></button>}
    </div>}
    {canEdit() && nHidden > 0 && <div class="list">
      <button class="item" onClick={() => setSub('hidden')}><div class="grow"><div class="title">Đã ẩn</div><div class="sub">Lịch đã ẩn khỏi Sổ Tay: hiện lại hoặc xoá hẳn</div></div><span class="count">{nHidden}</span></button>
    </div>}
    {isAdmin() && <>
      <h2>Hẹn tư vấn</h2>
      <label class="card row"><span class="grow">Nhắc hẹn tư vấn trước ngày lễ</span>
        <input class="numinput" type="number" min={1} max={180} value={leadDays.value}
          onChange={e => setLeadDays(Number((e.target as HTMLInputElement).value) || 45)} aria-label="Số ngày" /> ngày</label>
    </>}
    {isAdmin() && <>
      <h2>Hạn bàn giao</h2>
      <div class="card stack">
        {([['deliverPhotoDays', 'Giao ảnh sau ngày lễ', deliverSettings.value.photoDays], ['deliverVideoDays', 'Giao video sau ngày lễ', deliverSettings.value.videoDays], ['deliverRemindDays', 'Nhắc trước hạn', deliverSettings.value.remindDays]] as const).map(([k, l, v]) =>
          <label class="row"><span class="grow">{l}</span>
            <input class="numinput" type="number" min={1} max={k === 'deliverRemindDays' ? 28 : 90} value={v} aria-label={l}
              onChange={e => { const n = Number((e.target as HTMLInputElement).value); if (n > 0) setDeliverDays(k, n) }} /> ngày</label>)}
        <p class="small muted m0">Mỗi sáng Sổ Tay gửi mail nhắc cho anh và người được chia, và ghi hạn vào Google Lịch.</p>
      </div>
    </>}
    {isAdmin() && <>
      <h2>Đồng bộ lịch Google</h2>
      <div class="card stack">
        <p class="small m0">Sổ Tay đọc lịch Framevis và lịch chính của bạn để tạo hồ sơ lễ.</p>
        <details class="adv"><summary>Nâng cao: mã lịch Framevis</summary>
          <label class="field"><span>Mã lịch Framevis</span>
            <input type="text" value={(o => (o && o !== 'loading' && o.framevisCalId) || DEFAULT_FRAMEVIS_CAL)(orgDoc.value)}
              onChange={e => setFramevisCal((e.target as HTMLInputElement).value)} />
            <span class="hint">Chỉ đổi khi Framevis đổi lịch.</span></label>
        </details>
      </div>
    </>}
    <h2>Nhắc trên Google Lịch</h2>
    <div class="card stack">
      <label class="check"><input type="checkbox" checked={gcalOn.value} onChange={e => enableGcal((e.target as HTMLInputElement).checked)} />Đưa việc của tôi lên Google Lịch để điện thoại nhắc cả khi đóng app</label>
      <p class="muted small m0">{gcalStatus.value || 'Chỉ xin quyền tạo và sửa sự kiện nhắc việc. Lần đầu Google sẽ hỏi cấp quyền.'}</p>
    </div>
    <h2>Giao diện</h2>
    <div class="card themepick" role="radiogroup" aria-label="Giao diện">
      {([['auto', 'Tự động', 'Theo cài đặt sáng/tối của máy'], ['light', 'Sáng', ''], ['dark', 'Tối', '']] as [ThemeChoice, string, string][]).map(([v, l, h]) =>
        <label class="check"><input type="radio" name="theme" value={v} checked={themeChoice.value === v} onChange={() => setTheme(v)} /><span>{l}{h && <span class="muted small"> · {h}</span>}</span></label>)}
    </div>
    <h2>Tài khoản</h2>
    <div class="card row"><div class="grow small">{m && m !== 'loading' ? m.email : ''}</div><button class="btn sm" onClick={signOut}>Đăng xuất</button></div>
  </main>
}

function Summary() {
  const s = summarize(visibleWeddings.value, tasks.value, leadDays.value)
  const max = Math.max(1, ...s.byMonth.map(x => x.count))
  const stat = (n: number, label: string, onClick: () => void) =>
    <button class="card" style="text-align:left;cursor:pointer" onClick={onClick}><b style="font:700 var(--fs-3xl)/1 var(--display)">{n}</b><div class="sub">{label}</div></button>
  return <div class="stack">
    <div class="grid2" style="grid-template-columns:1fr 1fr">
      {stat(s.consultDue, 'cần hẹn tư vấn', () => go('upcoming'))}
      {stat(s.openTasks, 'việc chưa xong (cả nhóm)', () => go('tasks'))}
    </div>
    <h2>Số lễ 6 tháng tới</h2>
    <div class="card stack">
      {s.byMonth.map(x => <div class="row">
        <span style="width:68px" class="small">{x.month}</span>
        <div class="grow" style="background:var(--chip);border-radius:var(--r-pill);height:12px;overflow:hidden"><div style={`width:${(x.count / max) * 100}%;height:100%;background:var(--accent);border-radius:var(--r-pill)`} /></div>
        <b style="width:28px;text-align:right">{x.count}</b>
      </div>)}
    </div>
  </div>
}
