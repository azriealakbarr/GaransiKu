import { useState } from 'react'
import {
  Building2,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Clock,
  CopyCheck,
  FastForward,
  Home,
  Layers,
  Menu,
  Play,
  RotateCcw,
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
import { ClusterSiteplan, SiteplanLegend, plotStatusFor } from '../siteplan/ClusterSiteplan'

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
  unitNote: string
  defectRatePct: number
  savedPerUnitRp: number
  earlyResolutionPct: number
}

const SCENARIO_PRESETS: readonly ScenarioPreset[] = [
  {
    id: 'pilot',
    label: '1. Pilot 1 Klaster (100 Unit)',
    units: 100,
    unitNote: 'Target uji coba awal pada 1 klaster developer mitra BTN',
    defectRatePct: 22,
    savedPerUnitRp: 2_500_000,
    earlyResolutionPct: 70,
  },
  {
    id: 'regional',
    label: '2. Ekspansi Kanwil (10.000 Unit)',
    units: 10_000,
    unitNote: 'Cakupan portofolio aktif beberapa proyek KPR subsidi regional',
    defectRatePct: 20,
    savedPerUnitRp: 2_500_000,
    earlyResolutionPct: 65,
  },
  {
    id: 'national',
    label: '3. Skala Realisasi FLPP 2025 (278.868 Unit)',
    units: 278_868,
    unitNote: 'Acuan volume realisasi FLPP nasional tahun 2025 (BP Tapera / Bisnis.com)',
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
    garansikuGap: 'Meneruskan ID Konstruksi SiPetruk menjadi Paspor Rumah aktif selama 90 sampai 180 hari setelah BAST.',
  },
  {
    system: 'Aku Huni & MBR Rating',
    owner: 'BP Tapera',
    existingScope: 'Laporan mandiri status keterhunian berkala dan ulasan bintang untuk developer, bank, dan PSU.',
    garansikuGap: 'Mengubah keluhan fisik menjadi tiket kerja tukang per titik denah dengan bukti foto sebelum dan sesudah.',
  },
  {
    system: 'BENAR-PKP',
    owner: 'Kementerian PKP',
    existingScope: 'Kanal pengaduan publik lintas lembaga berbasis nomor tiket.',
    garansikuGap: 'Mengikat SLA perbaikan bertingkat (P1/P2/P3), konfirmasi dua arah penghuni, dan syarat verifikasi retensi BTN.',
  },
] as const

const WORKFLOW_PHASES = [
  {
    code: 'Fase 01',
    title: 'Serah Terima BAST & Aktivasi Paspor Unit',
    actor: 'Bank BTN + Developer + Pembeli',
    detail:
      'Saat Berita Acara Serah Terima (BAST) ditandatangani, stiker QR unit mengaktifkan Paspor Rumah berjangkar ID Konstruksi SiPetruk dan memulai hitung mundur masa retensi pemeliharaan (90 hingga 180 hari sesuai PKS).',
  },
  {
    code: 'Fase 02',
    title: 'Tangkapan Bukti Lapangan & Antrean Offline',
    actor: 'Pembeli Rumah Subsidi (PWA)',
    detail:
      'Warga memotret cacat bangunan langsung dari browser HP tanpa perlu instal aplikasi berat dan menandai koordinat di denah Tipe 36/60. Bila sinyal klaster lemah, laporan tersimpan di IndexedDB dengan mengunci waktu foto diambil (capturedAt).',
  },
  {
    code: 'Fase 03',
    title: 'Pemeriksaan Sidik Jari Visual 64-bit & Triase SLA',
    actor: 'Mesin Verifikasi GaransiKu',
    detail:
      'Setiap foto dipindai dengan difference-hash 64-bit (jarak Hamming) guna mendeteksi foto daur ulang antar-unit (>=85% kemiripan). Sistem memetakan SLA tegas: Kritis P1 (3 hari), Mayor P2 (7 hari), dan Minor P3 (14 hari).',
  },
  {
    code: 'Fase 04',
    title: 'Eksekusi Tukang & Penutupan Dua Arah',
    actor: 'Developer Mitra -> Konfirmasi Pembeli',
    detail:
      'Developer menugaskan teknisi dan mengunggah foto sesudah perbaikan. Developer tidak bisa menutup tiket secara sepihak: status baru berpindah ke Selesai setelah pembeli memeriksa slider perbandingan dan menekan Terima & Tutup.',
  },
  {
    code: 'Fase 05',
    title: 'Skor Mutu Developer & Verifikasi Dana Retensi KPR',
    actor: 'Divisi Risiko & Kredit BTN',
    detail:
      'Data kepatuhan SLA, tiket kritis terbuka, dan temuan duplikat teragregasi otomatis menjadi Skor Mutu Developer (0-100) sebagai acuan pelepasan dana retensi pemeliharaan dan evaluasi kuota Kredit Yasa Griya (KYG) proyek berikutnya.',
  },
] as const

