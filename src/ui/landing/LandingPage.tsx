import { useState } from 'react'
import {
  Calculator,
  ChevronDown,
  Clock,
  CopyCheck,
  FastForward,
  FileSpreadsheet,
  HardHat,
  Landmark,
  Menu,
  Play,
  RotateCcw,
  Smartphone,
  Stamp,
  WifiOff,
  X,
} from 'lucide-react'
import {
  getActiveUnit,
  getBtnEarlyWarnings,
  getDeveloperScorecards,
  getEffectiveNow,
  getTicketSlaStatus,
  getWarrantyStatus,
} from '../../core/selectors'
import type { AppState, DefectTicket, Role } from '../../core/types'
import { resolvePhotoSrc } from '../../effects/imageHash'
import { BeforeAfterSlider } from '../buyer/BeforeAfterSlider'
import { SeverityBadge, SlaBadge } from '../buyer/badges'
import { FloorplanCanvas } from '../buyer/FloorplanCanvas'
import { STATUS_LABEL, formatShortDateTime, formatSlaCountdown } from '../buyer/format'
import { PasporWalletCard } from '../buyer/PasporWalletCard'

interface Props {
  state: AppState
  now: number
  onEnterSimulation: (role?: Role) => void
  onCopySipetruk: (id: string) => void
}

interface ScenarioPreset {
  id: string
  label: string
  units: number
  defectRatePct: number
  savedPerUnitRp: number
  earlyResolutionPct: number
}

const SCENARIO_PRESETS: readonly ScenarioPreset[] = [
  {
    id: 'pilot',
    label: '1. Pilot 1 Klaster (100 Unit)',
    units: 100,
    defectRatePct: 22,
    savedPerUnitRp: 2_500_000,
    earlyResolutionPct: 70,
  },
  {
    id: 'regional',
    label: '2. Ekspansi Kanwil (10.000 Unit)',
    units: 10_000,
    defectRatePct: 20,
    savedPerUnitRp: 2_500_000,
    earlyResolutionPct: 65,
  },
  {
    id: 'national',
    label: '3. Skala FLPP 2025 (278.868 Unit)',
    units: 278_868,
    defectRatePct: 18,
    savedPerUnitRp: 2_200_000,
    earlyResolutionPct: 60,
  },
]

const ECOSYSTEM_ROWS = [
  {
    system: 'SiPetruk & SiKumbang',
    owner: 'Pemerintah / PKP',
    existingScope: 'Inspeksi kelaikan struktur dan gerbang katalog unit sebelum akad kredit.',
    garansikuGap: 'Meneruskan ID Konstruksi SiPetruk menjadi berkas BAST & garansi aktif 90-180 hari pasca-akad.',
  },
  {
    system: 'Aku Huni & MBR Rating',
    owner: 'BP Tapera',
    existingScope: 'Pelaporan mandiri keterhunian berkala dan ulasan bintang developer, bank, serta PSU.',
    garansikuGap: 'Mencatat titik lakban cacat per ruangan di denah dengan bukti foto sebelum dan sesudah perbaikan.',
  },
  {
    system: 'BENAR-PKP',
    owner: 'Kementerian PKP',
    existingScope: 'Kanal pengaduan publik lintas lembaga berbasis nomor tiket.',
    garansikuGap: 'Mengikat SPK tukang berbatas waktu SLA, paraf tutup dua arah penghuni, dan syarat cair retensi BTN.',
  },
] as const

const WORKFLOW_PHASES = [
  {
    tape: 'CEK 01',
    title: 'Tanda Tangan BAST & Penerbitan Rangkap Tiga',
    copyOwner: 'Putih (BTN) • Pink (Developer) • Kuning (Pembeli)',
    detail:
      'Begitu kunci diserahkan, ID Konstruksi SiPetruk mengaktifkan berkas BAST rangkap tiga dan memulai hitung mundur masa pemeliharaan 90 hingga 180 hari kalender sesuai PKS.',
  },
  {
    tape: 'CEK 02',
    title: 'Jalan Inspeksi, Tempel Lakban di Denah & Foto Offline',
    copyOwner: 'Lembar Kuning Pembeli (PWA)',
    detail:
      'Seperti jalan cek fisik serah terima rumah, penghuni memotret temuan cacat dan menempel tanda lakban di denah Tipe 36/60. Bila klaster susah sinyal, IndexedDB mengunci jam potret asli (capturedAt).',
  },
  {
    tape: 'CEK 03',
    title: 'Pemeriksaan Sidik Jari 64-bit & Stempel SLA',
    copyOwner: 'Mesin Verifikasi GaransiKu',
    detail:
      'Foto diperiksa dengan 64-bit difference-hash (jarak Hamming) agar bebas foto daur ulang antar-unit (>=85% mirip diberi stempel peringatan). SLA dikunci: P1 (3 hari), P2 (7 hari), P3 (14 hari).',
  },
  {
    tape: 'CEK 04',
    title: 'SPK Tukang & Paraf Penutupan Dua Arah',
    copyOwner: 'Lembar Pink Developer -> Konfirmasi Kuning Pembeli',
    detail:
      'Pengembang menugaskan tukang pada Lembar Merah Muda dan menempel foto sesudah perbaikan. Tiket tidak bisa ditutup sepihak sebelum penghuni menggeser bukti foto dan menekan Terima & Tutup.',
  },
  {
    tape: 'CEK 05',
    title: 'Evaluasi Agunan & Persetujuan Pelepasan Dana Retensi',
    copyOwner: 'Lembar Putih Asli Bank BTN',
    detail:
      'Ketuntasan tiket kritis P1, kepatuhan SLA, dan keaslian bukti pada Lembar Putih BTN menentukan Skor Mutu Pengembang (0-100) untuk pencairan dana retensi 5% dan kuota KYG berikutnya.',
  },
] as const

const FAQ_ITEMS = [
  {
    clause: 'PASAL 01',
    q: 'Apakah GaransiKu menggantikan aplikasi pemerintah seperti Aku Huni atau BENAR-PKP?',
    a: 'Tidak. GaransiKu melengkapi kanal yang sudah ada. SiPetruk menguji konstruksi sebelum akad, Aku Huni memantau keterhunian dan rating kepuasan, BENAR-PKP menampung pengaduan masyarakat, sedangkan GaransiKu adalah lembar kerja perbaikan teknis dua arah per ID unit hingga pelepasan dana retensi di bank.',
  },
  {
    clause: 'PASAL 02',
    q: 'Mengapa memakai konsep formulir karbon rangkap tiga dan lakban kertas cek fisik?',
    a: 'Di lapangan perumahan Indonesia, transaksi serah terima kunci selalu dipercaya lewat lembar karbon BAST (Putih untuk Bank, Merah Muda untuk Pengembang, Kuning untuk Pembeli) serta penandaan cacat dinding dengan lakban kertas dan spidol. Bahasa visual ini langsung akrab bagi warga MBR, mandor proyek, maupun analis kredit bank.',
  },
  {
    clause: 'PASAL 03',
    q: 'Margin pengembang rumah subsidi tipis. Apa insentif agar mereka mematuhi SLA?',
    a: 'Kepatuhan dikaitkan dengan pencairan dana retensi pemeliharaan KPR di Bank BTN dan persetujuan plafon Kredit Yasa Griya (KYG) tahap selanjutnya. Pengembang yang menuntaskan tiket P1 tepat waktu mendapatkan verifikasi pelepasan retensi yang cepat dan terukur.',
  },
  {
    clause: 'PASAL 04',
    q: 'Bagaimana melindungi pengembang jujur dari klaim kerusakan akibat renovasi mandiri penghuni?',
    a: 'Berkas BAST mencatat tanggal mulai retensi, batas komponen standar Tipe 36/60, serta riwayat titik lakban awal. Klaim yang melampaui tenggat masa retensi atau berasal dari pembongkaran mandiri penghuni tidak masuk dalam tanggungan pengembang.',
  },
  {
    clause: 'PASAL 05',
    q: 'Bagaimana bila lokasi perumahan subsidi baru belum terjangkau sinyal seluler stabil?',
    a: 'Lembar Pembeli berjalan sebagai PWA offline-first. Foto dan titik denah tersimpan di antrean lokal perangkat (IndexedDB), sementara keabsahan masa garansi dihitung dari jam foto diambil (capturedAt), bukan jam sinkronisasi internet.',
  },
] as const

