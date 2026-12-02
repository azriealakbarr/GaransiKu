import { useEffect, useState } from 'react'
import { AlertTriangle, Check, ChevronRight, Clock, WifiOff } from 'lucide-react'
import type { AppEvent, AppState, DefectTicket } from '../../core/types'
import { getTicketSlaStatus, hasDuplicateFlag } from '../../core/selectors'
import { resolvePhotoSrc } from '../../effects/imageHash'
import type { ToastDraft } from '../shell/notifications'
import { BeforeAfterSlider } from './BeforeAfterSlider'
import { SeverityBadge, SlaBadge, useReducedMotion } from './badges'
import { DuplicateCompareModal } from './DuplicateCompareModal'
import {
  TIMELINE_STEPS,
  formatDateTime,
  formatShortDateTime,
  formatSlaCountdown,
  timelineIndex,
} from './format'
import { Sheet } from './Sheet'

interface Props {
  state: AppState
  effectiveNow: number
  onEvent: (event: AppEvent) => AppState
  onToast: (toast: ToastDraft) => void
  /** Set by the pin sheet to open and scroll to a ticket. `nonce` makes repeated requests distinct. */
  focus: { id: string; nonce: number } | null
}

const REJECT_PRESETS = ['Rembesan masih terlihat', 'Perbaikan belum rapi', 'Area belum kering', 'Masalah muncul kembali']

function rowDomId(id: string): string {
  return `tiket-${id.replace(/[^A-Za-z0-9]/g, '')}`
}