const FAQ_ITEMS = [
  {
    q: 'Apakah GaransiKu menggantikan aplikasi pemerintah seperti Aku Huni atau BENAR-PKP?',
    a: 'Tidak. GaransiKu memosisikan diri sebagai lapisan eksekusi teknis yang melengkapi sistem pemerintah. SiPetruk menjaga kualitas sebelum akad, Aku Huni memantau keterhunian dan rating kepuasan, BENAR-PKP menampung pengaduan publik, sedangkan GaransiKu mengelola alur kerja perbaikan tukang per unit hingga verifikasi dana retensi di bank penyalur.',
  },
  {
    q: 'Margin developer rumah subsidi sangat tipis. Mengapa developer bersedia patuh pada sistem ini?',
    a: 'Kunci insentifnya ada pada mekanisme dana retensi KPR di Bank BTN dan kuota pembiayaan proyek berikutnya (KYG). Dalam skema B2B2C bersama BTN, kelancaran verifikasi pelepasan dana retensi masa pemeliharaan dan peringkat mitra developer dikaitkan langsung dengan ketuntasan tiket cacat kritis (P1) dan kepatuhan SLA.',
  },
  {
    q: 'Bagaimana GaransiKu melindungi developer jujur dari klaim kerusakan akibat renovasi mandiri penghuni?',
    a: 'Paspor Rumah mencatat tanggal BAST resmi, cakupan komponen bawaan developer, foto kondisi awal, serta lokasi titik pada denah standar Tipe 36/60. Kerusakan pada area yang sudah dibongkar/direnovasi mandiri oleh penghuni atau dilaporkan melewati batas masa retensi otomatis ditolak oleh aturan domain.',
  },
  {
    q: 'Bagaimana jika lokasi perumahan subsidi baru belum memiliki sinyal internet yang stabil?',
    a: 'Portal Pembeli dibangun dengan arsitektur PWA offline-first. Saat tidak ada sinyal, laporan beserta sidik jari foto disimpan ke antrean lokal perangkat (IndexedDB). Kelayakan masa garansi divalidasi berdasarkan timestamp saat foto diambil (capturedAt), bukan saat sinyal kembali, sehingga hak garansi pembeli di hari-hari terakhir retensi tetap terlindungi.',
  },
  {
    q: 'Apakah deteksi duplikat foto dan klasifikasi keparahan memerlukan biaya server AI mahal?',
    a: 'Tidak. Ekstraksi sidik jari visual 64-bit difference-hash (kanvas grayscale 9x8) berjalan langsung di browser perangkat pengguna dan dibandingkan menggunakan jarak Hamming 64-bit yang ringan, cepat, deterministik, dan hemat biaya operasional untuk skala ratusan ribu unit FLPP.',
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

  // Impact simulator state (transparent hypothetical scenarios)
  const [activePresetId, setActivePresetId] = useState<string>('pilot')
  const [unitsCount, setUnitsCount] = useState<number>(SCENARIO_PRESETS[0].units)
  const [defectRatePct, setDefectRatePct] = useState<number>(SCENARIO_PRESETS[0].defectRatePct)
  const [savedPerUnitRp, setSavedPerUnitRp] = useState<number>(SCENARIO_PRESETS[0].savedPerUnitRp)
  const [earlyResolutionPct, setEarlyResolutionPct] = useState<number>(SCENARIO_PRESETS[0].earlyResolutionPct)

  const [heroUnitId, setHeroUnitId] = useState<string | null>(null)

  const effectiveNow = getEffectiveNow(state, now)
  const buyerUnit = getActiveUnit(state) ?? state.units[0]
  const activeUnit = state.units.find((u) => u.sipetrukId === heroUnitId) ?? buyerUnit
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
  // Conservative material debris estimate: ~85 kg puing bongkaran plester/atap/keramik dicegah per unit tertangani dini
  const avoidedDebrisTons = ((earlyHandledUnits * 85) / 1000).toFixed(1)

  const clusterPlots = state.units
    .filter((u) => u.projectName === buyerUnit.projectName)
    .map((u) => plotStatusFor(u, state.tickets))
  const buyerWarranty = getWarrantyStatus(buyerUnit, effectiveNow)
  const buyerPins = state.tickets.filter((t) => t.sipetrukId === buyerUnit.sipetrukId).length
  const heroTagNote = `${buyerWarranty.remainingDays}/${buyerWarranty.retentionDays} HARI \u00B7 ${buyerPins} PIN`
  const selectHeroUnit = (unit: { sipetrukId: string }) => {
    setHeroUnitId(unit.sipetrukId)
    setSelectedHeroTicket(null)
    document.getElementById('kavling-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const previewTicket = selectedHeroTicket ?? unitTickets.find((t) => t.severity === 'CRITICAL') ?? unitTickets[0]

  return (
    <div className="min-h-dvh bg-[#F3F6FD] text-ink-primary">
      {/* Top Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b-[1.5px] border-[#0A1E52] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <a
            href="#beranda"
            className="flex min-h-11 items-center gap-3 rounded-xl px-1 text-left"
            aria-label="GaransiKu: Kembali ke atas halaman"
          >
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] bg-[#0057FF] text-white"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="3" y="3" width="8" height="8" stroke="currentColor" strokeWidth="1.8" />
                <rect x="13" y="3" width="8" height="8" stroke="currentColor" strokeWidth="1.8" />
                <rect x="3" y="13" width="8" height="8" stroke="currentColor" strokeWidth="1.8" />
                <rect x="13" y="13" width="8" height="8" fill="#E30613" stroke="currentColor" strokeWidth="1.8" />
              </svg>
            </span>
            <span>
              <span className="font-display block text-[24px] leading-none font-bold text-[#0A1E52]">
                GaransiKu
              </span>
              <span className="mt-0.5 block text-[11px] font-semibold text-ink-secondary">
                Paspor Mutu & Retensi Rumah Subsidi
              </span>
            </span>
          </a>

          <nav aria-label="Navigasi bagian halaman" className="hidden items-center gap-1 md:flex">
            <a
              href="#urgensi"
              className="min-h-11 px-3 py-2.5 text-[14px] font-bold text-ink-secondary underline-offset-[6px] transition-colors hover:text-[#0057FF] hover:underline"
            >
              Urgensi & Ekosistem
            </a>
            <a
              href="#alur-kerja"
              className="min-h-11 px-3 py-2.5 text-[14px] font-bold text-ink-secondary underline-offset-[6px] transition-colors hover:text-[#0057FF] hover:underline"
            >
              Alur A-Z
            </a>
            <a
              href="#arsitektur"
              className="min-h-11 px-3 py-2.5 text-[14px] font-bold text-ink-secondary underline-offset-[6px] transition-colors hover:text-[#0057FF] hover:underline"
            >
              Arsitektur
            </a>
            <a
              href="#simulasi-dampak"
              className="min-h-11 px-3 py-2.5 text-[14px] font-bold text-ink-secondary underline-offset-[6px] transition-colors hover:text-[#0057FF] hover:underline"
            >
              Hitungan Dampak
            </a>
            <a
              href="#faq"
              className="min-h-11 px-3 py-2.5 text-[14px] font-bold text-ink-secondary underline-offset-[6px] transition-colors hover:text-[#0057FF] hover:underline"
            >
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEnterSimulation()}
              className="btn-swift-primary inline-flex min-h-11 items-center gap-2 px-4 py-2.5 text-[14px] font-bold"
            >
              <Play size={16} aria-hidden="true" />
              <span>Simulasi 3 Peran</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-landing-nav"
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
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
            className="border-t border-slate-900/8 bg-white px-4 py-3 md:hidden"
          >
            <ul className="flex flex-col gap-1">
              {[
                ['#urgensi', 'Urgensi & Posisi Ekosistem'],
                ['#alur-kerja', 'Alur Kerja Sistem A sampai Z'],
                ['#arsitektur', 'Arsitektur & Verifikasi Foto'],
                ['#simulasi-dampak', 'Simulator Dampak Ekonomi'],
                ['#ruang-simulasi', 'Pintu Simulasi 3 Peran'],
                ['#faq', 'Pertanyaan Umum (FAQ)'],
              ].map(([href, label]) => (
                <li key={href}>
                  <a
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-11 items-center rounded-xl px-3 text-[15px] font-semibold text-ink-primary hover:bg-slate-900/5"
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
        {/* HERO: the cluster siteplan is the page's opening sheet */}
        <section className="siteplan-paper border-b-[1.5px] border-[#0A1E52] pt-6 pb-10 sm:pt-10 sm:pb-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="legend-box grid overflow-hidden lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
              {/* Legend panel, part 1: title and primary action */}
              <div className="order-1 border-b-[1.5px] border-[#0A1E52] p-5 sm:p-7 lg:col-span-5 lg:row-start-1 lg:border-r-[1.5px] lg:border-b-0 lg:pb-0">
                <h1 className="text-[36px] leading-[0.95] font-bold text-[#0A1E52] sm:text-[54px] lg:text-[60px]">
                  Rumah subsidi yang tetap layak setelah serah terima kunci.
                </h1>

                <p className="mt-5 hidden max-w-[60ch] sm:block text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
                  Pemerintah telah menjaga kelayakan konstruksi <strong className="font-bold text-ink-primary">sebelum akad</strong> melalui SiPetruk.{' '}
                  <strong className="font-bold text-ink-primary">GaransiKu</strong> mengawal{' '}
                  <strong className="font-bold text-ink-primary">90 hingga 180 hari masa pemeliharaan pasca-BAST</strong> lewat tiket perbaikan berbukti foto per ID Konstruksi, SLA tukang terukur, konfirmasi dua arah penghuni, dan sinyal kelayakan pelepasan dana retensi KPR bagi Bank BTN.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-3 sm:mt-6">
                  <button
                    type="button"
                    onClick={() => onEnterSimulation('BUYER')}
                    className="btn-swift-primary inline-flex min-h-12 items-center gap-2.5 px-6 py-3 text-[16px]"
                  >
                    <Play size={18} aria-hidden="true" />
                    <span>Buka Ruang Simulasi Interaktif</span>
                  </button>
                  <a
                    href="#alur-kerja"
                    className="inline-flex min-h-12 items-center px-2 py-3 text-[15px] font-bold text-[#0057FF] underline underline-offset-4 hover:text-[#0047D1]"
                  >
                    Pelajari Cara Kerja A sampai Z
                  </a>
                </div>
              </div>

              {/* Legend panel, part 2: role shortcuts and the map key (sits under the map on phones) */}
              <div className="order-3 p-5 sm:p-7 lg:col-span-5 lg:row-start-2 lg:border-r-[1.5px] lg:border-b-0 lg:pt-0">
                <p className="mb-5 max-w-[60ch] sm:hidden text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
                  Pemerintah telah menjaga kelayakan konstruksi <strong className="font-bold text-ink-primary">sebelum akad</strong> melalui SiPetruk.{' '}
                  <strong className="font-bold text-ink-primary">GaransiKu</strong> mengawal{' '}
                  <strong className="font-bold text-ink-primary">90 hingga 180 hari masa pemeliharaan pasca-BAST</strong> lewat tiket perbaikan berbukti foto per ID Konstruksi, SLA tukang terukur, konfirmasi dua arah penghuni, dan sinyal kelayakan pelepasan dana retensi KPR bagi Bank BTN.
                </p>
                <div className="border-t border-[#C6D3F2] pt-4 lg:mt-6">
                  <p className="text-[13px] font-bold text-ink-secondary">Lompat langsung ke peran:</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[14px]">
                    <button
                      type="button"
                      onClick={() => onEnterSimulation('BUYER')}
                      className="btn-swift-tinted min-h-11 px-3.5 py-2"
                    >
                      1. Pembeli MBR (PWA)
                    </button>
                    <button
                      type="button"
                      onClick={() => onEnterSimulation('DEVELOPER')}
                      className="btn-swift-tinted min-h-11 px-3.5 py-2"
                    >
                      2. Developer Mitra
                    </button>
                    <button
                      type="button"
                      onClick={() => onEnterSimulation('BTN')}
                      className="btn-swift-tinted min-h-11 px-3.5 py-2"
                    >
                      3. Eksekutif BTN
                    </button>
                  </div>
                </div>

                <div className="mt-6 border-t border-[#C6D3F2] pt-4">
                  <p className="font-display text-[15px] font-bold tracking-[0.06em] text-[#0A1E52] uppercase">Keterangan</p>
                  <SiteplanLegend className="mt-2" showMine />
                </div>
              </div>

              {/* The siteplan itself */}
              <div className="order-2 flex flex-col border-b-[1.5px] border-[#0A1E52] bg-[#F3F6FD] lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1 lg:border-b-0">
                <div className="sm:hidden">
                  <ClusterSiteplan
                    title={`Siteplan ${buyerUnit.projectName}, Blok A dan B. Ketuk kavling terpantau untuk membuka Paspor Rumah.`}
                    plots={clusterPlots}
                    highlightId={buyerUnit.sipetrukId}
                    highlightNote={heroTagNote}
                    roadName="Jl. Harmoni Raya"
                    onSelect={selectHeroUnit}
                    crop="west"
                  />
                </div>
                <div className="hidden sm:block">
                  <ClusterSiteplan
                    title={`Siteplan ${buyerUnit.projectName}. Ketuk kavling terpantau untuk membuka Paspor Rumah.`}
                    plots={clusterPlots}
                    highlightId={buyerUnit.sipetrukId}
                    highlightNote={heroTagNote}
                    roadName="Jl. Harmoni Raya"
                    onSelect={selectHeroUnit}
                  />
                </div>
                {/* Drawing title block */}
                <dl className="mt-auto grid grid-cols-2 border-t-[1.5px] border-[#0A1E52] bg-white text-[12px] sm:grid-cols-4">
                  <div className="border-r border-[#C6D3F2] px-3 py-2">
                    <dt className="text-ink-muted">Proyek</dt>
                    <dd className="font-display text-[15px] font-bold text-ink-primary uppercase">{activeUnit.projectName}</dd>
                  </div>
                  <div className="border-[#C6D3F2] px-3 py-2 sm:border-r">
                    <dt className="text-ink-muted">Lokasi</dt>
                    <dd className="font-bold text-ink-primary">{activeUnit.address.split(', ')[1] ?? activeUnit.address}</dd>
                  </div>
                  <div className="border-t border-r border-[#C6D3F2] px-3 py-2 sm:border-t-0">
                    <dt className="text-ink-muted">Tipe unit</dt>
                    <dd className="font-mono font-semibold text-ink-primary">{activeUnit.unitType}</dd>
                  </div>
                  <div className="border-t border-[#C6D3F2] px-3 py-2 sm:border-t-0">
                    <dt className="text-ink-muted">Status data</dt>
                    <dd className="font-bold text-[#0A1E52]">Data Simulasi Pilot</dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Sourced facts, printed as a plan's notes table */}
            <dl className="mt-6 grid border-[1.5px] border-[#0A1E52] bg-white sm:grid-cols-3">
              <div className="border-b border-[#C6D3F2] p-4 sm:border-r sm:border-b-0">
                <dt className="text-[13px] font-bold text-ink-secondary">Realisasi FLPP 2025</dt>
                <dd className="font-display mt-1 text-[34px] leading-none font-bold text-[#0057FF] tabular-nums">
                  278.868 <span className="text-[18px]">unit</span>
                </dd>
                <p className="mt-2 text-[13px] leading-snug text-ink-secondary">
                  Senilai Rp34,64 triliun. Volume penyaluran tinggi menuntut pengawasan mutu pasca-akad (Sumber: BP Tapera / Bisnis.com).
                </p>
              </div>
              <div className="border-b border-[#C6D3F2] p-4 sm:border-r sm:border-b-0">
                <dt className="text-[13px] font-bold text-ink-secondary">Backlog Kelayakan Hunian</dt>
                <dd className="font-display mt-1 text-[34px] leading-none font-bold text-[#0A1E52] tabular-nums">24,03%</dd>
                <p className="mt-2 text-[13px] leading-snug text-ink-secondary">
                  Setara ~18,01 juta rumah tangga menghuni rumah belum layak, di samping 9,29 juta backlog kepemilikan (Sumber: BPS 2026).
                </p>
              </div>
              <div className="p-4">
                <dt className="text-[13px] font-bold text-ink-secondary">Jendela Kritis Pasca-BAST</dt>
                <dd className="font-display mt-1 text-[34px] leading-none font-bold text-[#0A1E52] tabular-nums">
                  90-180 <span className="text-[18px]">hari</span>
                </dd>
                <p className="mt-2 text-[13px] leading-snug text-ink-secondary">
                  Masa retensi pemeliharaan konstruksi dalam BAST/PKS tempat cacat awal wajib diperbaiki pengembang (asumsi kerja, menunggu verifikasi regulasi).
                </p>
              </div>
            </dl>

            {/* Kavling detail sheet: the plot the map points at */}
            <div id="kavling-detail" className="mt-6 scroll-mt-24 grid gap-0 border-[1.5px] border-[#0A1E52] bg-white lg:grid-cols-12">
              <div className="border-b-[1.5px] border-[#0A1E52] p-4 sm:p-5 lg:col-span-5 lg:border-r-[1.5px] lg:border-b-0">
                <h2 className="text-[24px] leading-tight font-bold text-ink-primary uppercase">
                  {`Detail kavling ${activeUnit.address.split(',')[0].replace('Blok ', '')}`}
                </h2>
                <p className="mt-1 mb-4 text-[14px] text-ink-secondary">Paspor Rumah dan denah cacat Tipe 36/60. Data Simulasi Pilot.</p>
                <PasporWalletCard
                  unit={activeUnit}
                  warranty={warranty}
                  developerName={activeDeveloper?.name ?? 'Developer Mitra BTN'}
                  onCopy={onCopySipetruk}
                />
              </div>

              <div className="p-4 sm:p-5 lg:col-span-7">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-[14px] font-bold text-ink-primary">Ketuk pin pada denah untuk inspeksi tiket unit:</p>
                  <span className="font-mono text-[12px] font-semibold text-ink-secondary tabular-nums">
                    {`${unitTickets.length} titik tercatat`}
                  </span>
                </div>

                <FloorplanCanvas
                  tickets={unitTickets}
                  mode="view"
                  onSelectTicket={(ticket) => setSelectedHeroTicket(ticket)}
                />

                {previewTicket && (
                  <div className="mt-3 border-t-[1.5px] border-[#0A1E52] pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[12px] font-bold text-ink-secondary">{previewTicket.id}</span>
                        <SeverityBadge severity={previewTicket.severity} />
                        <SlaBadge status={getTicketSlaStatus(previewTicket, effectiveNow)} />
                      </div>
                      <span className="font-mono text-[12px] font-semibold text-ink-secondary tabular-nums">
                        {formatSlaCountdown(previewTicket, effectiveNow)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[15px] font-bold text-ink-primary">
                      {`${previewTicket.title} (${previewTicket.room})`}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] text-ink-secondary">{`Status: ${STATUS_LABEL[previewTicket.status]}`}</span>
                      <button
                        type="button"
                        onClick={() => onEnterSimulation('BUYER')}
                        className="btn-swift-accent min-h-11 px-3.5 py-2 text-[14px]"
                      >
                        Tindak Lanjuti di Simulasi
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: URGENSI & MATRIKS POSISI EKOSISTEM PEMERINTAH */}
        <section id="urgensi" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <h2 className="text-[34px] leading-[1.02] font-bold uppercase text-ink-primary sm:text-[46px]">
                  Mengapa rumah lolos akad masih sering mengalami renovasi dini?
                </h2>
                <p className="mt-4 text-[16px] leading-relaxed text-ink-secondary">
                  Temuan lapangan Kementerian PKP di berbagai klaster Jabodetabek serta kajian arsitektur menunjukkan pola berulang pada sebagian rumah subsidi: keramik retak, rembesan dinding kamar mandi, atap bocor saat hujan deras, dan pipa sanitasi tidak optimal dalam bulan-bulan pertama dihuni.
                </p>

                <div className="mt-6 space-y-3">
                  <div className="card-swift p-4">
                    <h3 className="text-[15px] font-bold text-ink-primary">
                      Bagi Pembeli MBR: Klaim lisan lewat chat tidak berbekas
                    </h3>
                    <p className="mt-1 text-[14px] leading-relaxed text-ink-secondary">
                      Keluhan ke pengawas lapangan sering diulur hingga masa garansi 90 hari lewat, memaksa keluarga berpenghasilan rendah berutang lagi untuk renovasi dini.
                    </p>
                  </div>

                  <div className="card-swift p-4">
                    <h3 className="text-[15px] font-bold text-ink-primary">
                      Bagi Bank BTN: Risiko penurunan mutu agunan KPR tenor 15-20 tahun
                    </h3>
                    <p className="mt-1 text-[14px] leading-relaxed text-ink-secondary">
                      Kerusakan struktural dini yang dibiarkan meningkatkan risiko rumah ditinggalkan penghuni (tidak dihuni) dan memicu kredit bermasalah di masa depan.
                    </p>
                  </div>
                </div>
              </div>

              <div id="ekosistem" className="lg:col-span-7">
                <div className="card-swift overflow-hidden">
                  <div className="border-b border-slate-900/8 bg-[#0057FF] px-5 py-4 text-white sm:px-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[17px] font-bold">
                        Matriks Posisi: Melengkapi Kanal Pemerintah yang Sudah Ada
                      </h3>
                      <span className="rounded-[2px] bg-white/15 px-3 py-1 text-[12px] font-semibold">
                        Integrasi Non-Tumpang Tindih
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] text-white/85">
                      Pemerintah sudah memiliki kanal pra-akad, pemantauan keterhunian, dan pengaduan. GaransiKu mengisi ruang eksekusi perbaikan terukur per ID unit.
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[14px]">
                      <thead>
                        <tr className="border-b border-slate-900/10 bg-slate-50 font-display text-[15px] font-bold tracking-[0.04em] text-ink-secondary uppercase">
                          <th scope="col" className="px-5 py-3.5">
                            Sistem Eksisting
                          </th>
                          <th scope="col" className="px-5 py-3.5">
                            Fungsi Saat Ini
                          </th>
                          <th scope="col" className="px-5 py-3.5 text-[#0047D1]">
                            Nilai Tambah GaransiKu
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-900/8">
                        {ECOSYSTEM_ROWS.map((row) => (
                          <tr key={row.system} className="align-top">
                            <td className="px-5 py-4">
                              <p className="font-bold text-ink-primary">{row.system}</p>
                              <p className="mt-0.5 text-[12px] font-medium text-ink-secondary">{row.owner}</p>
                            </td>
                            <td className="px-5 py-4 leading-relaxed text-ink-secondary">{row.existingScope}</td>
                            <td className="bg-teal-900/[0.03] px-5 py-4 leading-relaxed font-semibold text-ink-primary">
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

        {/* SECTION 3: ALUR KERJA A SAMPAI Z + INTERACTIVE BEFORE/AFTER */}
        <section id="alur-kerja" className="scroll-mt-20 border-y-[1.5px] border-[#0A1E52] bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <h2 className="text-[34px] leading-[1.02] font-bold uppercase text-ink-primary sm:text-[46px]">
                Lima tahap tertutup dari serah terima kunci hingga pelepasan dana retensi.
              </h2>
            </div>

            <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-start">
              {/* 5-Phase Vertical Architectural Stepper */}
              <ol className="relative space-y-4 lg:col-span-7">
                {WORKFLOW_PHASES.map((phase, idx) => (
                  <li
                    key={phase.code}
                    className=" relative rounded-2xl border border-slate-900/8 bg-[#F5F7FD] p-5 transition-colors hover:border-[#0057FF]/25"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-[12px] font-extrabold text-[#0057FF]">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0057FF] text-[11px] text-white tabular-nums">
                          {idx + 1}
                        </span>
                        {phase.code}
                      </span>
                      <span className="rounded-[2px] bg-slate-900/6 px-3 py-1 text-[12px] font-semibold text-ink-secondary">
                        {phase.actor}
                      </span>
                    </div>
                    <h3 className="mt-2.5 text-[17px] font-bold text-ink-primary">{phase.title}</h3>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-ink-secondary">{phase.detail}</p>
                  </li>
                ))}
              </ol>

              {/* Right Sticky Card: Live Draggable Two-Way Verification */}
              <div className="lg:sticky lg:top-24 lg:col-span-5">
                <div className="card-swift p-5 sm:p-6">
                  <h3 className="text-[28px] leading-tight font-bold text-ink-primary uppercase">
                    Developer tidak dapat menutup tiket secara sepihak.
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink-secondary">
                    Geser pembatas foto pada sampel tiket <span className="font-mono font-bold text-ink-primary">#GK-2026-0138</span> di bawah ini. Jika hasil kerja tukang masih merembes, penghuni cukup menekan{' '}
                    <strong className="text-ink-primary">Ajukan Ulang</strong> tanpa me-reset arloji SLA asli.
                  </p>

                  {sampleBeforeAfterTicket && sampleBeforeAfterTicket.afterPhoto && (
                    <div className="mt-4">
                      <BeforeAfterSlider
                        leftSrc={resolvePhotoSrc(sampleBeforeAfterTicket.beforePhoto.photoUrl)}
                        rightSrc={resolvePhotoSrc(sampleBeforeAfterTicket.afterPhoto.photoUrl)}
                        leftLabel="SEBELUM PERBAIKAN"
                        rightLabel="SESUDAH PERBAIKAN"
                        leftTime={formatShortDateTime(sampleBeforeAfterTicket.beforePhoto.capturedAt)}
                        rightTime={formatShortDateTime(sampleBeforeAfterTicket.afterPhoto.capturedAt)}
                        ariaLabel="Geser untuk membandingkan foto sebelum dan sesudah perbaikan kamar mandi"
                        leftAlt="Foto kondisi awal rembesan air dinding kamar mandi sebelum diperbaiki"
                        rightAlt="Foto kondisi dinding kamar mandi sesudah pelapisan waterproofing"
                      />
                    </div>
                  )}

                  <div className="mt-4 rounded-2xl bg-slate-900/[0.04] p-3.5 text-[13px] leading-relaxed text-ink-secondary">
                    <strong className="text-ink-primary">Perlindungan seimbang:</strong> Penghuni terlindungi dari penutupan tiket sepihak, sementara developer terlindungi dari klaim di luar masa garansi atau kerusakan akibat bongkar-pasang mandiri penghuni.
                  </div>

                  <button
                    type="button"
                    onClick={() => onEnterSimulation('BUYER')}
                    className="btn-swift-accent mt-4 flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[15px] font-bold"
                  >
                    <span>Uji Konfirmasi Tiket #GK-2026-0138 di Portal Pembeli</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: ARSITEKTUR SISTEM & KEAMANAN BUKTI (Blueprint Contrast Stage) */}
        <section id="arsitektur" className="scroll-mt-20 bg-[#041C52] py-16 text-white sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <h2 className="text-[34px] leading-[1.02] font-bold uppercase sm:text-[46px]">
                  Dirancang ringan untuk HP penghuni, deterministik untuk audit perbankan.
                </h2>
              </div>
              <p className="text-[15px] leading-relaxed text-slate-200 lg:col-span-5">
                Tanpa ketergantungan server mahal: ekstraksi sidik jari gambar berjalan di perangkat, sedangkan mesin aturan garansi dan SLA diuji dengan 115 pengujian otomatis berbasis properti.
              </p>
            </div>

            {/* Inline SVG Architecture Blueprint */}
            <div className="mt-10 overflow-hidden rounded-3xl border border-white/15 bg-[#0039A8] p-4 sm:p-6">
              <svg
                viewBox="0 0 960 250"
                className="h-auto w-full"
                role="img"
                aria-label="Diagram Arsitektur GaransiKu: dari PWA Pembeli Offline-First menuju Mesin Domain Verifikasi dHash dan SLA, terhubung ke ID Konstruksi SiPetruk, lalu menyuplai Dashboard Developer dan Analitik Risiko BTN"
              >
                

                {/* Node 1: Buyer PWA */}
                <rect x="24" y="38" width="210" height="174" rx="2" fill="#0039A8" stroke="#B9CDFF" strokeWidth="1.5" />
                <text x="44" y="70" fill="#B9CDFF" fontFamily="JetBrains Mono, monospace" fontSize="11" fontWeight="700">
                  LAPISAN LAPANGAN
                </text>
                <text x="44" y="95" fill="#FFFFFF" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="16" fontWeight="700">
                  PWA Pembeli MBR
                </text>
                <text x="44" y="122" fill="#BFCBE6" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="12">
                  • Kamera langsung & pin denah
                </text>
                <text x="44" y="144" fill="#BFCBE6" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="12">
                  • Kanvas 9x8 dHash (64-bit)
                </text>
                <text x="44" y="166" fill="#BFCBE6" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="12">
                  • Antrean offline IndexedDB
                </text>
                <text x="44" y="188" fill="#BFCBE6" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="12">
                  • Kunci waktu foto capturedAt
                </text>

                {/* Connector 1 -> 2 */}
                <path d="M234 125H308" stroke="#B9CDFF" strokeWidth="2.5" strokeDasharray="5 4" />
                <polygon points="308,120 318,125 308,130" fill="#B9CDFF" />

                {/* Node 2: Core Engine */}
                <rect x="320" y="24" width="310" height="202" rx="2" fill="#041C52" stroke="#B9CDFF" strokeWidth="1.8" />
                <text x="342" y="56" fill="#B9CDFF" fontFamily="JetBrains Mono, monospace" fontSize="11" fontWeight="700">
                  MESIN DOMAIN MURNI (SRC/CORE)
                </text>
                <text x="342" y="82" fill="#FFFFFF" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="17" fontWeight="700">
                  Verifikasi, SLA & Paspor Unit
                </text>
                <rect x="342" y="96" width="266" height="32" rx="8" fill="rgba(0,87,255,0.25)" stroke="rgba(185,205,255,0.4)" />
                <text x="354" y="116" fill="#B9CDFF" fontFamily="JetBrains Mono, monospace" fontSize="12" fontWeight="700">
                  Jangkar: ID Konstruksi SiPetruk
                </text>
                <text x="342" y="152" fill="#DCE3F3" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="12">
                  • Jarak Hamming 64-bit (ambang duplikat 85%)
                </text>
                <text x="342" y="174" fill="#DCE3F3" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="12">
                  • Kalkulasi SLA P1 (3h), P2 (7h), P3 (14h)
                </text>
                <text x="342" y="196" fill="#DCE3F3" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="12">
                  • State machine penutupan dua arah
                </text>

                {/* Connectors 2 -> 3A & 3B */}
                <path d="M630 85H704" stroke="#B9CDFF" strokeWidth="2.2" />
                <polygon points="704,80 714,85 704,90" fill="#B9CDFF" />
                <path d="M630 168H704" stroke="#FDBFC2" strokeWidth="2.2" />
                <polygon points="704,163 714,168 704,173" fill="#FDBFC2" />

                {/* Node 3A: Developer */}
                <rect x="716" y="30" width="220" height="92" rx="2" fill="#0039A8" stroke="rgba(255,255,255,0.28)" />
                <text x="734" y="56" fill="#B9CDFF" fontFamily="JetBrains Mono, monospace" fontSize="11" fontWeight="700">
                  MITRA PENGEMBANG
                </text>
                <text x="734" y="78" fill="#FFFFFF" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="15" fontWeight="700">
                  Dashboard SLA Developer
                </text>
                <text x="734" y="100" fill="#BFCBE6" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="12">
                  Penugasan tukang & bukti After
                </text>

                {/* Node 3B: BTN */}
                <rect x="716" y="134" width="220" height="92" rx="2" fill="#0039A8" stroke="#FDBFC2" strokeWidth="1.4" />
                <text x="734" y="160" fill="#FDBFC2" fontFamily="JetBrains Mono, monospace" fontSize="11" fontWeight="700">
                  BANK PENYALUR KPR
                </text>
                <text x="734" y="182" fill="#FFFFFF" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="15" fontWeight="700">
                  Analitik Agunan & Retensi BTN
                </text>
                <text x="734" y="204" fill="#BFCBE6" fontFamily="Atkinson Hyperlegible, sans-serif" fontSize="12">
                  Skor 0-100, Early Warning & KYG
                </text>
              </svg>
            </div>

            <dl className="mt-8 grid border-[1.5px] border-white/60 md:grid-cols-3">
              <div className="border-b border-white/25 p-5 md:border-b-0 md:border-r">
                <dt className="text-[22px] leading-tight font-bold uppercase" style={{ fontFamily: 'var(--font-display)' }}>Deteksi Foto Daur Ulang</dt>
                <dd className="mt-1.5 text-[14px] leading-relaxed text-slate-200">
                  <span className="font-mono text-[12px] text-[#B9CDFF]">64-bit Perceptual dHash.</span> Mencegah oknum memakai ulang foto perbaikan unit lain atau laporan ganda. Kemiripan visual dihitung per bit secara transparan dan dapat diperiksa berdampingan.
                </dd>
              </div>
              <div className="border-b border-white/25 p-5 md:border-b-0 md:border-r">
                <dt className="text-[22px] leading-tight font-bold uppercase" style={{ fontFamily: 'var(--font-display)' }}>Validasi Waktu Ambil Foto</dt>
                <dd className="mt-1.5 text-[14px] leading-relaxed text-slate-200">
                  <span className="font-mono text-[12px] text-[#B9CDFF]">Anti-Hangus Masa Retensi.</span> Jika warga memotret kerusakan pada hari ke-99 saat sinyal mati dan baru tersinkron pada hari ke-101, sistem tetap mengesahkan klaim berdasarkan waktu potret asli.
                </dd>
              </div>
              <div className="border-b border-white/25 p-5 md:border-b-0">
                <dt className="text-[22px] leading-tight font-bold uppercase" style={{ fontFamily: 'var(--font-display)' }}>Cegah Bongkar-Muat Limbah</dt>
                <dd className="mt-1.5 text-[14px] leading-relaxed text-slate-200">
                  <span className="font-mono text-[12px] text-[#B9CDFF]">Aspek Keberlanjutan.</span> Menutup rembesan pipa atau bocor atap dalam 3-7 hari pertama mencegah pelapukan rangka dan pembongkaran dinding masif yang menghasilkan puing konstruksi.
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* SECTION 5: SIMULATOR TRANSPARAN HITUNGAN DAMPAK (Slide 7 Formula) */}
        <section id="simulasi-dampak" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-3xl">
                <h2 className="text-[34px] leading-[1.02] font-bold uppercase text-ink-primary sm:text-[46px]">
                  Kalkulator skenario biaya kerusakan lanjutan yang dapat dihindari.
                </h2>
              </div>
              <span className="rounded-[2px] border border-amber-700/25 bg-amber-500/12 px-3.5 py-1.5 text-[12px] font-bold text-[#970611]">
                Label Kejujuran Data: Estimasi Hipotetis Berbasis Asumsi Terbuka
              </span>
            </div>

            <div className="card-swift mt-8 p-5 sm:p-8">
              {/* Preset Scenario Buttons */}
              <div role="group" aria-label="Pilih skenario skala unit" className="flex flex-wrap gap-2">
                {SCENARIO_PRESETS.map((preset) => {
                  const active = activePresetId === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyPreset(preset)}
                      className={`min-h-11 px-4 py-2.5 text-[13px] font-bold ${
                        active ? 'btn-swift-primary' : 'btn-swift-tinted'
                      }`}
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>

              <div className="mt-7 grid gap-8 lg:grid-cols-12">
                {/* Sliders */}
                <div className="space-y-5 lg:col-span-7">
                  <div className="rounded-2xl bg-[#F5F7FD] p-4 border border-[#C6D3F2]">
                    <div className="flex items-baseline justify-between gap-2">
                      <label htmlFor="input-units" className="text-[14px] font-bold text-ink-primary">
                        N: Jumlah unit rumah subsidi dalam cakupan
                      </label>
                      <span className="font-mono text-[16px] font-extrabold text-[#0057FF] tabular-nums">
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
                      className="mt-3 h-2 w-full accent-[#0057FF]"
                    />
                    <p className="mt-1 text-[12px] text-ink-secondary">
                      Dari skala pilot 50-100 unit hingga rekor realisasi FLPP 2025 (278.868 unit).
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F5F7FD] p-4 border border-[#C6D3F2]">
                    <div className="flex items-baseline justify-between gap-2">
                      <label htmlFor="input-defect-rate" className="text-[14px] font-bold text-ink-primary">
                        p: Asumsi persentase unit mengalami cacat masa retensi
                      </label>
                      <span className="font-mono text-[16px] font-extrabold text-[#0057FF] tabular-nums">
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
                      className="mt-3 h-2 w-full accent-[#0057FF]"
                    />
                    <p className="mt-1 text-[12px] text-ink-secondary">
                      Parameter hipotetis yang akan divalidasi langsung pada proyek pilot bulan ke-3 s.d. ke-5.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F5F7FD] p-4 border border-[#C6D3F2]">
                    <div className="flex items-baseline justify-between gap-2">
                      <label htmlFor="input-saved-cost" className="text-[14px] font-bold text-ink-primary">
                        k: Selisih biaya jika kerusakan dibiarkan merembet dibanding perbaikan dini
                      </label>
                      <span className="font-mono text-[16px] font-extrabold text-[#0057FF] tabular-nums">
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
                      className="mt-3 h-2 w-full accent-[#0057FF]"
                    />
                    <p className="mt-1 text-[12px] text-ink-secondary">
                      Estimasi penghematan bongkar plafon/dinding/keramik per unit bila ditangani pada gejala awal.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F5F7FD] p-4 border border-[#C6D3F2]">
                    <div className="flex items-baseline justify-between gap-2">
                      <label htmlFor="input-effectiveness" className="text-[14px] font-bold text-ink-primary">
                        e: Rasio cacat tertangani tuntas lebih dini berkat SLA & retensi
                      </label>
                      <span className="font-mono text-[16px] font-extrabold text-[#0057FF] tabular-nums">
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
                      className="mt-3 h-2 w-full accent-[#0057FF]"
                    />
                  </div>
                </div>

                {/* Output Summary Card */}
                <div className="flex flex-col justify-between rounded-3xl bg-[#0057FF] p-6 text-white lg:col-span-5">
                  <div>
                    <div className="flex items-center gap-2 text-[#B9CDFF]">
                      <Calculator size={18} aria-hidden="true" />
                      <span className="font-mono text-[12px] font-bold uppercase">
                        Rumus: N × p × k × e
                      </span>
                    </div>

                    <p className="mt-4 text-[13px] font-medium text-white/80">
                      Potensi biaya renovasi berat penghuni & kerusakan aset yang dicegah per tahun (estimasi hipotetis):
                    </p>
                    <p className="font-display mt-1.5 text-[40px] leading-none font-bold text-white tabular-nums sm:text-[52px]">
                      {rupiahFmt.format(avoidedCostRp)}
                    </p>

                    <dl className="mt-6 space-y-3 border-t border-white/15 pt-5 text-[14px]">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-white/80">Unit terdampak cacat awal</dt>
                        <dd className="font-mono font-bold tabular-nums">{`${intFmt.format(affectedUnits)} unit`}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-white/80">Unit tuntas sebelum merembet</dt>
                        <dd className="font-mono font-bold text-[#B9CDFF] tabular-nums">
                          {`${intFmt.format(earlyHandledUnits)} unit`}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-white/80">Estimasi limbah puing tercegah</dt>
                        <dd className="font-mono font-bold tabular-nums">{`~${avoidedDebrisTons} ton`}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-6 rounded-2xl bg-white/10 p-4 text-[13px] leading-relaxed text-white/90">
                    <strong className="text-white">Model Bisnis B2B2C:</strong> Modul berlangganan proyek terintegrasi dalam skema PKS Developer-BTN, menjaga kualitas kolateral KPR BTN sekaligus memperlancar verifikasi pencairan retensi pengembang.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: PINTU MASUK RUANG SIMULASI JURI 3 PERAN + REKAYASA SKENARIO */}
        <section
          id="ruang-simulasi"
          className="scroll-mt-20 border-t-[1.5px] bg-[#F3F6FD] border-[#0A1E52] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <h2 className="text-[34px] leading-[1.02] font-bold uppercase text-ink-primary sm:text-[46px]">
                Uji langsung seluruh siklus sistem lengkap dengan rekayasa waktu dan kondisi lapangan.
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-ink-secondary">
                Ketiga tampilan di bawah terhubung ke satu mesin state yang sama secara langsung. Laporan yang Anda kirim sebagai Pembeli otomatis muncul di antrean Developer dan memperbarui Skor Risiko di Bank BTN.
              </p>
            </div>

            {/* 4 Simulation Engineering Features Strip */}
            <div className="mt-8 rounded-2xl border border-slate-900/10 bg-[#F5F7FD] p-5">
              <p className="font-display text-[18px] font-bold text-[#0A1E52] uppercase">
                Panel Rekayasa Simulasi Juri yang Tersedia di Dalam Workspace
              </p>
              <div className="mt-3.5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0057FF]/10 text-[#0057FF]">
                    <FastForward size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[14px] font-bold text-ink-primary">Rekayasa Lompatan Waktu</p>
                    <p className="mt-0.5 text-[12px] leading-snug text-ink-secondary">
                      Majukan +7 atau +30 hari untuk menguji perubahan warna retensi dan pelanggaran SLA otomatis.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-600/12 text-[#BC0510]">
                    <CopyCheck size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[14px] font-bold text-ink-primary">Injeksi Foto Duplikat 94%</p>
                    <p className="mt-0.5 text-[12px] leading-snug text-ink-secondary">
                      Simulasikan unggahan foto daur ulang yang memicu peringatan kemiripan #GK-2026-0089.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700/12 text-[#0047D1]">
                    <WifiOff size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[14px] font-bold text-ink-primary">Mode Offline Klaster</p>
                    <p className="mt-0.5 text-[12px] leading-snug text-ink-secondary">
                      Matikan sinyal untuk melihat laporan masuk ke antrean perangkat dan tersinkron saat kembali online.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900/8 text-ink-primary">
                    <RotateCcw size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[14px] font-bold text-ink-primary">Reset State Seketika</p>
                    <p className="mt-0.5 text-[12px] leading-snug text-ink-secondary">
                      Kembalikan seluruh unit, jam simulasi, dan skor developer ke data awal kapan saja.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 3 Role Launch Cards (Varied Hierarchy: Featured Buyer + 2 Desktop Consoles) */}
            <div className="mt-8 grid gap-6 lg:grid-cols-12">
              {/* Role 1: Pembeli MBR */}
              <article className="flex flex-col justify-between border-[1.5px] border-[#0A1E52] bg-white p-6 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span aria-hidden="true" className="font-display inline-flex h-11 w-11 items-center justify-center border-[1.5px] border-[#0A1E52] bg-white text-[24px] font-bold text-[#0A1E52]">1</span>
                    <span className="rounded-[2px] bg-teal-900/10 px-3 py-1 font-mono text-[12px] font-bold text-[#0047D1] tabular-nums">
                      {`Sisa ${warranty.remainingDays}/${warranty.retentionDays} Hari Retensi`}
                    </span>
                  </div>

                  <h3 className="mt-4 text-[26px] leading-tight font-bold text-ink-primary uppercase">
                    Portal Pembeli MBR (PWA Mobile)
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink-secondary">
                    Antarmuka warga penerima rumah subsidi: cek Kartu Paspor SiPetruk, ketuk pin cacat di Denah Tipe 36/60, kirim laporan 3 langkah dengan pemindaian keaslian foto, dan konfirmasi hasil kerja tukang.
                  </p>

                  <ul className="mt-4 space-y-2 text-[13px] font-medium text-ink-primary">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 size={16} className="shrink-0 text-[#0047D1]" aria-hidden="true" />
                      <span>{`Unit aktif: ${activeUnit.sipetrukId} (${activeUnit.projectName})`}</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 size={16} className="shrink-0 text-[#0047D1]" aria-hidden="true" />
                      <span className="tabular-nums">
                        {`${awaitingBuyerTotal} tiket siap diuji pada slider Sebelum/Sesudah`}
                      </span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onEnterSimulation('BUYER')}
                  className="btn-swift-accent mt-6 flex min-h-12 w-full items-center justify-center gap-2 px-5 text-[15px] font-bold"
                >
                  <Home size={18} aria-hidden="true" />
                  <span>Masuk sebagai Pembeli MBR</span>
                </button>
              </article>

              {/* Roles 2 & 3 Stacked / Side-by-Side */}
              <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
                {/* Role 2: Developer Mitra */}
                <article className="card-swift flex flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span aria-hidden="true" className="font-display inline-flex h-11 w-11 items-center justify-center border-[1.5px] border-[#0A1E52] bg-white text-[24px] font-bold text-[#0A1E52]">2</span>
                      <span
                        className="rounded-[2px] px-3 py-1 font-mono text-[12px] font-bold tabular-nums"
                        style={{ color: '#BC0510', background: '#FFF1F1', border: '1.5px solid #E30613' }}
                      >
                        {`${openCriticalTotal} P1 Kritis Terbuka`}
                      </span>
                    </div>

                    <h3 className="mt-4 text-[24px] leading-tight font-bold text-ink-primary uppercase">
                      Dashboard Developer Mitra
                    </h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-ink-secondary">
                      Meja kerja operasional pengembang: pantau antrean SLA lintas blok, tugaskan tukang lapangan, unggah bukti perbaikan After, dan cek syarat pencairan dana retensi.
                    </p>

                    <dl className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-[#F5F7FD] p-3 text-[12px]">
                      <div>
                        <dt className="text-ink-secondary">Total Tiket Sistem</dt>
                        <dd className="mt-0.5 font-mono text-[15px] font-extrabold text-ink-primary tabular-nums">
                          {state.tickets.length}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-secondary">Developer Sampel</dt>
                        <dd className="mt-0.5 font-mono text-[15px] font-extrabold text-ink-primary tabular-nums">
                          {state.developers.length}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEnterSimulation('DEVELOPER')}
                    className="btn-swift-primary mt-6 flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[14px] font-bold"
                  >
                    <Building2 size={18} aria-hidden="true" />
                    <span>Masuk sebagai Developer</span>
                  </button>
                </article>

                {/* Role 3: Eksekutif BTN */}
                <article className="card-swift flex flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span aria-hidden="true" className="font-display inline-flex h-11 w-11 items-center justify-center border-[1.5px] border-[#0A1E52] bg-white text-[24px] font-bold text-[#0A1E52]">3</span>
                      <span className="rounded-[2px] bg-amber-500/14 px-3 py-1 font-mono text-[12px] font-bold text-[#970611] tabular-nums">
                        {`${earlyWarnings.length} Peringatan Dini`}
                      </span>
                    </div>

                    <h3 className="mt-4 text-[24px] leading-tight font-bold text-ink-primary uppercase">
                      Dashboard Risiko & Agunan BTN
                    </h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-ink-secondary">
                      Konsol eksekutif perbankan: pantau Early Warning lonjakan cacat struktural, peta mutu proyek per Kanwil, dan Skor Mutu Developer untuk keputusan pelepasan retensi & KYG.
                    </p>

                    <dl className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-[#F5F7FD] p-3 text-[12px]">
                      <div>
                        <dt className="text-ink-secondary">Siap Lepas Retensi</dt>
                        <dd className="mt-0.5 font-mono text-[15px] font-extrabold text-[#0047D1] tabular-nums">
                          {`${scorecards.filter((s) => s.retentionReleaseEligible).length} dari ${scorecards.length}`}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-secondary">Unit Terpantau</dt>
                        <dd className="mt-0.5 font-mono text-[15px] font-extrabold text-ink-primary tabular-nums">
                          {state.units.length}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEnterSimulation('BTN')}
                    className="btn-swift-primary mt-6 flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[14px] font-bold"
                  >
                    <Layers size={18} aria-hidden="true" />
                    <span>Masuk sebagai Analis BTN</span>
                  </button>
                </article>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 7: PRODUCT-SPECIFIC FAQ */}
        <section id="faq" className="scroll-mt-20 border-t-[1.5px] border-[#0A1E52] bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-[34px] leading-[1.02] font-bold uppercase text-ink-primary sm:text-[46px]">
              Pertanyaan krusial seputar implementasi GaransiKu.
            </h2>

            <div className="mt-8 space-y-3">
              {FAQ_ITEMS.map((item) => (
                <details
                  key={item.q}
                  className="group rounded-2xl border border-slate-900/10 bg-[#F5F7FD] px-5 py-4 open:bg-white open:shadow-sm"
                >
                  <summary className="flex min-h-11 list-none items-center justify-between gap-4 text-[16px] font-bold text-ink-primary">
                    <span>{item.q}</span>
                    <ChevronDown
                      size={20}
                      aria-hidden="true"
                      className="shrink-0 text-ink-secondary transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <p className="mt-3 border-t border-slate-900/8 pt-3 text-[14px] leading-relaxed text-ink-secondary">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer Landmark */}
      <footer className="border-t border-slate-900/10 bg-[#0A1E52] py-12 text-slate-300">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div>
              <p className="font-display text-[26px] font-bold text-white">GaransiKu</p>
              <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-slate-300">
                Purwarupa fungsional untuk kompetisi <strong className="text-white">BTN Housingpreneur Batch 3 (2026)</strong>, Kelompok Mahasiswa, Kategori Housing Innovation. Seluruh nama pengembang dan tiket di dalam ruang simulasi adalah data simulasi pilot.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onEnterSimulation('BUYER')}
                className="pressable min-h-11 rounded-xl bg-white/10 px-4 py-2 text-[13px] font-bold text-white hover:bg-white/18"
              >
                Simulasi Pembeli
              </button>
              <button
                type="button"
                onClick={() => onEnterSimulation('DEVELOPER')}
                className="pressable min-h-11 rounded-xl bg-white/10 px-4 py-2 text-[13px] font-bold text-white hover:bg-white/18"
              >
                Simulasi Developer
              </button>
              <button
                type="button"
                onClick={() => onEnterSimulation('BTN')}
                className="pressable min-h-11 rounded-xl bg-[#0047D1] px-4 py-2 text-[13px] font-bold text-white hover:brightness-110"
              >
                Simulasi Bank BTN
              </button>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-[12px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <Clock size={14} aria-hidden="true" />
              Sumber data makro: BPS Statistik Perumahan 2026 & Realisasi FLPP BP Tapera 2025.
            </span>
            <span>Melengkapi ekosistem SiPetruk, Aku Huni, dan BENAR-PKP.</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