const rupiahFmt = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

const intFmt = new Intl.NumberFormat('id-ID')

export function LandingPage({ state, now, onEnterSimulation, onCopySipetruk }: Props) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [selectedHeroTicket, setSelectedHeroTicket] = useState<DefectTicket | null>(null)

  const [activePresetId, setActivePresetId] = useState<string>('pilot')
  const [unitsCount, setUnitsCount] = useState<number>(SCENARIO_PRESETS[0].units)
  const [defectRatePct, setDefectRatePct] = useState<number>(SCENARIO_PRESETS[0].defectRatePct)
  const [savedPerUnitRp, setSavedPerUnitRp] = useState<number>(SCENARIO_PRESETS[0].savedPerUnitRp)
  const [earlyResolutionPct, setEarlyResolutionPct] = useState<number>(SCENARIO_PRESETS[0].earlyResolutionPct)

  const effectiveNow = getEffectiveNow(state, now)
  const activeUnit = getActiveUnit(state) ?? state.units[0]
  const warranty = getWarrantyStatus(activeUnit, effectiveNow)
  const activeDeveloper = state.developers.find((d) => d.id === activeUnit.developerId)
  const unitTickets = state.tickets.filter((t) => t.sipetrukId === activeUnit.sipetrukId)
  const sampleBeforeAfterTicket =
    state.tickets.find((t) => t.id === '#GK-2026-0138' && t.afterPhoto !== null) ??
    state.tickets.find((t) => t.afterPhoto !== null)

  const scorecards = getDeveloperScorecards(state, now)
  const earlyWarnings = getBtnEarlyWarnings(state, now)
  const openCriticalTotal = state.tickets.filter((t) => t.severity === 'CRITICAL' && t.status !== 'RESOLVED').length
  const awaitingBuyerTotal = state.tickets.filter((t) => t.status === 'AWAITING_BUYER_CONFIRMATION').length

  const applyPreset = (preset: ScenarioPreset) => {
    setActivePresetId(preset.id)
    setUnitsCount(preset.units)
    setDefectRatePct(preset.defectRatePct)
    setSavedPerUnitRp(preset.savedPerUnitRp)
    setEarlyResolutionPct(preset.earlyResolutionPct)
  }

  const affectedUnits = Math.round(unitsCount * (defectRatePct / 100))
  const earlyHandledUnits = Math.round(affectedUnits * (earlyResolutionPct / 100))
  const avoidedCostRp = Math.round(
    unitsCount * (defectRatePct / 100) * savedPerUnitRp * (earlyResolutionPct / 100),
  )
  const avoidedDebrisTons = ((earlyHandledUnits * 85) / 1000).toFixed(1)

  const previewTicket = selectedHeroTicket ?? unitTickets.find((t) => t.severity === 'CRITICAL') ?? unitTickets[0]

  return (
    <div className="min-h-dvh bg-[#E4DDD0] text-ink-primary">
      {/* Official Printed Top Ledger Header */}
      <header className="sticky top-0 z-40 border-b-2 border-[#1C1917] bg-[#FCFBF8]">
        {/* Thin Triplicate Color Edge Strip at very top */}
        <div aria-hidden="true" className="grid h-1.5 grid-cols-3 border-b border-[#1C1917]/30">
          <span className="bg-[#FCFBF8]" />
          <span className="bg-[#FADCE4]" />
          <span className="bg-[#FDE68A]" />
        </div>

        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
          <a
            href="#beranda"
            className="flex min-h-11 items-center gap-3 px-1 text-left"
            aria-label="GaransiKu: Kembali ke atas berkas"
          >
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] border-2 border-[#1C1917] bg-[#14284B] font-mono text-[13px] font-extrabold text-[#FDE68A] shadow-[2px_2px_0_#1C1917]"
            >
              BAST
            </span>
            <span>
              <span className="block text-[18px] leading-none font-extrabold tracking-tight text-[#1C1917]">
                GaransiKu
              </span>
              <span className="mt-0.5 block font-mono text-[10px] font-bold tracking-wider text-ink-secondary uppercase">
                BERKAS RETENSI RANGKAP 3 • RUMAH SUBSIDI
              </span>
            </span>
          </a>

          <nav aria-label="Navigasi bab dokumen" className="hidden items-center gap-1 md:flex">
            {[
              ['#urgensi', '01. Urgensi & Ekosistem'],
              ['#alur-kerja', '02. Jalan Cek Fisik'],
              ['#arsitektur', '03. Cetak Biru'],
              ['#simulasi-dampak', '04. Kertas Kerja RAB'],
              ['#faq', '05. Pasal FAQ'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="min-h-11 inline-flex items-center rounded-[3px] px-2.5 py-2 font-mono text-[12px] font-bold text-ink-secondary transition-colors hover:bg-[#EFECE4] hover:text-ink-primary"
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEnterSimulation()}
              className="btn-swift-primary inline-flex min-h-11 items-center gap-2 px-4 py-2 text-[13px] font-extrabold"
            >
              <Play size={15} aria-hidden="true" />
              <span>Buka Berkas Simulasi</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-landing-nav"
              aria-label={mobileMenuOpen ? 'Tutup daftar bab' : 'Buka daftar bab'}
              className="btn-swift-tinted inline-flex h-11 w-11 items-center justify-center md:hidden"
            >
              {mobileMenuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-landing-nav"
            aria-label="Navigasi mobile"
            className="border-t-2 border-[#1C1917] bg-[#FCFBF8] px-4 py-3 md:hidden"
          >
            <ul className="flex flex-col gap-1">
              {[
                ['#urgensi', '01. Urgensi & Matriks Pemerintah'],
                ['#alur-kerja', '02. Jalan Cek Fisik A sampai Z'],
                ['#arsitektur', '03. Cetak Biru Arsitektur Sistem'],
                ['#simulasi-dampak', '04. Kertas Kerja Hitungan Dampak'],
                ['#ruang-simulasi', '05. Berkas Tembusan 3 Peran'],
                ['#faq', '06. Pasal Tanya Jawab (FAQ)'],
              ].map(([href, label]) => (
                <li key={href}>
                  <a
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-11 items-center rounded-[3px] px-3 font-mono text-[13px] font-bold text-ink-primary hover:bg-[#EFECE4]"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <main id="beranda">
        {/* HERO STAGE: Triplicate Carbon-Copy Dossier + Site-Walk Clipboard */}
        <section className="border-b-2 border-[#1C1917] py-8 sm:py-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-start gap-9 lg:grid-cols-12 lg:gap-10">
              {/* Left Column: Stacked 3-Ply Official Dossier Sheet */}
              <div className="triplicate-stack p-5 sm:p-8 lg:col-span-7">
                {/* Document Top Serial Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#1C1917] pb-3">
                  <span className="font-mono text-[11px] font-extrabold tracking-wider text-[#14284B] uppercase">
                    DOKUMEN INOVASI • BTN HOUSINGPRENEUR BATCH 3 (MAHASISWA)
                  </span>
                  <span
                    className="rubber-stamp text-[10px] text-[#991B1B]"
                    style={{ transform: 'rotate(-2deg)', background: '#FEE2E2' }}
                  >
                    <Stamp size={12} aria-hidden="true" />
                    RANGKAP 3 TERKENDALI
                  </span>
                </div>

                <h1 className="mt-5 text-[32px] leading-[1.08] font-extrabold tracking-[-0.03em] text-[#1C1917] sm:text-[44px]">
                  Rumah subsidi yang tetap layak setelah serah terima kunci.
                </h1>

                <p className="mt-4 text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
                  Mendigitalkan tradisi paling dipercaya saat serah terima kunci rumah: <strong className="font-bold text-ink-primary">formulir BAST karbon rangkap tiga</strong> dan <strong className="font-bold text-ink-primary">lakban kertas penanda cacat di dinding</strong>. Berjangkar pada <strong className="font-bold text-ink-primary">ID Konstruksi SiPetruk</strong>, setiap temuan pasca-akad terekam serentak di tiga lembar resmi:
                </p>

                {/* 3 Carbon Copy Direct Launch Strips */}
                <div className="mt-5 grid gap-2.5 sm:grid-cols-3" role="group" aria-label="Pilih lembar tembusan">
                  <button
                    type="button"
                    onClick={() => onEnterSimulation('BUYER')}
                    className="pressable flex min-h-14 flex-col justify-between rounded-[3px] border-2 border-[#78350F] bg-[#FEF3C7] p-2.5 text-left shadow-[2px_2px_0_#78350F]"
                  >
                    <span className="font-mono text-[10px] font-extrabold text-[#78350F]">
                      LEMBAR 3 • KUNING
                    </span>
                    <span className="mt-0.5 text-[13px] font-extrabold text-[#1C1917]">
                      Pegangan Pembeli MBR
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEnterSimulation('DEVELOPER')}
                    className="pressable flex min-h-14 flex-col justify-between rounded-[3px] border-2 border-[#881337] bg-[#FADCE4] p-2.5 text-left shadow-[2px_2px_0_#881337]"
                  >
                    <span className="font-mono text-[10px] font-extrabold text-[#881337]">
                      LEMBAR 2 • MERAH MUDA
                    </span>
                    <span className="mt-0.5 text-[13px] font-extrabold text-[#1C1917]">
                      SPK Developer Mitra
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEnterSimulation('BTN')}
                    className="pressable flex min-h-14 flex-col justify-between rounded-[3px] border-2 border-[#1C1917] bg-[#FCFBF8] p-2.5 text-left shadow-[2px_2px_0_#1C1917]"
                  >
                    <span className="font-mono text-[10px] font-extrabold text-[#14284B]">
                      LEMBAR 1 • PUTIH ASLI
                    </span>
                    <span className="mt-0.5 text-[13px] font-extrabold text-[#1C1917]">
                      Arsip Agunan Bank BTN
                    </span>
                  </button>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onEnterSimulation('BUYER')}
                    className="btn-swift-primary inline-flex min-h-12 items-center gap-2 px-5 py-3 text-[15px] font-extrabold"
                  >
                    <Play size={17} aria-hidden="true" />
                    <span>Mulai Jalan Cek Fisik (Simulasi)</span>
                  </button>
                  <a
                    href="#alur-kerja"
                    className="btn-swift-tinted inline-flex min-h-12 items-center px-4 py-3 text-[14px] font-extrabold"
                  >
                    Lihat Alur Berkas A sampai Z
                  </a>
                </div>

                {/* Printed Ledger Macro Fact Table */}
                <div className="perforated-top mt-7 pt-5">
                  <p className="mb-2 font-mono text-[10px] font-extrabold tracking-widest text-ink-secondary uppercase">
                    CATATAN DATA MAKRO PERUMAHAN NASIONAL (SUMBER TERVERIFIKASI):
                  </p>
                  <dl className="grid border-2 border-[#1C1917] bg-white sm:grid-cols-3">
                    <div className="border-b border-[#1C1917] p-3.5 sm:border-r sm:border-b-0">
                      <dt className="font-mono text-[10px] font-bold text-ink-secondary uppercase">
                        REALISASI FLPP 2025
                      </dt>
                      <dd className="mt-1 font-mono text-[22px] leading-tight font-extrabold text-[#14284B] tabular-nums">
                        278.868 unit
                      </dd>
                      <p className="mt-1 text-[11.5px] leading-snug text-ink-secondary">
                        Senilai Rp34,64 T. Risiko mutu pasca-akad membesar seiring rekor kuota (BP Tapera / Bisnis.com).
                      </p>
                    </div>

                    <div className="border-b border-[#1C1917] p-3.5 sm:border-r sm:border-b-0">
                      <dt className="font-mono text-[10px] font-bold text-ink-secondary uppercase">
                        BACKLOG KELAYAKAN
                      </dt>
                      <dd className="mt-1 font-mono text-[22px] leading-tight font-extrabold text-[#9A3412] tabular-nums">
                        24,03% RT
                      </dd>
                      <p className="mt-1 text-[11.5px] leading-snug text-ink-secondary">
                        ~18,01 juta rumah tangga menghuni rumah belum layak, selain 9,29 juta backlog milik (BPS 2026).
                      </p>
                    </div>

                    <div className="p-3.5">
                      <dt className="font-mono text-[10px] font-bold text-ink-secondary uppercase">
                        MASA RETENSI BAST
                      </dt>
                      <dd className="mt-1 font-mono text-[22px] leading-tight font-extrabold text-[#0F5D4E] tabular-nums">
                        90-180 hari
                      </dd>
                      <p className="mt-1 text-[11.5px] leading-snug text-ink-secondary">
                        Jendela hukum pemeliharaan pasca-BAST tempat pengembang wajib memperbaiki cacat awal.
                      </p>
                    </div>
                  </dl>
                </div>
              </div>

              {/* Right Column: Physical Site-Inspection Clipboard with Masking Tape */}
              <div className="relative pt-3 lg:col-span-5">
                {/* Metallic Clipboard Clip Top */}
                <div
                  aria-hidden="true"
                  className="mx-auto -mb-3 relative z-10 flex h-7 w-36 items-center justify-center rounded-t-[4px] border-2 border-[#1C1917] bg-[#57534E] shadow-sm"
                >
                  <span className="h-2 w-20 rounded-full bg-[#D6D3D1]" />
                </div>

                <div className="rounded-[6px] border-2 border-[#1C1917] bg-[#C7B299] p-3 shadow-[6px_6px_0_rgba(28,25,23,0.25)] sm:p-4">
                  <div className="ncr-sheet-white p-3.5 sm:p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="masking-tape px-2.5 py-1 font-mono text-[10.5px] font-extrabold uppercase"
                        style={{ transform: 'rotate(-1deg)' }}
                      >
                        PAPAN JALAN CEK FISIK (INTERAKTIF)
                      </span>
                      <span className="font-mono text-[10px] font-bold text-ink-secondary">
                        DATA SIMULASI PILOT
                      </span>
                    </div>

                    <PasporWalletCard
                      unit={activeUnit}
                      warranty={warranty}
                      developerName={activeDeveloper?.name ?? 'Developer Mitra BTN'}
                      onCopy={onCopySipetruk}
                    />

                    <div className="mt-4">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h2 className="font-mono text-[12px] font-extrabold text-ink-primary uppercase">
                          KETUK TEMPELAN LAKBAN DI DENAH:
                        </h2>
                        <span className="font-mono text-[11px] font-bold text-ink-secondary tabular-nums">
                          {`${unitTickets.length} LAKBAN`}
                        </span>
                      </div>

                      <FloorplanCanvas
                        tickets={unitTickets}
                        mode="view"
                        onSelectTicket={(ticket) => setSelectedHeroTicket(ticket)}
                      />

                      {previewTicket && (
                        <div className="mt-3 rounded-[3px] border-[1.5px] border-[#1C1917] bg-[#FFFDF2] p-3">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[12px] font-extrabold text-[#14284B]">
                                {previewTicket.id}
                              </span>
                              <SeverityBadge severity={previewTicket.severity} />
                              <SlaBadge status={getTicketSlaStatus(previewTicket, effectiveNow)} />
                            </div>
                            <span className="font-mono text-[11px] font-bold text-ink-secondary tabular-nums">
                              {formatSlaCountdown(previewTicket, effectiveNow)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[14px] font-extrabold text-ink-primary">
                            {`${previewTicket.title} (${previewTicket.room})`}
                          </p>
                          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-dashed border-[#1C1917]/30 pt-2">
                            <span className="font-mono text-[11px] font-bold text-ink-secondary">
                              {`STATUS: ${STATUS_LABEL[previewTicket.status].toUpperCase()}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => onEnterSimulation('BUYER')}
                              className="btn-swift-accent min-h-11 px-3 py-1.5 text-[12px] font-extrabold"
                            >
                              Buka Lembar Kuning
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 01: URGENSI & MATRIKS PELENGKAP PEMERINTAH */}
        <section id="urgensi" className="scroll-mt-20 py-14 sm:py-18">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <span
                  className="masking-tape inline-block px-3 py-1 font-mono text-[11px] font-extrabold uppercase"
                  style={{ transform: 'rotate(-1deg)' }}
                >
                  BAB 01 • LATAR BELAKANG LAPANGAN
                </span>
                <h2 className="mt-3 text-[28px] leading-tight font-extrabold tracking-tight text-ink-primary sm:text-[32px]">
                  Celah pengawasan sesudah kunci berpindah tangan.
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-ink-secondary">
                  Inspeksi pra-akad menjaga rumah layak jual, namun ujian sesungguhnya muncul saat rumah mulai dihuni dan diguyur hujan: keramik terangkat, dinding kamar mandi merembes, atap bocor, dan pipa mampet.
                </p>

                <div className="mt-5 space-y-3">
                  <div className="ncr-sheet-yellow p-4">
                    <p className="font-mono text-[10px] font-extrabold text-[#78350F] uppercase">
                      KELUHAN UMUM DI LEMBAR PEMBELI:
                    </p>
                    <h3 className="mt-1 text-[15px] font-extrabold text-ink-primary">
                      Komplain lisan hilang begitu masa garansi 90 hari lewat
                    </h3>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-ink-secondary">
                      Tanpa tanda terima tertulis per titik cacat, janji perbaikan mandor sering menguap hingga batas retensi berakhir, memaksa keluarga MBR merogoh tabungan sendiri untuk renovasi dini.
                    </p>
                  </div>

                  <div className="ncr-sheet-white p-4">
                    <p className="font-mono text-[10px] font-extrabold text-[#14284B] uppercase">
                      RISIKO DI LEMBAR ARSIP BANK BTN:
                    </p>
                    <h3 className="mt-1 text-[15px] font-extrabold text-ink-primary">
                      Penurunan mutu fisik agunan KPR berjangka 15-20 tahun
                    </h3>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-ink-secondary">
                      Kerusakan awal yang tidak tertangani merusak kualitas bangunan kolateral dan meningkatkan risiko unit ditinggalkan penghuni.
                    </p>
                  </div>
                </div>
              </div>

              <div id="ekosistem" className="lg:col-span-7">
                <div className="card-swift overflow-hidden">
                  <div className="border-b-2 border-[#1C1917] bg-[#14284B] px-5 py-4 text-white">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[16px] font-extrabold">
                        Jadwal Pemetaan Ekosistem: Melengkapi Sistem Pemerintah
                      </h3>
                      <span className="rounded-[2px] border border-[#FDE68A] bg-[#FDE68A]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#FDE68A]">
                        NON-TUMPANG TINDIH
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] text-slate-200">
                      Pemerintah telah menyediakan kanal inspeksi pra-akad, keterhunian, dan pengaduan. GaransiKu menjadi formulir kerja perbaikan tiga pihak di lapangan.
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[13.5px]">
                      <thead>
                        <tr className="border-b-2 border-[#1C1917] bg-[#EFECE4] font-mono text-[11px] font-extrabold text-ink-primary uppercase">
                          <th scope="col" className="border-r border-[#1C1917]/25 px-4 py-3">
                            Kanal Pemerintah
                          </th>
                          <th scope="col" className="border-r border-[#1C1917]/25 px-4 py-3">
                            Cakupan Eksisting
                          </th>
                          <th scope="col" className="px-4 py-3 text-[#0F5D4E]">
                            Peran Tambahan GaransiKu
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1C1917]/25 bg-[#FCFBF8]">
                        {ECOSYSTEM_ROWS.map((row) => (
                          <tr key={row.system} className="align-top">
                            <td className="border-r border-[#1C1917]/25 px-4 py-3.5">
                              <p className="font-extrabold text-ink-primary">{row.system}</p>
                              <p className="mt-0.5 font-mono text-[11px] text-ink-secondary">{row.owner}</p>
                            </td>
                            <td className="border-r border-[#1C1917]/25 px-4 py-3.5 leading-relaxed text-ink-secondary">
                              {row.existingScope}
                            </td>
                            <td className="bg-[#E6F4F1]/45 px-4 py-3.5 leading-relaxed font-semibold text-ink-primary">
                              {row.garansikuGap}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 02: JALAN CEK FISIK 5 TAHAP + BUKTI FOTO DITEMPEL LAKBAN */}
        <section
          id="alur-kerja"
          className="scroll-mt-20 border-y-2 border-[#1C1917] bg-[#F5F1E6] py-14 sm:py-18"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <span
                className="masking-tape inline-block px-3 py-1 font-mono text-[11px] font-extrabold uppercase"
                style={{ transform: 'rotate(0.8deg)' }}
              >
                BAB 02 • PROSEDUR CEK FISIK A SAMPAI Z
              </span>
              <h2 className="mt-3 text-[28px] leading-tight font-extrabold tracking-tight text-ink-primary sm:text-[35px]">
                Dari tempelan lakban di dinding hingga pelepasan dana retensi di bank.
              </h2>
            </div>

            <div className="mt-9 grid gap-9 lg:grid-cols-12 lg:items-start">
              {/* Left: 5 Printed Form Rows with Masking-Tape Step Tags */}
              <ol className="space-y-3.5 lg:col-span-7">
                {WORKFLOW_PHASES.map((phase) => (
                  <li
                    key={phase.tape}
                    className="card-swift relative p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="masking-tape px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#991B1B]"
                        style={{ transform: 'rotate(-1.5deg)' }}
                      >
                        {phase.tape}
                      </span>
                      <span className="rounded-[2px] border border-[#1C1917]/30 bg-[#EFECE4] px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-ink-secondary">
                        {phase.copyOwner}
                      </span>
                    </div>
                    <h3 className="mt-2.5 text-[17px] font-extrabold text-ink-primary">{phase.title}</h3>
                    <p className="mt-1 text-[14px] leading-relaxed text-ink-secondary">{phase.detail}</p>
                  </li>
                ))}
              </ol>

              {/* Right: Taped Photo Comparison Form */}
              <div className="lg:sticky lg:top-24 lg:col-span-5">
                <div className="ncr-sheet-pink p-5 sm:p-6" style={{ boxShadow: '4px 4px 0 rgba(136, 19, 55, 0.2)' }}>
                  <div className="flex items-center justify-between gap-2 border-b border-[#881337]/30 pb-2.5">
                    <span className="font-mono text-[10.5px] font-extrabold text-[#881337] uppercase">
                      LAMPIRAN BUKTI FISIK • PARAF DUA ARAH
                    </span>
                    <span className="rubber-stamp text-[9.5px] text-[#0F5D4E] bg-[#E6F4F1]">
                      WAJIB UJI GESER
                    </span>
                  </div>

                  <h3 className="mt-3 text-[20px] leading-snug font-extrabold text-ink-primary">
                    Pengembang tidak bisa menutup tiket tanpa paraf terima penghuni.
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-secondary">
                    Geser garis pembanding pada berkas <span className="font-mono font-extrabold text-ink-primary">#GK-2026-0138</span>. Bila hasil tambalan masih lembap, penghuni menekan <strong className="text-ink-primary">Ajukan Ulang</strong> dan arloji SLA asli tidak di-reset.
                  </p>

                  {sampleBeforeAfterTicket && sampleBeforeAfterTicket.afterPhoto && (
                    <div className="mt-4">
                      <BeforeAfterSlider
                        leftSrc={resolvePhotoSrc(sampleBeforeAfterTicket.beforePhoto.photoUrl)}
                        rightSrc={resolvePhotoSrc(sampleBeforeAfterTicket.afterPhoto.photoUrl)}
                        leftLabel="SEBELUM (PEMBELI)"
                        rightLabel="SESUDAH (TUKANG)"
                        leftTime={formatShortDateTime(sampleBeforeAfterTicket.beforePhoto.capturedAt)}
                        rightTime={formatShortDateTime(sampleBeforeAfterTicket.afterPhoto.capturedAt)}
                        ariaLabel="Geser untuk membandingkan foto sebelum dan sesudah perbaikan kamar mandi"
                        leftAlt="Foto kondisi awal rembesan air dinding kamar mandi sebelum diperbaiki"
                        rightAlt="Foto kondisi dinding kamar mandi sesudah pelapisan waterproofing"
                      />
                    </div>
                  )}

                  <div className="perforated-top mt-4 pt-3 text-[12.5px] leading-relaxed text-ink-secondary">
                    <strong className="text-ink-primary">Adil bagi kedua pihak:</strong> Pembeli terlindungi dari klaim selesai fiktif, sedangkan pengembang terlindungi dari tuntutan di luar masa garansi atau akibat renovasi mandiri.
                  </div>

                  <button
                    type="button"
                    onClick={() => onEnterSimulation('BUYER')}
                    className="btn-swift-accent mt-4 flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[14px] font-extrabold"
                  >
                    <span>Paraf atau Tolak Tiket #GK-2026-0138 di Lembar Kuning</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 03: CYANOTYPE ARCHITECTURAL BLUEPRINT DIAGRAM */}
        <section id="arsitektur" className="scroll-mt-20 border-b-2 border-[#1C1917] bg-[#102A49] py-14 text-white sm:py-18">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <span className="inline-block rounded-[2px] border border-[#93C5FD] bg-[#193B66] px-2.5 py-1 font-mono text-[11px] font-extrabold tracking-wider text-[#BAE6FD] uppercase">
                  BAB 03 • CETAK BIRU ARSITEKTUR TEKNIS
                </span>
                <h2 className="mt-2.5 text-[28px] leading-tight font-extrabold tracking-tight sm:text-[34px]">
                  Ringan di ponsel penghuni, ketat di meja audit perbankan.
                </h2>
              </div>
              <p className="text-[14.5px] leading-relaxed text-slate-200 lg:col-span-5">
                Sidik jari gambar 64-bit dihitung langsung di perangkat tanpa server AI berbiaya tinggi, sementara seluruh aturan retensi diuji otomatis dengan 115 pengujian unit &amp; properti.
              </p>
            </div>

            {/* Cyanotype Blueprint Sheet with Drafting Title Block */}
            <div className="mt-8 rounded-[4px] border-2 border-[#93C5FD]/60 bg-[#0D233E] p-3 sm:p-5">
              <svg
                viewBox="0 0 960 256"
                className="h-auto w-full"
                role="img"
                aria-label="Cetak Biru Sistem GaransiKu: Lembar Kuning Pembeli dengan 9x8 dHash dan antrean offline IndexedDB mengalir ke Mesin Inti Verifikasi dan SLA berjangkar ID Konstruksi SiPetruk, meneruskan tembusan ke Lembar Merah Muda Developer dan Lembar Putih Bank BTN"
              >
                <defs>
                  <pattern id="cyanotype-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M20 0H0V20" fill="none" stroke="rgba(147, 197, 253, 0.12)" strokeWidth="0.8" />
                  </pattern>
                </defs>
                <rect width="960" height="256" fill="url(#cyanotype-grid)" stroke="#93C5FD" strokeWidth="2" />

                {/* Node 1: Yellow Copy Buyer */}
                <rect x="24" y="32" width="214" height="178" fill="#13335A" stroke="#FDE68A" strokeWidth="2" />
                <rect x="24" y="32" width="214" height="26" fill="#FDE68A" />
                <text x="36" y="49" fill="#1C1917" fontFamily="monospace" fontSize="11" fontWeight="800">
                  LEMBAR 3 • KUNING (PWA)
                </text>
                <text x="36" y="82" fill="#FFFFFF" fontFamily="sans-serif" fontSize="15" fontWeight="700">
                  Pegangan Pembeli MBR
                </text>
                <text x="36" y="108" fill="#E2E8F0" fontFamily="monospace" fontSize="11.5">
                  + Kamera &amp; lakban denah
                </text>
                <text x="36" y="130" fill="#E2E8F0" fontFamily="monospace" fontSize="11.5">
                  + Kanvas 9x8 dHash 64-bit
                </text>
                <text x="36" y="152" fill="#E2E8F0" fontFamily="monospace" fontSize="11.5">
                  + Antrean IndexedDB offline
                </text>
                <text x="36" y="174" fill="#E2E8F0" fontFamily="monospace" fontSize="11.5">
                  + Kunci jam foto capturedAt
                </text>

                {/* Arrow 1 -> 2 */}
                <path d="M238 122H312" stroke="#FDE68A" strokeWidth="2" strokeDasharray="6 4" />
                <polygon points="312,117 322,122 312,127" fill="#FDE68A" />

                {/* Node 2: Pure Domain Core */}
                <rect x="324" y="22" width="308" height="198" fill="#09192E" stroke="#93C5FD" strokeWidth="2" />
                <rect x="324" y="22" width="308" height="26" fill="#93C5FD" />
                <text x="338" y="39" fill="#09192E" fontFamily="monospace" fontSize="11" fontWeight="800">
                  MESIN KARBON TEMBUSAN (SRC/CORE)
                </text>
                <text x="338" y="74" fill="#FFFFFF" fontFamily="sans-serif" fontSize="16" fontWeight="700">
                  Verifikasi Bukti &amp; Arloji SLA
                </text>
                <rect x="338" y="88" width="280" height="30" fill="#13335A" stroke="#5EEAD4" strokeWidth="1.2" />
                <text x="350" y="107" fill="#5EEAD4" fontFamily="monospace" fontSize="11.5" fontWeight="700">
                  JANGKAR: ID KONSTRUKSI SiPETRUK
                </text>
                <text x="338" y="142" fill="#E2E8F0" fontFamily="monospace" fontSize="11.5">
                  + Jarak Hamming 64-bit (&gt;=85% duplikat)
                </text>
                <text x="338" y="164" fill="#E2E8F0" fontFamily="monospace" fontSize="11.5">
                  + SLA P1 (3h), P2 (7h), P3 (14h)
                </text>
                <text x="338" y="186" fill="#E2E8F0" fontFamily="monospace" fontSize="11.5">
                  + Kunci paraf selesai dua arah
                </text>

                {/* Arrows 2 -> 3A & 3B */}
                <path d="M632 80H706" stroke="#FADCE4" strokeWidth="2" />
                <polygon points="706,75 716,80 706,85" fill="#FADCE4" />
                <path d="M632 168H706" stroke="#FFFFFF" strokeWidth="2" />
                <polygon points="706,163 716,168 706,173" fill="#FFFFFF" />

                {/* Node 3A: Pink Copy Developer */}
                <rect x="718" y="28" width="218" height="90" fill="#13335A" stroke="#FADCE4" strokeWidth="2" />
                <rect x="718" y="28" width="218" height="24" fill="#FADCE4" />
                <text x="730" y="44" fill="#881337" fontFamily="monospace" fontSize="10.5" fontWeight="800">
                  LEMBAR 2 • MERAH MUDA
                </text>
                <text x="730" y="74" fill="#FFFFFF" fontFamily="sans-serif" fontSize="14.5" fontWeight="700">
                  SPK Tukang Pengembang
                </text>
                <text x="730" y="96" fill="#CBD5E1" fontFamily="monospace" fontSize="11">
                  Jadwal kerja &amp; foto After
                </text>

                {/* Node 3B: White Original BTN */}
                <rect x="718" y="132" width="218" height="90" fill="#13335A" stroke="#FCFBF8" strokeWidth="2" />
                <rect x="718" y="132" width="218" height="24" fill="#FCFBF8" />
                <text x="730" y="148" fill="#14284B" fontFamily="monospace" fontSize="10.5" fontWeight="800">
                  LEMBAR 1 • PUTIH ASLI
                </text>
                <text x="730" y="178" fill="#FFFFFF" fontFamily="sans-serif" fontSize="14.5" fontWeight="700">
                  Arsip Agunan Bank BTN
                </text>
                <text x="730" y="200" fill="#CBD5E1" fontFamily="monospace" fontSize="11">
                  Skor 0-100, Retensi &amp; KYG
                </text>

                {/* Blueprint Title Block Footer */}
                <line x1="0" y1="234" x2="960" y2="234" stroke="#93C5FD" strokeWidth="1" />
                <text x="18" y="249" fill="#BAE6FD" fontFamily="monospace" fontSize="10">
                  GAMBAR KERJA: ARSITEKTUR RANGKAP TIGA GARANSIKU  |  UJI OTOMATIS: 115 VITEST &amp; 10 INVARIANTS
                </text>
              </svg>
            </div>
          </div>
        </section>

        {/* SECTION 04: KERTAS KERJA RAB & DAMPAK EKONOMI (N x p x k x e) */}
        <section id="simulasi-dampak" className="scroll-mt-20 py-14 sm:py-18">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-3xl">
                <span
                  className="masking-tape inline-block px-3 py-1 font-mono text-[11px] font-extrabold uppercase"
                  style={{ transform: 'rotate(-0.8deg)' }}
                >
                  BAB 04 • KERTAS KERJA ESTIMASI DAMPAK
                </span>
                <h2 className="mt-3 text-[28px] leading-tight font-extrabold tracking-tight text-ink-primary sm:text-[34px]">
                  Lembar hitung potensi biaya kerusakan lanjutan yang dapat dicegah.
                </h2>
              </div>
              <span className="rubber-stamp bg-[#FFEDD5] text-[11px] text-[#9A3412]">
                LABEL KEJUJURAN: ESTIMASI HIPOTETIS
              </span>
            </div>

            <div className="ncr-sheet-white mt-7 p-5 shadow-[4px_4px_0_rgba(28,25,23,0.18)] sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#1C1917] pb-4">
                <span className="flex items-center gap-2 font-mono text-[12px] font-extrabold text-[#14284B]">
                  <FileSpreadsheet size={17} aria-hidden="true" />
                  FORMULIR SIMULASI SENSITIVITAS (N × p × k × e)
                </span>
                <div role="group" aria-label="Pilih skenario skala unit" className="flex flex-wrap gap-2">
                  {SCENARIO_PRESETS.map((preset) => {
                    const active = activePresetId === preset.id
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applyPreset(preset)}
                        className={`min-h-11 px-3.5 py-2 text-[12.5px] font-extrabold ${
                          active ? 'btn-swift-primary' : 'btn-swift-tinted'
                        }`}
                      >
                        {preset.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="mt-6 grid gap-7 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  <div className="rounded-[3px] border border-[#1C1917]/35 bg-white p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <label htmlFor="input-units" className="text-[13.5px] font-extrabold text-ink-primary">
                        N: Jumlah unit rumah subsidi dalam cakupan
                      </label>
                      <span className="font-mono text-[15px] font-extrabold text-[#14284B] tabular-nums">
                        {`${intFmt.format(unitsCount)} unit`}
                      </span>
                    </div>
                    <input
                      id="input-units"
                      type="range"
                      min={50}
                      max={278868}
                      step={50}
                      value={unitsCount}
                      onChange={(e) => {
                        setActivePresetId('custom')
                        setUnitsCount(Number(e.target.value))
                      }}
                      className="mt-2.5 h-2 w-full accent-[#14284B]"
                    />
                  </div>

                  <div className="rounded-[3px] border border-[#1C1917]/35 bg-white p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <label htmlFor="input-defect-rate" className="text-[13.5px] font-extrabold text-ink-primary">
                        p: Asumsi persentase unit mengalami cacat masa retensi
                      </label>
                      <span className="font-mono text-[15px] font-extrabold text-[#14284B] tabular-nums">
                        {`${defectRatePct}%`}
                      </span>
                    </div>
                    <input
                      id="input-defect-rate"
                      type="range"
                      min={5}
                      max={50}
                      step={1}
                      value={defectRatePct}
                      onChange={(e) => {
                        setActivePresetId('custom')
                        setDefectRatePct(Number(e.target.value))
                      }}
                      className="mt-2.5 h-2 w-full accent-[#14284B]"
                    />
                  </div>

                  <div className="rounded-[3px] border border-[#1C1917]/35 bg-white p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <label htmlFor="input-saved-cost" className="text-[13.5px] font-extrabold text-ink-primary">
                        k: Selisih biaya jika rusak merembet dibanding perbaikan dini
                      </label>
                      <span className="font-mono text-[15px] font-extrabold text-[#14284B] tabular-nums">
                        {rupiahFmt.format(savedPerUnitRp)}
                      </span>
                    </div>
                    <input
                      id="input-saved-cost"
                      type="range"
                      min={500000}
                      max={7500000}
                      step={250000}
                      value={savedPerUnitRp}
                      onChange={(e) => {
                        setActivePresetId('custom')
                        setSavedPerUnitRp(Number(e.target.value))
                      }}
                      className="mt-2.5 h-2 w-full accent-[#14284B]"
                    />
                  </div>

                  <div className="rounded-[3px] border border-[#1C1917]/35 bg-white p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <label htmlFor="input-effectiveness" className="text-[13.5px] font-extrabold text-ink-primary">
                        e: Rasio cacat tertangani tuntas lebih dini berkat SLA &amp; retensi
                      </label>
                      <span className="font-mono text-[15px] font-extrabold text-[#14284B] tabular-nums">
                        {`${earlyResolutionPct}%`}
                      </span>
                    </div>
                    <input
                      id="input-effectiveness"
                      type="range"
                      min={20}
                      max={95}
                      step={5}
                      value={earlyResolutionPct}
                      onChange={(e) => {
                        setActivePresetId('custom')
                        setEarlyResolutionPct(Number(e.target.value))
                      }}
                      className="mt-2.5 h-2 w-full accent-[#14284B]"
                    />
                  </div>
                </div>

                {/* Accounting Ledger Total Box */}
                <div className="flex flex-col justify-between rounded-[4px] border-2 border-[#1C1917] bg-[#FFFBEB] p-5 lg:col-span-5">
                  <div>
                    <div className="flex items-center justify-between border-b-2 border-[#1C1917] pb-2.5">
                      <span className="flex items-center gap-1.5 font-mono text-[11px] font-extrabold text-[#14284B]">
                        <Calculator size={16} aria-hidden="true" />
                        REKAPITULASI SIMULASI
                      </span>
                      <span className="font-mono text-[10px] font-bold text-[#78350F]">PER TAHUN</span>
                    </div>

                    <p className="mt-4 text-[13px] font-semibold text-ink-secondary">
                      Estimasi biaya renovasi berat penghuni &amp; kerusakan aset yang terhindarkan:
                    </p>
                    <p className="mt-1 font-mono text-[28px] leading-tight font-extrabold tracking-tight text-[#0F5D4E] tabular-nums sm:text-[32px]">
                      {rupiahFmt.format(avoidedCostRp)}
                    </p>

                    <dl className="mt-5 divide-y divide-[#1C1917]/20 border-y border-[#1C1917] font-mono text-[12.5px]">
                      <div className="flex items-center justify-between py-2.5">
                        <dt className="text-ink-secondary">Unit mengalami cacat awal</dt>
                        <dd className="font-extrabold text-ink-primary tabular-nums">{`${intFmt.format(affectedUnits)} unit`}</dd>
                      </div>
                      <div className="flex items-center justify-between py-2.5">
                        <dt className="text-ink-secondary">Unit tuntas sebelum merembet</dt>
                        <dd className="font-extrabold text-[#0F5D4E] tabular-nums">{`${intFmt.format(earlyHandledUnits)} unit`}</dd>
                      </div>
                      <div className="flex items-center justify-between py-2.5">
                        <dt className="text-ink-secondary">Limbah puing bongkaran dicegah</dt>
                        <dd className="font-extrabold text-ink-primary tabular-nums">{`~${avoidedDebrisTons} ton`}</dd>
                      </div>
                    </dl>
                  </div>

                  <p className="mt-4 text-[12.5px] leading-relaxed text-ink-secondary">
                    <strong className="text-ink-primary">Skema B2B2C:</strong> Terintegrasi dalam PKS Developer-BTN sehingga pengembang bermargin tipis terdorong patuh demi kelancaran pencairan dana retensi.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 05: PINTU SIMULASI 3 LEMBAR TEMBUSAN KARBON */}
        <section
          id="ruang-simulasi"
          className="scroll-mt-20 border-t-2 border-[#1C1917] bg-[#DBD3C3] py-14 sm:py-18"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <span
                className="masking-tape inline-block px-3 py-1 font-mono text-[11px] font-extrabold uppercase"
                style={{ transform: 'rotate(1deg)' }}
              >
                BAB 05 • BUKA BERKAS TEMBUSAN SIMULASI
              </span>
              <h2 className="mt-3 text-[28px] leading-tight font-extrabold tracking-tight text-ink-primary sm:text-[35px]">
                Tiga lembar warna kertas, satu sumber kebenaran yang saling menembus.
              </h2>
              <p className="mt-2.5 text-[15.5px] leading-relaxed text-ink-secondary">
                Sebagaimana kertas karbon NCR, apa pun yang diketik atau ditempel pada satu lembar langsung tercetak di kedua lembar lainnya lengkap dengan alat rekayasa simulasi juri.
              </p>
            </div>

            {/* 4 Simulation Engineering Features */}
            <div className="mt-6 grid gap-3 rounded-[4px] border-2 border-[#1C1917] bg-[#FCFBF8] p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex items-start gap-2.5">
                <FastForward size={18} className="mt-0.5 shrink-0 text-[#14284B]" aria-hidden="true" />
                <div>
                  <p className="font-mono text-[12px] font-extrabold text-ink-primary uppercase">Lompatan Tanggal</p>
                  <p className="text-[12px] text-ink-secondary">Majukan +7 / +30 hari untuk menguji batas SLA dan habisnya masa retensi.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <CopyCheck size={18} className="mt-0.5 shrink-0 text-[#991B1B]" aria-hidden="true" />
                <div>
                  <p className="font-mono text-[12px] font-extrabold text-ink-primary uppercase">Uji Duplikat 94%</p>
                  <p className="text-[12px] text-ink-secondary">Picu stempel peringatan merah untuk bukti foto daur ulang #GK-2026-0089.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <WifiOff size={18} className="mt-0.5 shrink-0 text-[#0F5D4E]" aria-hidden="true" />
                <div>
                  <p className="font-mono text-[12px] font-extrabold text-ink-primary uppercase">Mode Susah Sinyal</p>
                  <p className="text-[12px] text-ink-secondary">Uji antrean laporan lokal di HP penghuni dan sinkronisasi otomatis.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <RotateCcw size={18} className="mt-0.5 shrink-0 text-ink-primary" aria-hidden="true" />
                <div>
                  <p className="font-mono text-[12px] font-extrabold text-ink-primary uppercase">Reset Berkas</p>
                  <p className="text-[12px] text-ink-secondary">Pulihkan seluruh lembar BAST dan jam simulasi ke kondisi awal.</p>
                </div>
              </div>
            </div>

            {/* 3 Physical Carbon Copy Role Sheets */}
            <div className="mt-8 grid gap-6 lg:grid-cols-3">
              {/* Sheet 3: YELLOW BUYER */}
              <article className="ncr-sheet-yellow flex flex-col justify-between overflow-hidden shadow-[4px_4px_0_#78350F]">
                <div>
                  <div className="flex items-center justify-between border-b-2 border-[#78350F] bg-[#FDE68A] px-5 py-3">
                    <span className="flex items-center gap-1.5 font-mono text-[11px] font-extrabold text-[#78350F]">
                      <Smartphone size={15} aria-hidden="true" />
                      LEMBAR 3 • KUNING
                    </span>
                    <span className="font-mono text-[11px] font-extrabold text-[#1C1917] tabular-nums">
                      {`SISA ${warranty.remainingDays} HARI`}
                    </span>
                  </div>

                  <div className="p-5">
                    <h3 className="text-[21px] font-extrabold text-ink-primary">
                      1. Berkas Pembeli MBR (PWA)
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-ink-secondary">
                      Pegangan warga pemilik rumah: periksa sertifikat BAST bermaterai, tempel lakban cacat di denah Tipe 36/60, kirim foto 3 langkah, dan paraf hasil perbaikan tukang.
                    </p>
                    <p className="perforated-top mt-4 pt-3 font-mono text-[11.5px] font-bold text-[#78350F] tabular-nums">
                      {`UNIT AKTIF: ${activeUnit.sipetrukId} • ${awaitingBuyerTotal} MENUNGGU PARAF`}
                    </p>
                  </div>
                </div>

                <div className="p-5 pt-0">
                  <button
                    type="button"
                    onClick={() => onEnterSimulation('BUYER')}
                    className="btn-swift-accent flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[14px] font-extrabold"
                  >
                    <span>Buka Lembar Kuning (Pembeli)</span>
                  </button>
                </div>
              </article>

              {/* Sheet 2: PINK DEVELOPER */}
              <article className="ncr-sheet-pink flex flex-col justify-between overflow-hidden shadow-[4px_4px_0_#881337]">
                <div>
                  <div className="flex items-center justify-between border-b-2 border-[#881337] bg-[#FADCE4] px-5 py-3">
                    <span className="flex items-center gap-1.5 font-mono text-[11px] font-extrabold text-[#881337]">
                      <HardHat size={15} aria-hidden="true" />
                      LEMBAR 2 • MERAH MUDA
                    </span>
                    <span className="font-mono text-[11px] font-extrabold text-[#991B1B] tabular-nums">
                      {`${openCriticalTotal} P1 KRITIS`}
                    </span>
                  </div>

                  <div className="p-5">
                    <h3 className="text-[21px] font-extrabold text-ink-primary">
                      2. Berkas Developer Mitra
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-ink-secondary">
                      Tembusan perintah kerja pengembang: kelola daftar cacat lintas blok, terbitkan SPK tukang lapangan, tempel foto selesai perbaikan, dan pantau syarat cair retensi.
                    </p>
                    <p className="perforated-top mt-4 pt-3 font-mono text-[11.5px] font-bold text-[#881337] tabular-nums">
                      {`TOTAL TIKET: ${state.tickets.length} • ${state.developers.length} PENGEMBANG MITRA`}
                    </p>
                  </div>
                </div>

                <div className="p-5 pt-0">
                  <button
                    type="button"
                    onClick={() => onEnterSimulation('DEVELOPER')}
                    className="btn-swift-primary flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[14px] font-extrabold"
                  >
                    <span>Buka Lembar Merah Muda (Developer)</span>
                  </button>
                </div>
              </article>

              {/* Sheet 1: WHITE BANK BTN */}
              <article className="ncr-sheet-white flex flex-col justify-between overflow-hidden shadow-[4px_4px_0_#1C1917]">
                <div>
                  <div className="flex items-center justify-between border-b-2 border-[#1C1917] bg-[#EFECE4] px-5 py-3">
                    <span className="flex items-center gap-1.5 font-mono text-[11px] font-extrabold text-[#14284B]">
                      <Landmark size={15} aria-hidden="true" />
                      LEMBAR 1 • PUTIH ASLI
                    </span>
                    <span className="font-mono text-[11px] font-extrabold text-[#9A3412] tabular-nums">
                      {`${earlyWarnings.length} SINYAL AUDIT`}
                    </span>
                  </div>

                  <div className="p-5">
                    <h3 className="text-[21px] font-extrabold text-ink-primary">
                      3. Berkas Asli Bank BTN
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-ink-secondary">
                      Arsip induk bank penyalur KPR: pantau memo peringatan dini agunan, buku skor mutu pengembang (0-100), dan rekomendasi pelepasan retensi 5% serta kuota KYG.
                    </p>
                    <p className="perforated-top mt-4 pt-3 font-mono text-[11.5px] font-bold text-[#0F5D4E] tabular-nums">
                      {`LAYAK CAIR RETENSI: ${scorecards.filter((s) => s.retentionReleaseEligible).length} DARI ${scorecards.length} MITRA`}
                    </p>
                  </div>
                </div>

                <div className="p-5 pt-0">
                  <button
                    type="button"
                    onClick={() => onEnterSimulation('BTN')}
                    className="btn-swift-primary flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[14px] font-extrabold"
                  >
                    <span>Buka Lembar Putih Asli (Bank BTN)</span>
                  </button>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* SECTION 06: LAMPIRAN PASAL TANYA JAWAB (FAQ) */}
        <section id="faq" className="scroll-mt-20 border-t-2 border-[#1C1917] bg-[#FCFBF8] py-14 sm:py-18">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <span
              className="masking-tape inline-block px-3 py-1 font-mono text-[11px] font-extrabold uppercase"
              style={{ transform: 'rotate(-0.6deg)' }}
            >
              BAB 06 • LAMPIRAN PENJELASAN KONTRAK &amp; SISTEM
            </span>
            <h2 className="mt-3 text-[28px] leading-tight font-extrabold tracking-tight text-ink-primary sm:text-[32px]">
              Pasal tanya jawab seputar penerapan GaransiKu.
            </h2>

            <div className="mt-7 divide-y-2 divide-[#1C1917] border-2 border-[#1C1917] bg-white">
              {FAQ_ITEMS.map((item) => (
                <details key={item.clause} className="group px-5 py-4 open:bg-[#FFFDF4]">
                  <summary className="flex min-h-11 list-none items-center justify-between gap-4 text-[15.5px] font-extrabold text-ink-primary">
                    <span className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-[2px] border border-[#1C1917] bg-[#EFECE4] px-2 py-0.5 font-mono text-[10.5px] font-extrabold text-[#14284B]">
                        {item.clause}
                      </span>
                      <span>{item.q}</span>
                    </span>
                    <ChevronDown
                      size={20}
                      aria-hidden="true"
                      className="shrink-0 text-ink-secondary transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <p className="perforated-top mt-3 pt-3 text-[14px] leading-relaxed text-ink-secondary">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Archival Dossier Footer */}
      <footer className="border-t-2 border-[#1C1917] bg-[#1C1917] py-10 text-[#E7E5E4]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <p className="font-mono text-[16px] font-extrabold text-[#FDE68A]">
                GARANSIKU • BERKAS BAST RANGKAP TIGA DIGITAL
              </p>
              <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-[#D6D3D1]">
                Karya purwarupa fungsional untuk kompetisi <strong className="text-white">BTN Housingpreneur Batch 3 (2026)</strong>, Kelompok Mahasiswa, Kategori Housing Innovation. Nama perusahaan dan tiket di dalam simulasi merupakan data simulasi pilot.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onEnterSimulation('BUYER')}
                className="pressable min-h-11 rounded-[3px] border border-[#FDE68A] bg-[#FDE68A] px-3.5 py-2 font-mono text-[12px] font-extrabold text-[#1C1917]"
              >
                Lembar Kuning (Pembeli)
              </button>
              <button
                type="button"
                onClick={() => onEnterSimulation('DEVELOPER')}
                className="pressable min-h-11 rounded-[3px] border border-[#FADCE4] bg-[#FADCE4] px-3.5 py-2 font-mono text-[12px] font-extrabold text-[#1C1917]"
              >
                Lembar Pink (Developer)
              </button>
              <button
                type="button"
                onClick={() => onEnterSimulation('BTN')}
                className="pressable min-h-11 rounded-[3px] border border-white bg-[#FCFBF8] px-3.5 py-2 font-mono text-[12px] font-extrabold text-[#1C1917]"
              >
                Lembar Putih (Bank BTN)
              </button>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-5 font-mono text-[11.5px] text-[#A8A29E]">
            <span className="flex items-center gap-1.5">
              <Clock size={14} aria-hidden="true" />
              SUMBER DATA MAKRO: BPS STATISTIK PERUMAHAN 2026 &amp; REALISASI FLPP BP TAPERA 2025
            </span>
            <span>MELENGKAPI SIPETRUK • AKU HUNI • BENAR-PKP</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
