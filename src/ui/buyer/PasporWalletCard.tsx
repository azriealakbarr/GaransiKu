import { Copy, Link2 } from 'lucide-react'
import type { UnitPassport, WarrantyStatus } from '../../core/types'
import { WARRANTY_STYLE, formatDate } from './format'

interface Props {
  unit: UnitPassport
  warranty: WarrantyStatus
  developerName: string
  onCopy: (id: string) => void
}

/** Apple Wallet style pass: SiPetruk anchor, BAST metadata, and the live warranty gauge. */
export function PasporWalletCard({ unit, warranty, developerName, onCopy }: Props) {
  const style = WARRANTY_STYLE[warranty.tone]
  const pct = warranty.retentionDays > 0 ? (warranty.remainingDays / warranty.retentionDays) * 100 : 0

  return (
    <section aria-label="Kartu Paspor Rumah" className="card-paspor-wallet buyer-on-dark relative overflow-hidden p-5 text-white">
      {/* Architectural pattern, opacity 0.06 */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" style={{ opacity: 0.06 }}>
        <defs>
          <pattern id="wallet-pattern" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M0 24h48M24 0v48M8 8h16v16H8zM28 28h12v12H28z" fill="none" stroke="#FFFFFF" strokeWidth="1" />
            <path d="M4 44l12-10 12 10" fill="none" stroke="#FFFFFF" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#wallet-pattern)" />
      </svg>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent)' }}
      />

      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <span
            className="inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold"
            style={{
              background: 'rgba(255, 255, 255, 0.16)',
              border: '1px solid rgba(255, 255, 255, 0.32)',
              backdropFilter: 'blur(12px) saturate(160%)',
              WebkitBackdropFilter: 'blur(12px) saturate(160%)',
            }}
          >
            <Link2 size={14} aria-hidden />
            Terhubung SiPetruk
          </span>
          <span className="text-[12px] font-semibold text-white/85">Paspor Rumah</span>
        </div>

        <p className="mt-5 text-[12px] font-semibold tracking-wide text-white/85">ID Konstruksi SiPetruk</p>
        <button
          type="button"
          onClick={() => onCopy(unit.sipetrukId)}
          aria-label={`Salin ID Konstruksi SiPetruk ${unit.sipetrukId}`}
          className="pressable mt-1 -ml-2 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 font-mono text-[20px] font-bold tracking-tight"
        >
          {unit.sipetrukId}
          <Copy size={18} aria-hidden className="text-white/85" />
        </button>

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
          <div>
            <dt className="text-white/80">Proyek</dt>
            <dd className="mt-0.5 font-semibold">{unit.projectName}</dd>
          </div>
          <div>
            <dt className="text-white/80">Unit</dt>
            <dd className="mt-0.5 font-semibold">{`${unit.address}, Tipe ${unit.unitType}`}</dd>
          </div>
          <div>
            <dt className="text-white/80">BAST ditandatangani</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{formatDate(unit.bastSignedAt)}</dd>
          </div>
          <div>
            <dt className="text-white/80">Retensi berakhir</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{formatDate(warranty.deadlineAt)}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-white/80">Developer</dt>
            <dd className="mt-0.5 font-semibold">{developerName}</dd>
          </div>
        </dl>

        <div className="mt-5 rounded-2xl p-3.5" style={{ background: 'rgba(8, 20, 40, 0.28)', border: '1px solid rgba(255,255,255,0.14)' }}>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[15px] font-bold tabular-nums">
              {`Sisa ${warranty.remainingDays} dari ${warranty.retentionDays} Hari Masa Retensi`}
            </p>
          </div>
          <div
            className="mt-2.5 h-2.5 overflow-hidden rounded-full"
            style={{ background: 'rgba(255,255,255,0.2)' }}
            role="progressbar"
            aria-label="Sisa masa retensi"
            aria-valuemin={0}
            aria-valuemax={warranty.retentionDays}
            aria-valuenow={warranty.remainingDays}
            aria-valuetext={`Sisa ${warranty.remainingDays} dari ${warranty.retentionDays} hari. ${style.label}`}
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${pct}%`,
                background: style.bar,
                boxShadow: `0 0 12px 1px ${style.glow}`,
                transition: 'width 700ms var(--ease-ios), background-color 400ms ease',
              }}
            />
          </div>
          <p className="mt-2 text-[12px] font-bold" style={{ color: style.bar }}>
            {style.label}
          </p>
        </div>
      </div>
    </section>
  )
}
