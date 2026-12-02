import { useState } from 'react'
import type { AppState } from '../../core/types'
import { getActiveUnit, getWarrantyStatus } from '../../core/selectors'
import { DefectPinSheet } from './DefectPinSheet'
import { FloorplanCanvas } from './FloorplanCanvas'
import { PasporWalletCard } from './PasporWalletCard'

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
        Unit tidak ditemukan. Buka tombol CARI ID di bagian atas untuk memilih nomor SiPetruk.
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
        <div className="flex items-start justify-between gap-3 border-b border-dashed border-[#78350F]/40 pb-2.5">
          <div>
            <h2 id="denah-title" className="text-[18px] font-extrabold tracking-tight text-ink-primary">
              Peta Tempelan Lakban Cek Fisik
            </h2>
            <p className="mt-0.5 text-[12.5px] text-ink-secondary">
              {`Denah Tipe ${unit.unitType} • Ketuk potongan lakban untuk melihat bukti foto`}
            </p>
          </div>
          <span className="shrink-0 rounded-[2px] border border-[#78350F] bg-[#FDE68A] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#78350F] tabular-nums">
            {`${active.length} AKTIF`}
          </span>
        </div>

        <div className="mt-3">
          <FloorplanCanvas
            key={unit.sipetrukId}
            tickets={tickets}
            onSelectTicket={(t) => setSelectedId(t.id)}
          />
        </div>

        {/* Masking Tape Marker Legend */}
        <ul
          className="mt-3 flex flex-wrap gap-2 text-[11px] font-bold"
          aria-label="Legenda spidol lakban"
        >
          <li className="masking-tape px-2 py-0.5 font-mono font-extrabold text-[#991B1B]">
            P1: SPIDOL MERAH (KRITIS)
          </li>
          <li className="masking-tape px-2 py-0.5 font-mono font-extrabold text-[#9A3412]">
            P2: ORANYE (MAYOR)
          </li>
          <li className="masking-tape px-2 py-0.5 font-mono font-extrabold text-[#1E40AF]">
            P3: BIRU (MINOR)
          </li>
          <li className="masking-tape px-2 py-0.5 font-mono font-extrabold text-[#166534]">
            OK: SELESAI
          </li>
        </ul>

        {tickets.length === 0 && (
          <p className="mt-3 rounded-[3px] border border-dashed border-[#78350F]/40 bg-white p-3 text-[13.5px] text-ink-secondary">
            Belum ada lakban cacat ditempelkan pada unit ini. Buka tab Lapor untuk menandai temuan baru.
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
