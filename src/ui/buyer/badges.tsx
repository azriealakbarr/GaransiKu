import { useEffect, useState } from 'react'
import { AlertTriangle, ShieldCheck } from 'lucide-react'
import type { DefectSeverity, PhotoVerification, SlaStatus } from '../../core/types'
import { SEVERITY_LABEL, SEVERITY_STYLE, SLA_LABEL, SLA_STYLE } from './format'

const BADGE = 'inline-flex min-h-6 items-center gap-1 rounded-[2px] border px-2 py-0.5 text-[12px] leading-tight font-bold tabular-nums whitespace-nowrap'

export function SeverityBadge({ severity }: { severity: DefectSeverity }) {
  const s = SEVERITY_STYLE[severity]
  return (
    <span className={BADGE} style={{ color: s.text, background: s.fill, borderColor: s.border }}>
      {SEVERITY_LABEL[severity]}
    </span>
  )
}

export function SlaBadge({ status, detail }: { status: SlaStatus; detail?: string }) {
  const s = SLA_STYLE[status]
  return (
    <span className={BADGE} style={{ color: s.text, background: s.fill, borderColor: s.border }}>
      {detail ? `${SLA_LABEL[status]}: ${detail}` : SLA_LABEL[status]}
    </span>
  )
}

/** Photo verification stamp: `Foto Asli` or the duplicate similarity warning. */
export function VerificationPill({ verification }: { verification: PhotoVerification }) {
  if (verification.status === 'DUPLICATE_SUSPECTED') {
    return (
      <span
        className="hatch-red inline-flex items-start gap-1.5 rounded-[2px] px-3 py-2 text-[13px] leading-snug font-bold tabular-nums"
        style={{ color: '#970611', backgroundColor: '#FFF1F1', border: '1.5px solid #E30613' }}
      >
        <AlertTriangle size={16} className="mt-px shrink-0" aria-hidden />
        <span>{`Kemiripan ${verification.similarityPct}% dengan ${verification.matchedTicketId ?? 'tiket lain'}`}</span>
      </span>
    )
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-[2px] px-3 py-1.5 text-[13px] font-bold"
      style={{ color: '#0047D1', background: '#FFFFFF', border: '1.5px solid #0057FF' }}
    >
      <ShieldCheck size={16} aria-hidden />
      Foto Asli
      <span className="font-semibold">Terverifikasi</span>
    </span>
  )
}

/** Tracks the `prefers-reduced-motion` media query. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  return reduced
}
