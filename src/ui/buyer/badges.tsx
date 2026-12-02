import { useEffect, useState } from 'react'
import { AlertTriangle, Stamp } from 'lucide-react'
import type { DefectSeverity, PhotoVerification, SlaStatus } from '../../core/types'
import { SEVERITY_LABEL, SEVERITY_STYLE, SLA_LABEL, SLA_STYLE } from './format'

const STAMP_BASE =
  'inline-flex min-h-6 items-center gap-1 rounded-[3px] border-[1.5px] px-2 py-0.5 font-mono text-[11px] leading-tight font-extrabold tracking-wide uppercase tabular-nums whitespace-nowrap'

/** Boxed marker/rubber-stamp severity badge (`KRITIS (P1)`, `MAYOR (P2)`, `MINOR (P3)`). */
export function SeverityBadge({ severity }: { severity: DefectSeverity }) {
  const s = SEVERITY_STYLE[severity]
  return (
    <span
      className={STAMP_BASE}
      style={{ color: s.text, background: s.fill, borderColor: s.solid }}
    >
      {SEVERITY_LABEL[severity]}
    </span>
  )
}

/** Stamped SLA status tag. */
export function SlaBadge({ status, detail }: { status: SlaStatus; detail?: string }) {
  const s = SLA_STYLE[status]
  return (
    <span
      className={STAMP_BASE}
      style={{ color: s.text, background: s.fill, borderColor: s.text }}
    >
      {detail ? `${SLA_LABEL[status]} • ${detail}` : SLA_LABEL[status]}
    </span>
  )
}

/** Rubber-stamp authenticity seal: `CAP SAH: FOTO ASLI` or duplicate warning stamp. */
export function VerificationPill({ verification }: { verification: PhotoVerification }) {
  if (verification.status === 'DUPLICATE_SUSPECTED') {
    return (
      <span
        className="inline-flex items-start gap-1.5 rounded-[3px] border-2 border-[#B91C1C] bg-[#FEE2E2] px-2.5 py-1.5 font-mono text-[12px] leading-snug font-extrabold text-[#991B1B] uppercase tabular-nums"
        style={{ transform: 'rotate(-0.6deg)' }}
      >
        <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />
        <span>{`STEMPEL PERINGATAN: MIRIP ${verification.similarityPct}% DGN ${verification.matchedTicketId ?? 'ARSIP'}`}</span>
      </span>
    )
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-[3px] border-2 border-[#0F5D4E] bg-[#E6F4F1] px-2.5 py-1 font-mono text-[11px] font-extrabold tracking-wider text-[#0F5D4E] uppercase"
      style={{ transform: 'rotate(-0.8deg)' }}
    >
      <Stamp size={14} aria-hidden />
      <span>CAP SAH • BUKTI FOTO ASLI</span>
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