export function TicketTimeline({ state, effectiveNow, onEvent, onToast, focus }: Props) {
  const reducedMotion = useReducedMotion()
  const tickets = state.tickets
    .filter((t) => t.sipetrukId === state.activeSipetrukId)
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
  const queued = state.offlineQueue.filter((q) => q.sipetrukId === state.activeSipetrukId)

  const [expandedId, setExpandedId] = useState<string | null>(
    () => tickets.find((t) => t.status === 'AWAITING_BUYER_CONFIRMATION')?.id ?? null,
  )
  const [compareId, setCompareId] = useState<string | null>(null)
  const [rejectId, setRejectId] = useState<string | null>(null)

  useEffect(() => {
    if (!focus) return
    setExpandedId(focus.id)
    const frame = requestAnimationFrame(() => {
      document.getElementById(rowDomId(focus.id))?.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [focus, reducedMotion])

  const compareTicket = tickets.find((t) => t.id === compareId) ?? null
  const rejectTicket = tickets.find((t) => t.id === rejectId) ?? null

  const confirm = (t: DefectTicket) => {
    onEvent({ type: 'BUYER_CONFIRM_RESOLVE', ticketId: t.id })
  }

  const reject = (t: DefectTicket, reason: string) => {
    const next = onEvent({ type: 'BUYER_REJECT_REPAIR', ticketId: t.id, reason })
    const updated = next.tickets.find((x) => x.id === t.id)
    if (updated && updated.status === 'REOPENED') {
      onToast({ text: `Diajukan ulang \u2022 ${t.id}, batas SLA awal tetap berlaku`, tone: 'info' })
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {queued.length > 0 && (
        <section aria-label="Antrean offline" className="card-swift overflow-hidden">
          <h2 className="flex items-center gap-2 px-4 pt-3.5 pb-2 text-[15px] font-bold text-ink-primary">
            <WifiOff size={16} aria-hidden />
            <span className="tabular-nums">{`Antrean Offline (${queued.length})`}</span>
          </h2>
          <ul>
            {queued.map((q) => (
              <li key={q.queueId} className="relative flex items-center gap-3 px-4 py-3">
                <span aria-hidden className="absolute top-0 right-0 left-4 h-px bg-slate-900/10" />
                <img src={resolvePhotoSrc(q.photo.photoUrl)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold">{q.draft.title ?? q.draft.category}</p>
                  <p className="text-[12px] text-ink-secondary tabular-nums">{`${q.draft.room} \u2022 foto diambil ${formatShortDateTime(q.capturedAt)}`}</p>
                </div>
                <span className="shrink-0 rounded-[2px] px-2.5 py-0.5 text-[12px] font-bold" style={{ color: '#970611', background: '#FFF1F1', border: '1.5px solid #E30613' }}>
                  Menunggu sinyal
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tickets.length === 0 ? (
        <section className="card-swift p-6 text-center">
          <p className="text-[16px] font-bold">Belum ada tiket untuk unit ini</p>
          <p className="mt-1 text-[14px] text-ink-secondary">Laporkan cacat melalui tab Lapor. Tiket akan muncul di sini beserta batas waktu SLA-nya.</p>
        </section>
      ) : (
        <section aria-label="Daftar tiket unit" className="card-swift overflow-hidden">
          <ul>
            {tickets.map((t, i) => (
              <TicketRow
                key={t.id}
                ticket={t}
                first={i === 0}
                effectiveNow={effectiveNow}
                expanded={expandedId === t.id}
                onToggle={() => setExpandedId((cur) => (cur === t.id ? null : t.id))}
                onCompare={() => setCompareId(t.id)}
                onConfirm={() => confirm(t)}
                onReject={() => setRejectId(t.id)}
              />
            ))}
          </ul>
        </section>
      )}

      <DuplicateCompareModal ticket={compareTicket} allTickets={state.tickets} onClose={() => setCompareId(null)} />
      <RejectSheet
        ticket={rejectTicket}
        onClose={() => setRejectId(null)}
        onSubmit={(reason) => {
          if (rejectTicket) reject(rejectTicket, reason)
          setRejectId(null)
        }}
      />
    </div>
  )
}

interface RowProps {
  ticket: DefectTicket
  first: boolean
  effectiveNow: number
  expanded: boolean
  onToggle: () => void
  onCompare: () => void
  onConfirm: () => void
  onReject: () => void
}

function TicketRow({ ticket: t, first, effectiveNow, expanded, onToggle, onCompare, onConfirm, onReject }: RowProps) {
  const sla = getTicketSlaStatus(t, effectiveNow)
  const flagged = hasDuplicateFlag(t)
  const photo = t.beforePhoto.verification.status === 'DUPLICATE_SUSPECTED' ? t.beforePhoto : (t.afterPhoto ?? t.beforePhoto)
  const panelId = `${rowDomId(t.id)}-panel`

  return (
    <li id={rowDomId(t.id)} className="relative scroll-mt-28">
      {!first && <span aria-hidden className="absolute top-0 right-0 left-4 h-px bg-slate-900/10" />}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={panelId}
        className="pressable flex min-h-[76px] w-full items-center gap-3 px-4 py-3 text-left"
      >
        <img
          src={resolvePhotoSrc(t.beforePhoto.photoUrl)}
          alt=""
          width={48}
          height={48}
          className="h-12 w-12 shrink-0 rounded-xl object-cover"
          style={{ boxShadow: 'inset 0 0 0 1px #C6D3F2' }}
        />
        <span className="min-w-0 flex-1">
          <span className="block font-mono text-[12px] font-bold text-ink-secondary">{t.id}</span>
          <span className="mt-0.5 block text-[15px] leading-snug font-semibold text-ink-primary">{t.title}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <SeverityBadge severity={t.severity} />
            <SlaBadge status={sla} detail={t.status === 'RESOLVED' ? undefined : formatSlaCountdown(t, effectiveNow)} />
          </span>
        </span>
        <ChevronRight
          size={20}
          aria-hidden
          className="shrink-0 text-ink-secondary"
          style={{ transform: expanded ? 'rotate(90deg)' : 'none', transition: 'transform 320ms var(--ease-spring)' }}
        />
      </button>

      {flagged && (
        <div
          className="mx-4 mb-3 flex flex-wrap items-center gap-2 rounded-2xl p-3"
          style={{ background: '#FFF1F1', border: '1.5px solid #E30613' }}
        >
          <p className="flex min-w-0 flex-1 items-start gap-1.5 text-[13px] leading-snug font-bold tabular-nums" style={{ color: '#BC0510' }}>
            <AlertTriangle size={16} className="mt-px shrink-0" aria-hidden />
            <span>{`Kemiripan ${photo.verification.similarityPct}% dengan Tiket ${photo.verification.matchedTicketId ?? '-'}`}</span>
          </p>
          <button
            type="button"
            onClick={onCompare}
            className="pressable min-h-11 shrink-0 rounded-[4px] px-3.5 text-[14px] font-bold"
            style={{ background: '#FFF1F1', border: '1.5px solid #E30613', color: '#BC0510' }}
          >
            Bandingkan Foto
          </button>
        </div>
      )}

      {expanded && (
        <div id={panelId} className="buyer-fade-up flex flex-col gap-4 px-4 pb-4">
          <StatusTimeline ticket={t} />
          {t.status === 'AWAITING_BUYER_CONFIRMATION' && t.afterPhoto && (
            <ComparisonCard ticket={t} onConfirm={onConfirm} onReject={onReject} />
          )}
        </div>
      )}
    </li>
  )
}

function StatusTimeline({ ticket: t }: { ticket: DefectTicket }) {
  const current = timelineIndex(t.status)
  const details: Array<string | null> = [
    formatDateTime(t.createdAt),
    t.assigneeName ? `Teknisi: ${t.assigneeName}` : current >= 1 ? null : 'Menunggu penugasan tukang',
    t.afterPhoto ? formatDateTime(t.afterPhoto.capturedAt) : 'Belum ada bukti perbaikan',
    t.resolvedAt !== null ? formatDateTime(t.resolvedAt) : 'Belum ditutup',
  ]

  return (
    <div>
      <h3 className="sr-only">{`Status tiket ${t.id}`}</h3>
      <ol className="flex flex-col">
        {TIMELINE_STEPS.map((label, i) => {
          const done = t.status === 'RESOLVED' ? true : i < current
          const isCurrent = t.status !== 'RESOLVED' && i === current
          const last = i === TIMELINE_STEPS.length - 1
          const stepLabel = i === 0 && t.status === 'REOPENED' ? 'Diajukan Ulang' : label
          return (
            <li key={label} aria-current={isCurrent ? 'step' : undefined} className="relative flex gap-3 pb-4 last:pb-0">
              {!last && (
                <span
                  aria-hidden
                  className="absolute top-7 bottom-0 left-[11px] w-0.5"
                  style={{ background: i < current || t.status === 'RESOLVED' ? '#0057FF' : '#BFCBE6' }}
                />
              )}
              <span
                aria-hidden
                className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px]"
                style={{
                  background: done ? '#0047D1' : isCurrent ? '#FFFFFF' : '#FFFFFF',
                  border: done ? 'none' : isCurrent ? '3px solid #0057FF' : '2px solid #8B9BC2',
                  color: '#FFFFFF',
                }}
              >
                {done && <Check size={14} strokeWidth={3.4} />}
              </span>
              <div className="min-w-0 pt-px">
                <p className={`text-[14px] leading-tight ${done || isCurrent ? 'font-bold text-ink-primary' : 'font-semibold text-ink-secondary'}`}>
                  {stepLabel}
                  <span className="sr-only">{done ? ', selesai' : isCurrent ? ', tahap saat ini' : ', belum'}</span>
                </p>
                {details[i] && (
                  <p className="mt-0.5 font-mono text-[12px] text-ink-secondary tabular-nums">{details[i]}</p>
                )}
              </div>
            </li>
          )
        })}
      </ol>

      {t.status === 'REOPENED' && (
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-slate-900/[0.05] p-3 text-[13px] leading-snug text-ink-primary">
          <Clock size={15} className="mt-px shrink-0" aria-hidden />
          <span>{`Diajukan ulang ${t.reopenCount} kali${t.rejectReason ? `. Alasan: ${t.rejectReason}` : ''}. Batas SLA awal tidak di-reset.`}</span>
        </p>
      )}
    </div>
  )
}

function ComparisonCard({ ticket: t, onConfirm, onReject }: { ticket: DefectTicket; onConfirm: () => void; onReject: () => void }) {
  if (!t.afterPhoto) return null
  return (
    <section aria-label={`Perbandingan sebelum dan sesudah ${t.id}`} className="rounded-2xl bg-slate-900/[0.04] p-3">
      <h3 className="text-[15px] font-bold text-ink-primary">Verifikasi Perbaikan</h3>
      <p className="mt-0.5 mb-2.5 text-[13px] text-ink-secondary">Geser untuk membandingkan foto laporan Anda dengan bukti perbaikan developer.</p>
      <BeforeAfterSlider
        leftSrc={resolvePhotoSrc(t.beforePhoto.photoUrl)}
        rightSrc={resolvePhotoSrc(t.afterPhoto.photoUrl)}
        leftLabel="Sebelum"
        rightLabel="Sesudah"
        leftTime={formatShortDateTime(t.beforePhoto.capturedAt)}
        rightTime={formatShortDateTime(t.afterPhoto.capturedAt)}
        leftAlt={`Foto sebelum perbaikan ${t.id}`}
        rightAlt={`Foto sesudah perbaikan ${t.id}`}
        ariaLabel={`Geser untuk membandingkan foto sebelum dan sesudah ${t.id}`}
      />
      {t.repairNote && <p className="mt-2.5 text-[13px] leading-snug text-ink-primary">{`Catatan developer: ${t.repairNote}`}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onReject}
          className="pressable min-h-12 rounded-[4px] px-2 text-[15px] font-bold"
          style={{ background: '#FFF1F1', border: '1.5px solid #E30613', color: '#BC0510' }}
        >
          Ajukan Ulang
        </button>
        <button type="button" onClick={onConfirm} className="btn-swift-primary min-h-12 px-2 text-[15px] font-bold">
          Terima &amp; Tutup
        </button>
      </div>
    </section>
  )
}

function RejectSheet({ ticket, onClose, onSubmit }: { ticket: DefectTicket | null; onClose: () => void; onSubmit: (reason: string) => void }) {
  const [reason, setReason] = useState('')
  const [open, setOpen] = useState(false)
  // Reset the draft each time the sheet opens.
  if ((ticket !== null) !== open) {
    setOpen(ticket !== null)
    if (ticket !== null) setReason('')
  }
  const trimmed = reason.trim()

  return (
    <Sheet open={ticket !== null} onClose={onClose} title="Ajukan Ulang Perbaikan">
      <form
        className="flex flex-col gap-3 pb-1"
        onSubmit={(e) => {
          e.preventDefault()
          if (trimmed) onSubmit(trimmed)
        }}
      >
        <p className="text-[14px] leading-relaxed text-ink-secondary">
          {`Jelaskan bagian yang belum tuntas${ticket ? ` pada ${ticket.id}` : ''}. Batas SLA awal tetap berlaku dan tiket kembali ke antrean developer.`}
        </p>
        <div role="group" aria-label="Alasan cepat" className="flex flex-wrap gap-2">
          {REJECT_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={reason === p}
              onClick={() => setReason(p)}
              className={`pressable min-h-11 rounded-[2px] px-3.5 text-[14px] font-semibold ${reason === p ? 'btn-swift-primary' : 'btn-swift-tinted'}`}
            >
              {p}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-primary">
          Alasan pengajuan ulang
          <textarea
            data-autofocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={240}
            placeholder="Contoh: dinding masih lembap di sisi kiri"
            className="rounded-xl border border-slate-900/15 bg-white px-3 py-2.5 text-[16px] font-normal text-ink-primary placeholder:text-slate-500"
          />
        </label>
        <button
          type="submit"
          disabled={!trimmed}
          className="btn-swift-primary min-h-12 w-full text-[16px] font-bold"
        >
          Kirim Pengajuan Ulang
        </button>
      </form>
    </Sheet>
  )
}
