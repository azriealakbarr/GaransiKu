import { Copy } from 'lucide-react'
import { DAY_MS } from '../../core/types'
import type { AppState, Role } from '../../core/types'
import {
  getActiveUnit,
  getBtnEarlyWarnings,
  getDeveloperScorecards,
  getEffectiveNow,
  getTicketSlaStatus,
  getWarrantyStatus,
} from '../../core/selectors'
import { resolvePhotoSrc } from '../../effects/imageHash'

interface Props {
  state: AppState
  /** Real `Date.now()` from `useEffectiveClock`. */
  now: number
  onCopySipetruk: (id: string) => void
}

const ROLE_TITLE: Record<Role, string> = {
  BUYER: 'Portal Pembeli',
  DEVELOPER: 'Dashboard Developer Mitra',
  BTN: 'Dashboard Eksekutif BTN',
}

const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'medium' })

function formatRemaining(ms: number): string {
  const sign = ms < 0 ? '-' : ''
  const abs = Math.abs(ms)
  const d = Math.floor(abs / DAY_MS)
  const h = Math.floor((abs % DAY_MS) / 3_600_000)
  const m = Math.floor((abs % 3_600_000) / 60_000)
  const s = Math.floor((abs % 60_000) / 1000)
  return `${sign}${d}h ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function Stat({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="card-swift p-4">
      <div className="text-[12px] font-semibold text-ink-secondary">{label}</div>
      <div className="mt-1 text-[24px] leading-tight font-bold tabular-nums" style={{ color }}>
        {value}
      </div>
    </div>
  )
}

export function RoleWorkspacePlaceholder({ state, now, onCopySipetruk }: Props) {
  const effectiveNow = getEffectiveNow(state, now)
  const unit = getActiveUnit(state)
  const warranty = unit ? getWarrantyStatus(unit, effectiveNow) : null
  const scorecards = getDeveloperScorecards(state, now)
  const warnings = getBtnEarlyWarnings(state, now)

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-[32px] leading-tight font-bold tracking-[-0.025em]">{ROLE_TITLE[state.activeRole]}</h1>
        <p className="mt-1 text-[14px] text-ink-secondary">
          Placeholder alur event. Angka di bawah dihitung ulang dari state dan jam nyata.
        </p>
      </header>

      <section aria-label="Jam simulasi" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Waktu efektif" value={dateTime.format(effectiveNow)} />
        <Stat label="Offset simulasi (hari)" value={state.clockOffsetMs / DAY_MS} />
        <Stat label="Status jaringan" value={state.isOffline ? 'Offline' : 'Online'} color={state.isOffline ? '#B25000' : '#007A3D'} />
        <Stat label="Laporan antre offline" value={state.offlineQueue.length} />
      </section>

      {unit && warranty && (
        <section aria-label="Paspor Rumah" className="card-paspor-wallet p-5 text-white">
          <div className="text-[12px] font-semibold opacity-80">{unit.projectName} • {unit.unitType}</div>
          <button
            type="button"
            onClick={() => onCopySipetruk(unit.sipetrukId)}
            aria-label={`Salin ID Konstruksi SiPetruk ${unit.sipetrukId}`}
            className="pressable mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/15 px-3 font-mono text-[15px] font-semibold"
          >
            {unit.sipetrukId}
            <Copy size={16} aria-hidden />
          </button>
          <div className="mt-3 text-[15px] font-semibold tabular-nums">
            Sisa {warranty.remainingDays} dari {warranty.retentionDays} Hari Masa Retensi
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-white/20"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={warranty.retentionDays}
            aria-valuenow={warranty.remainingDays}
            aria-label="Sisa masa retensi"
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${(warranty.remainingDays / warranty.retentionDays) * 100}%`,
                background: warranty.tone === 'TEAL' ? '#5EEAD4' : warranty.tone === 'AMBER' ? '#FCD34D' : '#FDA4AF',
                transition: 'width 600ms var(--ease-ios)',
              }}
            />
          </div>
          <div className="mt-2 text-[12px] font-bold tabular-nums" style={{ color: warranty.tone === 'TEAL' ? '#99F6E4' : warranty.tone === 'AMBER' ? '#FDE68A' : '#FECDD3' }}>
            Nada: {warranty.tone}
          </div>
        </section>
      )}

      <section aria-label="Tiket" className="card-swift p-4">
        <h2 className="text-[17px] font-semibold">Tiket ({state.tickets.length})</h2>
        {state.tickets.length === 0 ? (
          <p className="mt-2 text-[14px] text-ink-secondary">Belum ada tiket.</p>
        ) : (
          <ul className="mt-2 divide-y divide-black/5">
            {state.tickets.map((t) => {
              const sla = getTicketSlaStatus(t, effectiveNow)
              return (
                <li key={t.id} className="flex items-center gap-3 py-3">
                  <img
                    src={resolvePhotoSrc(t.beforePhoto.photoUrl)}
                    alt={`Foto bukti ${t.id}`}
                    width={56}
                    height={42}
                    className="h-[42px] w-14 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-semibold">
                      <span className="font-mono">{t.id}</span> {t.title}
                    </div>
                    <div className="text-[12px] text-ink-secondary tabular-nums">
                      {t.severity} • {t.status} • {sla}
                      {t.resolvedAt === null && ` • sisa ${formatRemaining(t.slaDeadlineAt - effectiveNow)}`}
                      {t.beforePhoto.verification.status === 'DUPLICATE_SUSPECTED' &&
                        ` • duplikat ${t.beforePhoto.verification.similarityPct}%`}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {(state.activeRole === 'BTN' || state.activeRole === 'DEVELOPER') && (
        <section aria-label="Skor mutu developer" className="card-swift p-4">
          <h2 className="text-[17px] font-semibold">Skor Mutu Developer ({warnings.length} peringatan dini)</h2>
          <ul className="mt-2 divide-y divide-black/5">
            {scorecards.map((c) => (
              <li key={c.developerId} className="flex items-center justify-between gap-3 py-3 text-[14px]">
                <span className="min-w-0 truncate font-semibold">{c.developerName}</span>
                <span className="shrink-0 tabular-nums text-ink-secondary">
                  Skor {c.score} • {c.riskCategory}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
