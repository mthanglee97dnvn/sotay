import { contractPdf, pdfName } from './contractPdf'
import type { ContractDoc } from '../domain/contractSign'

/** Builds the signed PDF and hands it over: share sheet on phones, a download on computers. */
export async function savePdf(d: ContractDoc, code: string) {
  const name = pdfName(d)
  const blob = new Blob([(await contractPdf(d, code)).slice().buffer as ArrayBuffer], { type: 'application/pdf' })
  const file = new File([blob], name, { type: blob.type })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) return void await navigator.share({ files: [file], title: name }).catch(() => {})
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
