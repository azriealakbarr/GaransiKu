import { Copy } from 'lucide-react'
import type { UnitPassport, WarrantyStatus } from '../../core/types'
import { formatDate } from './format'

interface Props {
  unit: UnitPassport
  warranty: WarrantyStatus
  developerName: string
  onCopy: (id: string) => void
}

const TONE_STAMP: Record<
  WarrantyStatus['tone'],
  { bar: string; stampText: string; stampColor: string; stampBg: string }
> = {
  TEAL: {
    bar: '#0F5D4E',
    stampText: 'RETENSI AKTIF & BERLAKU',
    stampColor: '#0F5D4E',
    stampBg: '#E6F4F1',
  },
  AMBER: {
    bar: '#B45309',
    stampText: 'MASA RETENSI MENIPIS',
    stampColor: '#9A3412',
    stampBg: '#FFEDD5',
  },
  RED: {
    bar: '#B91C1C',
    stampText: 'SEGERA BERAKHIR (<7 HARI)',
    stampColor: '#991B1B',
    stampBg: '#FEE2E2',
  },
  EXPIRED: {
    bar: '#78716C',
    stampText: 'MASA RETENSI HABIS',
    stampColor: '#44403C',
    stampBg: '#E7E5E4',
  },
}

/**
 * Official Yellow Carbon-Copy BAST Certificate ("Lembar 3 Kuning - Pegangan Pembeli").
 * Features binder punch holes, printed ledger cells, tilted wet rubber stamp, and simulated Materai 10.000 box.
 */
