import { Copy, Link2 } from 'lucide-react'
import type { UnitPassport, WarrantyStatus } from '../../core/types'
import { WARRANTY_STYLE, formatDate } from './format'

interface Props {
  unit: UnitPassport
  warranty: WarrantyStatus
  developerName: string
  onCopy: (id: string) => void
}

/** Kavling certificate: SiPetruk anchor, BAST metadata, and the retention countdown printed as a day ruler. */
export function PasporWalletCard({ unit, warranty, developerName, onCopy }: Props) {
  const style = WARRANTY_STYLE[warranty.tone]
  const pct = warranty.retentionDays > 0 ? (warranty.remainingDays / warranty.retentionDays) * 100 : 0
  const low = warranty.tone === 'AMBER' || warranty.tone === 'RED' || warranty.tone === 'EXPIRED'
  const plotCode = unit.address.split(',')[0].replace('Blok ', '')
  const ticks = Math.max(1, Math.floor(warranty.retentionDays / 10))

  return (
    <section aria-label="Kartu Paspor Rumah" className="card-paspor-wallet buyer-on-dark relative overflow-hidden text-white">
      <div className="flex items-stretch justify-between border-b border-white/35">
        <div className="px-4 py-3">
          <p className="font-display text-[22px] leading-none font-bold tracking-[0.04em] uppercase">Paspor Rumah</p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] font-bold text-white/90">
            <Link2 size={13} aria-hidden />
            Terhubung SiPetruk
          </p>
        </div>
        <div className="flex min-w-[78px] flex-col items-center justify-center border-l border-white/35 bg-white px-3 text-[#0A1E52]">
          <span className="text-[10px] font-bold tracking-[0.08em] text-[#3B4F80] uppercase">Kavling</span>
          <span className="font-display text-[26px] leading-none font-bold">{plotCode}</span>
        </div>
      </div>

      <div className="px-4 pt-3 pb-4">
        <p className="text-[12px] font-bold text-white/85">ID Konstruksi SiPetruk</p>
        <button
          type="button"
          onClick={() => onCopy(unit.sipetrukId)}
          aria-label={`Salin ID Konstruksi SiPetruk ${unit.sipetrukId}`}
          className="pressable -ml-1 inline-flex min-h-11 items-center gap-2 rounded-[2px] px-1 font-mono text-[20px] font-semibold hover:bg-white/10"
        >
          {unit.sipetrukId}
          <Copy size={17} aria-hidden className="text-white/85" />
        </button>

        <dl className="mt-2 grid grid-cols-2 border-t border-white/35 text-[13px]">
          <div className="border-r border-b border-white/35 py-2 pr-3">
            <dt className="text-white/80">Proyek</dt>
            <dd className="mt-0.5 font-bold">{unit.projectName}</dd>
          </div>
          <div className="border-b border-white/35 py-2 pl-3">
            <dt className="text-white/80">Unit</dt>
            <dd className="mt-0.5 font-bold">{`${unit.address}, Tipe ${unit.unitType}`}</dd>
          </div>
          <div className="border-r border-b border-white/35 py-2 pr-3">
            <dt className="text-white/80">BAST ditandatangani</dt>
            <dd className="mt-0.5 font-bold tabular-nums">{formatDate(unit.bastSignedAt)}</dd>
          </div>
          <div className="border-b border-white/35 py-2 pl-3">
            <dt className="text-white/80">Retensi berakhir</dt>
            <dd className="mt-0.5 font-bold tabular-nums">{formatDate(warranty.deadlineAt)}</dd>
          </div>
          <div className="col-span-2 py-2">
            <dt className="text-white/80">Developer</dt>
            <dd className="mt-0.5 font-bold">{developerName}</dd>
          </div>
        </dl>

        <div className="mt-2 bg-white p-3 text-[#0A1E52]">
          <p className="flex items-baseline justify-between gap-2">
            <span className="font-display text-[34px] leading-none font-bold tabular-nums">
              {warranty.remainingDays}
              <span className="ml-1 text-[16px]">{`/ ${warranty.retentionDays} hari`}</span>
            </span>
            <span
              className="rounded-[2px] px-2 py-0.5 text-[12px] font-bold"
              style={low ? { background: '#E30613', color: '#FFFFFF' } : { background: '#EEF3FF', color: '#0047D1' }}
            >
              {style.label}
            </span>
          </p>
          <p className="mt-0.5 text-[13px] font-bold text-[#3B4F80] tabular-nums">
            {`Sisa ${warranty.remainingDays} dari ${warranty.retentionDays} Hari Masa Retensi`}
          </p>
          <div
            className="relative mt-2.5 h-3 border border-[#0A1E52]"
            role="progressbar"
            aria-label="Sisa masa retensi"
            aria-valuemin={0}
            aria-valuemax={warranty.retentionDays}
            aria-valuenow={warranty.remainingDays}
            aria-valuetext={`Sisa ${warranty.remainingDays} dari ${warranty.retentionDays} hari. ${style.label}`}
          >
            <div
              className="h-full"
              style={{
                width: `${pct}%`,
                background: low ? '#E30613' : '#0057FF',
                transition: 'width 700ms var(--ease-ios), background-color 400ms ease',
              }}
            />
            <div aria-hidden className="pointer-events-none absolute inset-0 flex">
              {Array.from({ length: ticks }, (_, i) => (
                <span key={i} className="h-full flex-1 border-r border-white/70 last:border-r-0" />
              ))}
            </div>
          </div>
          <div aria-hidden className="mt-1 flex justify-between font-mono text-[10px] text-[#5D6E99]">
            <span>0</span>
            <span>{warranty.retentionDays}</span>
          </div>
        </div>
      </div>
    </section>
  )
}
