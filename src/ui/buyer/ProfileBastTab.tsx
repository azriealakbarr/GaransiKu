import type { ReactNode } from 'react'
import { Check, Landmark, Users, X } from 'lucide-react'
import type { AppState } from '../../core/types'
import { getActiveUnit, getWarrantyStatus } from '../../core/selectors'
import { formatDate } from './format'

interface Props {
  state: AppState
  effectiveNow: number
}

const COVERED = [
  'Atap bocor, plafon, dan struktur bangunan',
  'Instalasi air, sanitasi, dan saluran pembuangan',
  'Instalasi listrik utama',
  'Pintu dan jendela bawaan developer',
  'Finishing bawaan: plesteran, cat, dan nat keramik',
]

const EXCLUDED = [
  'Renovasi atau perubahan bangunan oleh penghuni (tambah ruang, bongkar dinding, kanopi)',
  'Kerusakan akibat pemakaian tidak wajar atau kelalaian perawatan',
  'Kerusakan setelah masa retensi berakhir',
  'Bencana alam dan keadaan di luar kendali developer',
]

const COMPLEMENTS: ReadonlyArray<{ name: string; role: string; link: string }> = [
  {
    name: 'SiPetruk',
    role: 'Menjaga kelayakan struktur dan katalog unit sebelum akad.',
    link: 'GaransiKu meneruskan ID Konstruksi SiPetruk ke fase setelah BAST.',
  },
  {
    name: 'Aku Huni (BP Tapera)',
    role: 'Pelaporan mandiri keterhunian berkala dan ulasan bintang untuk developer, bank, dan lingkungan.',
    link: 'GaransiKu menyediakan alur kerja teknis penyelesaian cacat per unit.',
  },
  {
    name: 'BENAR-PKP (Kementerian PKP)',
    role: 'Kanal pengaduan masyarakat lintas lembaga berbasis nomor tiket.',
    link: 'GaransiKu mengikat laporan ke antrean tukang developer, SLA, dan verifikasi pelepasan dana retensi.',
  },
]

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-1.5 px-4 font-display text-[15px] font-bold tracking-[0.04em] text-ink-secondary uppercase">{title}</h2>
      <div className="card-swift overflow-hidden">{children}</div>
    </section>
  )
}

function Row({ label, value, mono, first }: { label: string; value: string; mono?: boolean; first?: boolean }) {
  return (
    <div className="relative flex min-h-11 items-start justify-between gap-4 px-4 py-3 text-[14px]">
      {!first && <span aria-hidden className="absolute top-0 right-0 left-4 h-px bg-slate-900/10" />}
      <dt className="shrink-0 text-ink-secondary">{label}</dt>
      <dd className={`text-right font-semibold text-ink-primary tabular-nums ${mono ? 'font-mono' : ''}`}>{value}</dd>
    </div>
  )
}

export function ProfileBastTab({ state, effectiveNow }: Props) {
  const unit = getActiveUnit(state)
  if (!unit) return <section className="card-swift p-5 text-[15px] text-ink-secondary">Unit tidak ditemukan.</section>
  const warranty = getWarrantyStatus(unit, effectiveNow)
  const developer = state.developers.find((d) => d.id === unit.developerId)

  return (
    <div className="flex flex-col gap-5">
      <Group title="Data BAST">
        <dl>
          <Row first label="ID Konstruksi SiPetruk" value={unit.sipetrukId} mono />
          <Row label="Proyek" value={unit.projectName} />
          <Row label="Unit" value={`${unit.address}, Tipe ${unit.unitType}`} />
          <Row label="Developer" value={developer?.name ?? '-'} />
          <Row label="BAST ditandatangani" value={formatDate(unit.bastSignedAt)} />
          <Row label="Masa retensi" value={`${unit.retentionDays} hari`} />
          <Row label="Retensi berakhir" value={formatDate(warranty.deadlineAt)} />
          <Row label="Sisa retensi" value={`${warranty.remainingDays} hari`} />
        </dl>
      </Group>

      <Group title="Cakupan Garansi Retensi">
        <div className="px-4 py-3.5">
          <p className="text-[14px] leading-relaxed text-ink-primary">
            Standar kontrak (PKS) memberi masa retensi pemeliharaan <strong className="tabular-nums">90 sampai 180 hari</strong> sejak BAST. Unit ini memakai{' '}
            <strong className="tabular-nums">{`${unit.retentionDays} hari`}</strong>.
          </p>
        </div>
        <div className="relative px-4 py-3.5">
          <span aria-hidden className="absolute top-0 right-0 left-4 h-px bg-slate-900/10" />
          <h3 className="mb-2 flex items-center gap-1.5 text-[14px] font-bold" style={{ color: '#0047D1' }}>
            <Check size={16} strokeWidth={3} aria-hidden />
            Ditanggung developer
          </h3>
          <ul className="flex flex-col gap-1.5">
            {COVERED.map((c) => (
              <li key={c} className="flex items-start gap-2 text-[14px] leading-snug text-ink-primary">
                <Check size={14} strokeWidth={3} className="mt-0.5 shrink-0" style={{ color: '#0047D1' }} aria-hidden />
                {c}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative px-4 py-3.5">
          <span aria-hidden className="absolute top-0 right-0 left-4 h-px bg-slate-900/10" />
          <h3 className="mb-2 flex items-center gap-1.5 text-[14px] font-bold" style={{ color: '#BC0510' }}>
            <X size={16} strokeWidth={3} aria-hidden />
            Tidak ditanggung
          </h3>
          <ul className="flex flex-col gap-1.5">
            {EXCLUDED.map((c) => (
              <li key={c} className="flex items-start gap-2 text-[14px] leading-snug text-ink-primary">
                <X size={14} strokeWidth={3} className="mt-0.5 shrink-0" style={{ color: '#BC0510' }} aria-hidden />
                {c}
              </li>
            ))}
          </ul>
        </div>
      </Group>

      <Group title="Melengkapi Layanan Pemerintah">
        <ul>
          {COMPLEMENTS.map((c, i) => (
            <li key={c.name} className="relative flex gap-3 px-4 py-3.5">
              {i > 0 && <span aria-hidden className="absolute top-0 right-0 left-4 h-px bg-slate-900/10" />}
              <span aria-hidden className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: '#EEF3FF', color: '#0057FF' }}>
                {i === 0 ? <Landmark size={18} /> : <Users size={18} />}
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-bold text-ink-primary">{c.name}</p>
                <p className="mt-0.5 text-[13px] leading-snug text-ink-secondary">{c.role}</p>
                <p className="mt-1 text-[13px] leading-snug font-semibold text-ink-primary">{c.link}</p>
              </div>
            </li>
          ))}
        </ul>
      </Group>

      <p className="px-4 text-center text-[12px] leading-snug text-ink-secondary">
        Data Simulasi Pilot. GaransiKu melengkapi, bukan menggantikan, layanan pemerintah di atas.
      </p>
    </div>
  )
}