export function PasporWalletCard({ unit, warranty, developerName, onCopy }: Props) {
  const tone = TONE_STAMP[warranty.tone]
  const pct = warranty.retentionDays > 0 ? (warranty.remainingDays / warranty.retentionDays) * 100 : 0

  return (
    <section
      aria-label="Sertifikat BAST dan Kartu Garansi Rumah"
      className="card-paspor-wallet relative overflow-hidden p-4 text-ink-primary sm:p-5"
    >
      {/* Top Binder Punch Holes + Copy Ribbon */}
      <div className="flex items-center justify-between gap-2 border-b-2 border-[#1C1917] pb-2.5">
        <div className="flex items-center gap-2">
          <span aria-hidden className="inline-block h-3 w-3 rounded-full border border-[#78350F]/50 bg-[#E4DDD0] shadow-inner" />
          <span aria-hidden className="inline-block h-3 w-3 rounded-full border border-[#78350F]/50 bg-[#E4DDD0] shadow-inner" />
          <span className="rounded-[2px] bg-[#FDE68A] px-2 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-[#78350F] uppercase">
            LEMBAR 3 (KUNING) • PEMBELI
          </span>
        </div>
        <span className="font-mono text-[10px] font-bold text-ink-secondary">
          FORM BAST-RETENSI / FLPP
        </span>
      </div>

      {/* Title & Wet Ink SiPetruk Stamp */}
      <div className="mt-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] font-bold tracking-widest text-ink-secondary uppercase">
            BERITA ACARA SERAH TERIMA &amp; PASPOR GARANSI
          </p>
          <p className="mt-0.5 text-[11px] font-bold text-ink-secondary">
            NOMOR REGISTRASI ID KONSTRUKSI SiPETRUK:
          </p>
          <button
            type="button"
            onClick={() => onCopy(unit.sipetrukId)}
            aria-label={`Salin ID Konstruksi SiPetruk ${unit.sipetrukId}`}
            className="pressable mt-1 inline-flex min-h-11 items-center gap-2 rounded-[3px] border-[1.5px] border-dashed border-[#1C1917] bg-white px-3 py-1.5 font-mono text-[17px] font-extrabold tracking-tight text-[#14284B] sm:text-[19px]"
          >
            <span>{unit.sipetrukId}</span>
            <Copy size={16} aria-hidden className="text-ink-secondary" />
          </button>
        </div>

        {/* Tilted Wet Rubber Stamp */}
        <div
          aria-label="Stempel Terhubung SiPetruk"
          className="rounded-[3px] border-2 border-[#0F5D4E] bg-[#E6F4F1]/90 px-2.5 py-1 text-center font-mono"
          style={{ transform: 'rotate(-3deg)' }}
        >
          <span className="block text-[9px] font-bold tracking-widest text-[#0F5D4E]">TERVERIFIKASI</span>
          <span className="block border-y border-[#0F5D4E]/50 py-0.5 text-[11px] font-extrabold text-[#0F5D4E]">
            SiPETRUK SAH
          </span>
          <span className="block text-[8px] font-bold text-[#0F5D4E]">PASCA-AKAD KPR</span>
        </div>
      </div>

      {/* Printed Ledger Grid + Simulated Materai 10.000 Seal */}
      <div className="mt-3.5 grid grid-cols-12 border-[1.5px] border-[#1C1917] bg-white/85 text-[12px]">
        <dl className="col-span-8 divide-y divide-[#1C1917]/25 border-r-[1.5px] border-[#1C1917]">
          <div className="px-2.5 py-1.5">
            <dt className="font-mono text-[10px] font-bold text-ink-secondary uppercase">Nama Proyek / Klaster</dt>
            <dd className="font-bold text-ink-primary">{unit.projectName}</dd>
          </div>
          <div className="px-2.5 py-1.5">
            <dt className="font-mono text-[10px] font-bold text-ink-secondary uppercase">Kavling &amp; Tipe Bangunan</dt>
            <dd className="font-bold text-ink-primary">{`${unit.address} • Tipe ${unit.unitType}`}</dd>
          </div>
          <div className="grid grid-cols-2 divide-x divide-[#1C1917]/25">
            <div className="px-2.5 py-1.5">
              <dt className="font-mono text-[9px] font-bold text-ink-secondary uppercase">Tgl BAST</dt>
              <dd className="font-mono text-[11px] font-bold text-ink-primary tabular-nums">
                {formatDate(unit.bastSignedAt)}
              </dd>
            </div>
            <div className="px-2.5 py-1.5">
              <dt className="font-mono text-[9px] font-bold text-ink-secondary uppercase">Batas Retensi</dt>
              <dd className="font-mono text-[11px] font-bold text-ink-primary tabular-nums">
                {formatDate(warranty.deadlineAt)}
              </dd>
            </div>
          </div>
          <div className="px-2.5 py-1.5">
            <dt className="font-mono text-[10px] font-bold text-ink-secondary uppercase">Pengembang Pelaksana</dt>
            <dd className="truncate font-bold text-ink-primary">{developerName}</dd>
          </div>
        </dl>

        {/* Materai Tempel 10.000 + Official Ink Paraph Column */}
        <div className="col-span-4 flex flex-col items-center justify-center bg-[#FAF6E8] p-2 text-center">
          <div className="relative flex w-full max-w-[96px] flex-col items-center justify-center border-[1.5px] border-double border-[#1E3A8A] bg-[#EFF6FF] px-1.5 py-2">
            <span className="font-mono text-[7.5px] font-bold tracking-wider text-[#1E3A8A] uppercase">
              METERAI TEMPEL
            </span>
            <span className="font-mono text-[13px] leading-tight font-extrabold text-[#1E3A8A] tabular-nums">
              10000
            </span>
            <span className="font-mono text-[7px] font-semibold text-[#1E40AF]">
              SIMULASI BAST
            </span>
            {/* Overlapping Wet Stamp Paraph */}
            <span
              aria-hidden
              className="pointer-events-none mt-1 rounded-[2px] border border-[#991B1B] px-1 text-[8px] font-extrabold text-[#991B1B]"
              style={{ transform: 'rotate(-8deg)' }}
            >
              BAST SAH
            </span>
          </div>
          <span className="mt-1.5 font-mono text-[8.5px] leading-tight font-bold text-ink-secondary uppercase">
             Tanda Terima Kunci
          </span>
        </div>
      </div>

      {/* Ruled Retention Countdown Gauge */}
      <div className="perforated-top mt-3.5 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <p className="font-mono text-[12px] font-extrabold text-ink-primary tabular-nums sm:text-[13px]">
            {`SISA ${warranty.remainingDays} DARI ${warranty.retentionDays} HARI MASA PEMELIHARAAN`}
          </p>
          <span
            className="rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-extrabold"
            style={{
              color: tone.stampColor,
              background: tone.stampBg,
              borderColor: tone.stampColor,
            }}
          >
            {tone.stampText}
          </span>
        </div>

        <div
          className="mt-2 h-3.5 overflow-hidden rounded-[2px] border border-[#1C1917] bg-white p-0.5"
          role="progressbar"
          aria-label="Sisa masa retensi BAST"
          aria-valuemin={0}
          aria-valuemax={warranty.retentionDays}
          aria-valuenow={warranty.remainingDays}
          aria-valuetext={`Sisa ${warranty.remainingDays} dari ${warranty.retentionDays} hari. ${tone.stampText}`}
        >
          <div
            className="h-full"
            style={{
              width: `${pct}%`,
              background: tone.bar,
              transition: 'width 500ms var(--ease-ios)',
            }}
          />
        </div>
      </div>
    </section>
  )
}
