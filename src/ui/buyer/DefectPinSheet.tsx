import { useState } from 'react'
import { ArrowRight, Clock, MapPin } from 'lucide-react'
import type { DefectTicket } from '../../core/types'
import { getTicketSlaStatus } from '../../core/selectors'
import { resolvePhotoSrc } from '../../effects/imageHash'
import { SeverityBadge, SlaBadge, VerificationPill } from './badges'
import { STATUS_LABEL, formatDateTime, formatSlaCountdown } from './format'
import { Sheet } from './Sheet'

interface Props {
  ticket: DefectTicket | null
  effectiveNow: number
  onClose: () => void
  onOpenTicket: (ticketId: string) => void
}

/** Slide-up sheet shown when a floorplan pin is tapped. */
export function DefectPinSheet({ ticket, effectiveNow, onClose, onOpenTicket }: Props) {
  // Keep the last ticket rendered while the sheet animates out.
  const [last, setLast] = useState<DefectTicket | null>(ticket)
  if (ticket && ticket !== last) setLast(ticket)
  const shown = ticket ?? last
  return (
    <Sheet open={ticket !== null} onClose={onClose} title={shown ? shown.title : 'Detail Cacat'}>
      {shown && <PinSheetBody ticket={shown} effectiveNow={effectiveNow} onOpenTicket={onOpenTicket} />}
    </Sheet>
  )
}

function PinSheetBody({ ticket, effectiveNow, onOpenTicket }: { ticket: DefectTicket; effectiveNow: number; onOpenTicket: (id: string) => void }) {
  const sla = getTicketSlaStatus(ticket, effectiveNow)
  return (
    <div className="flex flex-col gap-4 pb-1">
      <div className="relative overflow-hidden rounded-xl" style={{ boxShadow: 'inset 0 0 0 1px rgba(15,23,42,0.08)' }}>
        <img
          src={resolvePhotoSrc(ticket.beforePhoto.photoUrl)}
          alt={`Foto bukti ${ticket.id}: ${ticket.title}`}
          width={640}
          height={480}
          className="aspect-[4/3] w-full object-cover"
        />
        <span className="glass-ultra-thin absolute bottom-2 left-2 rounded-full px-2.5 py-1 font-mono text-[12px] font-semibold text-ink-primary tabular-nums">
          {formatDateTime(ticket.beforePhoto.capturedAt)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[14px] font-bold text-ink-primary">{ticket.id}</span>
        <SeverityBadge severity={ticket.severity} />
        <SlaBadge status={sla} />
      </div>

      <dl className="grid grid-cols-2 gap-3 text-[14px]">
        <div className="rounded-2xl bg-slate-900/[0.05] p-3">
          <dt className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-secondary">
            <Clock size={14} aria-hidden />
            Hitung mundur SLA
          </dt>
          <dd className="mt-1 text-[16px] font-bold text-ink-primary tabular-nums">{formatSlaCountdown(ticket, effectiveNow)}</dd>
        </div>
        <div className="rounded-2xl bg-slate-900/[0.05] p-3">
          <dt className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-secondary">
            <MapPin size={14} aria-hidden />
            Lokasi
          </dt>
          <dd className="mt-1 text-[16px] font-bold text-ink-primary">{ticket.room}</dd>
        </div>
      </dl>

      <p className="text-[14px] leading-relaxed text-ink-secondary">{ticket.description}</p>
      <p className="text-[13px] font-semibold text-ink-primary">{`Status: ${STATUS_LABEL[ticket.status]}`}</p>

      {ticket.beforePhoto.verification.status === 'DUPLICATE_SUSPECTED' && (
        <div>
          <VerificationPill verification={ticket.beforePhoto.verification} />
        </div>
      )}

      <button
        type="button"
        data-autofocus
        onClick={() => onOpenTicket(ticket.id)}
        className="btn-swift-primary flex min-h-12 w-full items-center justify-center gap-2 text-[16px] font-bold"
      >
        Lihat Detail Tiket
        <ArrowRight size={18} aria-hidden />
      </button>
    </div>
  )
}
