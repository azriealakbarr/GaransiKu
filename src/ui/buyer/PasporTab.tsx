import { useState } from 'react'
import type { AppState } from '../../core/types'
import { getActiveUnit, getWarrantyStatus } from '../../core/selectors'
import { DefectPinSheet } from './DefectPinSheet'
import { FloorplanCanvas } from './FloorplanCanvas'
import { PasporWalletCard } from './PasporWalletCard'
import { SEVERITY_SHORT, SEVERITY_STYLE } from './format'

interface Props {
  state: AppState
  effectiveNow: number
  onCopy: (id: string) => void
  onOpenTicket: (ticketId: string) => void
}

export function PasporTab({ state, effectiveNow, onCopy, onOpenTicket }: Props) {
  const unit = getActiveUnit(state)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  if (!unit) {
    return (
      <section className="card-swift p-5 text-[15px] text-ink-secondary">
        Unit tidak ditemukan. Buka tombol Scan QR / Input ID di bagian atas untuk memilih unit.
      </section>
    )
  }

  const warranty = getWarrantyStatus(unit, effectiveNow)
  const developer = state.developers.find((d) => d.id === unit.developerId)
  const tickets = state.tickets.filter((t) => t.sipetrukId === unit.sipetrukId)
  const active = tickets.filter((t) => t.status !== 'RESOLVED')
  const selected = tickets.find((t) => t.id === selectedId) ?? null

  return (
    <div className="flex flex-col gap-5">
      <PasporWalletCard unit={unit} warranty={warranty} developerName={developer?.name ?? '-'} onCopy={onCopy} />

      <section aria-labelledby="denah-title" className="card-swift p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="denah-title" className="text-[19px] font-bold tracking-[-0.02em]">
              Denah Rumah
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-secondary">{`Tipe ${unit.unitType} \u2022 Ketuk pin untuk melihat detail`}</p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-900/[0.07] px-2.5 py-1 text-[12px] font-bold text-ink-primary tabular-nums">
            {`${active.length} aktif`}
          </span>
        </div>

        <div className="mt-3">
          <FloorplanCanvas
            // Remount on unit change so pins drop in again.
            key={unit.sipetrukId}
            tickets={tickets}
            onSelectTicket={(t) => setSelectedId(t.id)}
          />
        </div>

        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] font-semibold text-ink-secondary" aria-label="Legenda pin">
          {(['CRITICAL', 'MAJOR', 'MINOR'] as const).map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="inline-block h-3.5 w-3.5 rounded-full border-2 border-white"
                style={{ background: SEVERITY_STYLE[s].solid, boxShadow: '0 0 0 1px rgba(15,23,42,0.25)' }}
              />
              {SEVERITY_SHORT[s]}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="inline-block h-3.5 w-3.5 rounded-full border-2 border-white"
              style={{ background: '#34C759', boxShadow: '0 0 0 1px rgba(15,23,42,0.25)' }}
            />
            Selesai
          </li>
        </ul>
        {tickets.length === 0 && (
          <p className="mt-3 rounded-xl bg-slate-900/[0.05] p-3 text-[14px] text-ink-secondary">
            Belum ada cacat dilaporkan untuk unit ini. Buka tab Lapor untuk menandai titik cacat di denah.
          </p>
        )}
      </section>

      <DefectPinSheet
        ticket={selected}
        effectiveNow={effectiveNow}
        onClose={() => setSelectedId(null)}
        onOpenTicket={(id) => {
          setSelectedId(null)
          onOpenTicket(id)
        }}
      />
    </div>
  )
}
