import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { DefectTicket, PhotoEvidence } from '../../core/types'
import { similarityPct } from '../../core/verification'
import { resolvePhotoSrc } from '../../effects/imageHash'
import { BeforeAfterSlider } from './BeforeAfterSlider'
import { formatShortDateTime } from './format'
import { Sheet } from './Sheet'

interface Props {
  ticket: DefectTicket | null
  allTickets: readonly DefectTicket[]
  onClose: () => void
}

function flaggedPhoto(ticket: DefectTicket): PhotoEvidence {
  if (ticket.beforePhoto.verification.status === 'DUPLICATE_SUSPECTED') return ticket.beforePhoto
  return ticket.afterPhoto ?? ticket.beforePhoto
}

/** Side by side slider between the flagged photo and the earlier ticket photo it resembles. */
export function DuplicateCompareModal({ ticket, allTickets, onClose }: Props) {
  const [last, setLast] = useState<DefectTicket | null>(ticket)
  if (ticket && ticket !== last) setLast(ticket)
  const shown = ticket ?? last

  return (
    <Sheet open={ticket !== null} onClose={onClose} variant="modal" title="Bandingkan Foto">
      {shown && <Body ticket={shown} allTickets={allTickets} onClose={onClose} />}
    </Sheet>
  )
}

function Body({ ticket, allTickets, onClose }: { ticket: DefectTicket; allTickets: readonly DefectTicket[]; onClose: () => void }) {
  const photo = flaggedPhoto(ticket)
  const v = photo.verification
  const matched = v.matchedTicketId ? allTickets.find((t) => t.id === v.matchedTicketId) : undefined
  let matchedPhoto: PhotoEvidence | null = null
  if (matched) {
    matchedPhoto = matched.beforePhoto
    if (matched.afterPhoto && similarityPct(photo.hash64, matched.afterPhoto.hash64) > similarityPct(photo.hash64, matched.beforePhoto.hash64)) {
      matchedPhoto = matched.afterPhoto
    }
  }

  return (
    <div className="flex flex-col gap-3 pb-1">
      <div
        className="flex items-start gap-2 rounded-2xl p-3 text-[14px] leading-snug font-bold tabular-nums"
        style={{ color: '#C81E3A', background: 'rgba(255, 45, 85, 0.12)', border: '1px solid rgba(255, 45, 85, 0.30)' }}
      >
        <AlertTriangle size={18} className="mt-px shrink-0" aria-hidden />
        <span>{`Terindikasi Kemiripan ${v.similarityPct}% dengan Tiket ${v.matchedTicketId ?? '-'}`}</span>
      </div>

      {matched && matchedPhoto ? (
        <BeforeAfterSlider
          leftSrc={resolvePhotoSrc(photo.photoUrl)}
          rightSrc={resolvePhotoSrc(matchedPhoto.photoUrl)}
          leftLabel={ticket.id}
          rightLabel={matched.id}
          leftTime={formatShortDateTime(photo.capturedAt)}
          rightTime={formatShortDateTime(matchedPhoto.capturedAt)}
          leftAlt={`Foto laporan ${ticket.id}`}
          rightAlt={`Foto tiket pembanding ${matched.id}`}
          ariaLabel={`Geser untuk membandingkan foto ${ticket.id} dengan ${matched.id}`}
        />
      ) : (
        <p className="rounded-2xl bg-slate-900/[0.05] p-3 text-[14px] text-ink-secondary">
          Foto tiket pembanding tidak tersedia di perangkat ini.
        </p>
      )}

      <p className="text-[13px] leading-relaxed text-ink-secondary">
        Geser pembatas untuk melihat kedua foto. Kemiripan visual adalah sinyal untuk diperiksa, bukan putusan. Developer dan BTN akan memverifikasi bukti ini.
      </p>
      <button type="button" data-autofocus onClick={onClose} className="btn-swift-primary min-h-12 w-full text-[16px] font-bold">
        Mengerti
      </button>
    </div>
  )
}
