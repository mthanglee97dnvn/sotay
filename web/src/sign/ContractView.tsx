import { contractBlocks } from '../domain/contractBlocks'
import { STUDIO } from '../domain/contract'
import type { Frozen } from '../domain/contractSign'

/** The contract on a sheet of paper, same words and order as the PDF. */
export function ContractView({ f, studioSig, clientSig, clientName }: { f: Frozen; studioSig: string; clientSig?: string | null; clientName?: string }) {
  return (
    <article class="hd-paper" lang="vi" aria-label="Nội dung hợp đồng">
      {contractBlocks(f.c, f.t).map(b => {
        switch (b.k) {
          case 'head': return <header class="hd-head">
            <div class="hd-top"><b><i>{STUDIO.name}</i></b><span><b>Cộng Hòa Xã Hội Chủ Nghĩa Việt Nam</b><b>Độc lập - Tự do - Hạnh phúc</b><b>--o0o--</b></span></div>
            <h2>HỢP ĐỒNG CHỤP ẢNH</h2><p class="hd-date"><i>{b.date}</i></p></header>
          case 'h': return <h3 style={{ marginTop: `${b.before}px` }}>{b.text}</h3>
          case 'field': return <p class="hd-field"><span>{b.label}</span><span aria-hidden="true">:</span><span>{b.bold ? <b>{b.value}</b> : b.value}</span></p>
          case 'p': return <p style={{ marginTop: `${b.before}px` }}>{b.runs.map(([t, bold]) => bold ? <b>{t}</b> : t)}</p>
          case 'when': return <p class="hd-dash">{b.text}</p>
          case 'item': return <p class="hd-dash sheet-item">{b.text}</p>
          case 'dash': return <p class="hd-dash">{b.text}</p>
          case 'gap': return null
          case 'break': return <hr class="hd-break" aria-hidden="true" />
          case 'table': return <table class="hd-table"><thead><tr><th>Tên Dịch vụ</th><th>Thành tiền</th></tr></thead>
            <tbody>{b.rows.map(([a, c]) => <tr><td>{a}</td><td>{c}</td></tr>)}<tr><th>Tổng tiền</th><th>{b.total}</th></tr></tbody></table>
        }
      })}
      <div class="hd-signs">
        <div><b>ĐẠI DIỆN STUDIO</b><img src={studioSig} alt="Chữ ký của studio" /><b>{STUDIO.bank.holder}</b></div>
        <div><b>KHÁCH HÀNG</b>{clientSig ? <img src={clientSig} alt="Chữ ký của bạn" /> : <span class="hd-empty">Chữ ký của bạn</span>}<b>{clientName || ' '}</b></div>
      </div>
    </article>
  )
}
