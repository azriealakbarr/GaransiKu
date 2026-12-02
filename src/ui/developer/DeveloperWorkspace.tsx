import { useEffect, useMemo, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  FileWarning,
  HardHat,
  Search,
  Stamp,
  Upload,
  UserCheck,
  Wrench,
} from 'lucide-react'
import { SIMULATED_DUPLICATE_HASH, SIMULATED_DUPLICATE_URL } from '../../core/initial'
import {
  getDeveloperScorecards,
  getEffectiveNow,
  getTicketSlaStatus,
  hasDuplicateFlag,
} from '../../core/selectors'
import type { AppEvent, AppState, DefectTicket } from '../../core/types'
import {
  computePhotoFingerprint,
  createSamplePhotoDataUrl,
  resolvePhotoSrc,
} from '../../effects/imageHash'
import { BeforeAfterSlider } from '../buyer/BeforeAfterSlider'
import { SeverityBadge, SlaBadge, VerificationPill } from '../buyer/badges'
import { DuplicateCompareModal } from '../buyer/DuplicateCompareModal'
import { FloorplanCanvas } from '../buyer/FloorplanCanvas'
import {
  STATUS_LABEL,
  formatDateTime,
  formatShortDateTime,
  formatSlaCountdown,
} from '../buyer/format'
import type { ToastDraft } from '../shell/notifications'

interface Props {
  state: AppState
  now: number
  preferredDeveloperId?: string | null
  onEvent: (event: AppEvent) => AppState
  onToast: (toast: ToastDraft) => void
  onSwitchToBuyerUnit: (sipetrukId: string) => void
}

type FilterTab = 'ALL' | 'CRITICAL' | 'DUPLICATE' | 'BREACHED' | 'AWAITING_BUYER' | 'RESOLVED'

const FILTER_TABS: ReadonlyArray<{ id: FilterTab; label: string }> = [
  { id: 'ALL', label: 'Semua Berkas' },
  { id: 'CRITICAL', label: 'Kritis P1' },
  { id: 'BREACHED', label: 'Lewat SLA' },
  { id: 'DUPLICATE', label: 'Cek Bukti' },
  { id: 'AWAITING_BUYER', label: 'Menunggu Paraf' },
  { id: 'RESOLVED', label: 'Selesai' },
]

const TECH_PRESETS = ['Pak Darmawan (Sipil & Air)', 'Pak Ridwan (Atap & Struktur)', 'Pak Slamet (Finishing)'] as const

/**
 * Developer Workspace styled as the Pink Carbon-Copy Sheet ("LEMBAR 2: MERAH MUDA - ARSIP PENGEMBANG").
 */
export function DeveloperWorkspace({
  state,
  now,
  preferredDeveloperId,
  onEvent,
  onToast,
  onSwitchToBuyerUnit,
}: Props) {
  const activeUnit = state.units.find((u) => u.sipetrukId === state.activeSipetrukId) ?? state.units[0]
  const [selectedDevId, setSelectedDevId] = useState<string>(
    preferredDeveloperId ?? activeUnit?.developerId ?? state.developers[0]?.id ?? 'dev-harmoni',
  )
  const [filter, setFilter] = useState<FilterTab>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null)
  const [compareTicket, setCompareTicket] = useState<DefectTicket | null>(null)

  const [assigneeInput, setAssigneeInput] = useState('Pak Darmawan (Sipil & Air)')
  const [scheduleNote, setScheduleNote] = useState('Inspeksi lokasi dan perbaikan dijadwalkan esok pagi.')
  const [repairNoteInput, setRepairNoteInput] = useState('')
  const [afterPhotoDraft, setAfterPhotoDraft] = useState<{ hash64: string; photoUrl: string } | null>(null)
  const [hashingPhoto, setHashingPhoto] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (preferredDeveloperId) {
      setSelectedDevId(preferredDeveloperId)
      setFilter('ALL')
    }
  }, [preferredDeveloperId])

  const effectiveNow = getEffectiveNow(state, now)
  const scorecards = getDeveloperScorecards(state, now)
  const currentDeveloper =
    state.developers.find((d) => d.id === selectedDevId) ?? state.developers[0]
  const currentScorecard =
    scorecards.find((s) => s.developerId === currentDeveloper.id) ?? scorecards[0]

  const devTickets = useMemo(
    () => state.tickets.filter((t) => t.developerId === currentDeveloper.id),
    [state.tickets, currentDeveloper.id],
  )

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return devTickets.filter((t) => {
      const sla = getTicketSlaStatus(t, effectiveNow)
      if (filter === 'CRITICAL' && (t.severity !== 'CRITICAL' || t.status === 'RESOLVED')) return false
      if (filter === 'BREACHED' && sla !== 'SLA_BREACHED') return false
      if (filter === 'DUPLICATE' && !hasDuplicateFlag(t)) return false
      if (filter === 'AWAITING_BUYER' && t.status !== 'AWAITING_BUYER_CONFIRMATION') return false
      if (filter === 'RESOLVED' && t.status !== 'RESOLVED') return false

      if (!q) return true
      const unit = state.units.find((u) => u.sipetrukId === t.sipetrukId)
      return (
        t.id.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.room.toLowerCase().includes(q) ||
        t.sipetrukId.toLowerCase().includes(q) ||
        (unit?.projectName.toLowerCase().includes(q) ?? false)
      )
    })
  }, [devTickets, effectiveNow, filter, searchQuery, state.units])

  const selectedTicket =
    filteredTickets.find((t) => t.id === selectedTicketId) ??
    devTickets.find((t) => t.id === selectedTicketId) ??
    filteredTickets[0] ??
    null

  const selectTicket = (ticket: DefectTicket) => {
    setSelectedTicketId(ticket.id)
    setFormError(null)
    setAfterPhotoDraft(null)
    setRepairNoteInput(ticket.repairNote ?? '')
    if (ticket.assigneeName) setAssigneeInput(ticket.assigneeName)
  }

  const onTrackOrTimelyCount = devTickets.filter((t) => {
    const sla = getTicketSlaStatus(t, effectiveNow)
    return sla === 'ON_TRACK' || sla === 'APPROACHING_SLA' || sla === 'RESOLVED_ON_TIME'
  }).length
  const slaCompliancePct =
    devTickets.length > 0 ? Math.round((onTrackOrTimelyCount / devTickets.length) * 100) : 100

  const handleStartRepair = (e: FormEvent) => {
    e.preventDefault()
    if (!selectedTicket) return
    const trimmedAssignee = assigneeInput.trim()
    const trimmedNote = scheduleNote.trim()
    if (!trimmedAssignee) {
      setFormError('Pilih atau isi nama teknisi/tukang lapangan terlebih dahulu.')
      return
    }
    setFormError(null)
    onEvent({
      type: 'START_REPAIR',
      ticketId: selectedTicket.id,
      assigneeName: trimmedAssignee,
      note: trimmedNote || 'Penanganan lapangan dimulai.',
    })
  }

  const handleAfterFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setHashingPhoto(true)
    setFormError(null)
    try {
      const fp = await computePhotoFingerprint(file, effectiveNow)
      setAfterPhotoDraft({ hash64: fp.hash64, photoUrl: fp.photoUrl })
    } catch {
      setFormError('Gagal memproses berkas foto. Silakan coba foto lain.')
    } finally {
      setHashingPhoto(false)
      e.target.value = ''
    }
  }

  const handlePickSampleAfter = async () => {
    if (!selectedTicket) return
    setHashingPhoto(true)
    setFormError(null)
    try {
      const sampleUrl = createSamplePhotoDataUrl(
        'seep',
        `repair-${selectedTicket.id}-${effectiveNow}`,
        true,
      )
      const fp = await computePhotoFingerprint(sampleUrl, effectiveNow)
      setAfterPhotoDraft({ hash64: fp.hash64, photoUrl: fp.photoUrl })
      if (!repairNoteInput.trim()) {
        setRepairNoteInput(
          `Perbaikan ${selectedTicket.room.toLowerCase()} selesai dikerjakan dan diuji fungsi oleh tim lapangan.`,
        )
      }
    } finally {
      setHashingPhoto(false)
    }
  }

  const handlePickDuplicateAfter = () => {
    setFormError(null)
    setAfterPhotoDraft({
      hash64: SIMULATED_DUPLICATE_HASH,
      photoUrl: SIMULATED_DUPLICATE_URL,
    })
    if (!repairNoteInput.trim()) {
      setRepairNoteInput('Klaim perbaikan selesai (simulasi unggah foto daur ulang).')
    }
  }

  const handleSubmitRepairProof = (e: FormEvent) => {
    e.preventDefault()
    if (!selectedTicket) return
    if (!afterPhotoDraft) {
      setFormError('Lampirkan atau pilih bukti foto sesudah perbaikan terlebih dahulu.')
      return
    }
    const note = repairNoteInput.trim()
    if (!note) {
      setFormError('Isi catatan teknis hasil perbaikan agar dapat diparaf pembeli.')
      return
    }
    setFormError(null)
    onEvent({
      type: 'SUBMIT_REPAIR_PROOF',
      ticketId: selectedTicket.id,
      afterPhotoFingerprint: afterPhotoDraft.hash64,
      afterPhotoUrl: afterPhotoDraft.photoUrl,
      repairNote: note,
    })
    setAfterPhotoDraft(null)
    onToast({
      text: `Tembusan bukti ${selectedTicket.id} terkirim • Menunggu paraf pembeli`,
      tone: 'success',
    })
  }

  const riskBadgeStyle =
    currentScorecard.riskCategory === 'HIJAU'
      ? { color: '#0F5D4E', bg: '#E6F4F1', label: 'MITRA HIJAU' }
      : currentScorecard.riskCategory === 'PANTAU'
        ? { color: '#9A3412', bg: '#FFEDD5', label: 'DALAM PANTAUAN' }
        : { color: '#991B1B', bg: '#FEE2E2', label: 'RISIKO TINGGI' }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Main Pink Carbon-Copy Form Sheet */}
      <div className="ncr-sheet-pink overflow-hidden shadow-[6px_6px_0_rgba(136,19,55,0.22)]">
        {/* Printed Pink Carbon Top Banner */}
        <div className="border-b-2 border-[#881337] bg-[#FADCE4] px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#881337]/30 pb-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-extrabold tracking-widest text-[#881337] uppercase">
              <HardHat size={14} aria-hidden="true" />
              TEMBUSAN LEMBAR 2 (MERAH MUDA) • ARSIP SURAT PERINTAH KERJA PENGEMBANG
            </span>
            <span className="font-mono text-[10.5px] font-bold text-[#881337]">
              DATA SIMULASI PILOT
            </span>
          </div>

          <div className="mt-3 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <h1 className="text-[24px] leading-tight font-extrabold tracking-tight text-[#1C1917] sm:text-[30px]">
                {currentDeveloper.name}
              </h1>
              <p className="mt-0.5 text-[13.5px] text-[#44403C]">
                {`${currentDeveloper.kanwil} • Buku kendali SPK tukang lapangan dan kelayakan pelepasan dana retensi KPR BTN.`}
              </p>
            </div>

            <div className="w-full sm:w-auto">
              <label htmlFor="select-developer" className="block font-mono text-[10.5px] font-extrabold text-[#881337] uppercase">
                Ganti Berkas Perusahaan Pengembang:
              </label>
              <select
                id="select-developer"
                value={currentDeveloper.id}
                onChange={(e) => {
                  setSelectedDevId(e.target.value)
                  setSelectedTicketId(null)
                  setFormError(null)
                }}
                className="mt-1 min-h-11 w-full rounded-[3px] border-2 border-[#881337] bg-white px-3 py-1.5 font-mono text-[13px] font-bold text-[#1C1917] sm:min-w-[310px]"
              >
                {state.developers.map((dev) => {
                  const sc = scorecards.find((s) => s.developerId === dev.id)
                  return (
                    <option key={dev.id} value={dev.id}>
                      {`${dev.name} (Skor ${sc?.score ?? 100})`}
                    </option>
                  )
                })}
              </select>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {/* Printed Ledger Summary Row */}
          <section aria-label="Ringkasan kendali retensi pengembang" className="grid gap-4 lg:grid-cols-12">
            {/* Primary Retention Gate Box */}
            <div className="rounded-[3px] border-2 border-[#881337] bg-white p-4 sm:p-5 lg:col-span-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[10.5px] font-extrabold tracking-wider text-[#881337] uppercase">
                    STATUS GERBANG VERIFIKASI RETENSI 5% (TEMBUSAN KE BTN)
                  </p>
                  <h2
                    className="mt-1 text-[19px] leading-snug font-extrabold"
                    style={{ color: currentScorecard.retentionReleaseEligible ? '#0F5D4E' : '#991B1B' }}
                  >
                    {currentScorecard.retentionReleaseEligible
                      ? 'Memenuhi Syarat Pencairan Dana Retensi'
                      : 'Pencairan Retensi Tertahan Sementara'}
                  </h2>
                </div>

                <span
                  className="rubber-stamp text-[10.5px]"
                  style={{
                    color: currentScorecard.retentionReleaseEligible ? '#0F5D4E' : '#991B1B',
                    background: currentScorecard.retentionReleaseEligible ? '#E6F4F1' : '#FEE2E2',
                    transform: 'rotate(-2deg)',
                  }}
                >
                  {currentScorecard.retentionReleaseEligible ? (
                    <CheckCircle2 size={13} aria-hidden="true" />
                  ) : (
                    <AlertTriangle size={13} aria-hidden="true" />
                  )}
                  {currentScorecard.retentionReleaseEligible ? 'LAYAK CAIR' : 'TERTAHAN'}
                </span>
              </div>

              <div className="mt-3.5 grid grid-cols-3 border-[1.5px] border-[#1C1917] text-center">
                <div className="border-r border-[#1C1917] p-2">
                  <p className="font-mono text-[18px] font-extrabold text-ink-primary tabular-nums">
                    {currentScorecard.openCriticalCount}
                  </p>
                  <p className="font-mono text-[10px] font-bold text-ink-secondary uppercase">P1 Kritis Aktif</p>
                </div>
                <div className="border-r border-[#1C1917] p-2">
                  <p className="font-mono text-[18px] font-extrabold text-ink-primary tabular-nums">
                    {currentScorecard.activeBreachedCount}
                  </p>
                  <p className="font-mono text-[10px] font-bold text-ink-secondary uppercase">Aktif Lewat SLA</p>
                </div>
                <div className="p-2">
                  <p className="font-mono text-[18px] font-extrabold text-ink-primary tabular-nums">
                    {currentScorecard.duplicateAlertCount}
                  </p>
                  <p className="font-mono text-[10px] font-bold text-ink-secondary uppercase">Cek Duplikat</p>
                </div>
              </div>
            </div>

            {/* SLA Compliance Ledger Box */}
            <div className="flex flex-col justify-between rounded-[3px] border-2 border-[#881337] bg-white p-4 lg:col-span-3">
              <div>
                <p className="font-mono text-[10.5px] font-extrabold text-[#881337] uppercase">
                  KEPATUHAN SLA PROYEK
                </p>
                <p className="mt-2 font-mono text-[32px] leading-none font-extrabold text-[#14284B] tabular-nums">
                  {`${slaCompliancePct}%`}
                </p>
                <p className="mt-1.5 text-[12.5px] text-ink-secondary tabular-nums">
                  {`${onTrackOrTimelyCount} dari ${devTickets.length} berkas tepat SLA`}
                </p>
              </div>
              <div className="mt-3 h-3 rounded-[2px] border border-[#1C1917] bg-[#EFECE4] p-0.5">
                <div
                  className="h-full"
                  style={{
                    width: `${slaCompliancePct}%`,
                    background: slaCompliancePct >= 80 ? '#0F5D4E' : slaCompliancePct >= 60 ? '#B45309' : '#B91C1C',
                  }}
                />
              </div>
            </div>

            {/* Partner Quality Score Box */}
            <div className="flex flex-col justify-between rounded-[3px] border-2 border-[#881337] bg-white p-4 lg:col-span-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[10.5px] font-extrabold text-[#881337] uppercase">
                    SKOR MUTU MITRA BTN
                  </p>
                  <p className="mt-2 font-mono text-[32px] leading-none font-extrabold text-ink-primary tabular-nums">
                    {currentScorecard.score}
                    <span className="text-[15px] font-bold text-ink-secondary">/100</span>
                  </p>
                </div>
                <span
                  className="rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-extrabold"
                  style={{
                    color: riskBadgeStyle.color,
                    background: riskBadgeStyle.bg,
                    borderColor: riskBadgeStyle.color,
                  }}
                >
                  {riskBadgeStyle.label}
                </span>
              </div>
              <p className="mt-3 font-mono text-[11px] text-ink-secondary tabular-nums">
                {`PENGAJUAN ULANG: ${currentScorecard.totalReopenCount}X • TOTAL: ${currentScorecard.ticketCount} BERKAS`}
              </p>
            </div>
          </section>

          {/* Filter Index Tabs & Search */}
          <section
            aria-label="Filter dan pencarian berkas"
            className="perforated-top mt-6 flex flex-col justify-between gap-3 pt-5 lg:flex-row lg:items-center"
          >
            <div role="tablist" aria-label="Filter status berkas developer" className="flex flex-wrap gap-1.5">
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.id
                let count = 0
                if (tab.id === 'ALL') count = devTickets.length
                else if (tab.id === 'CRITICAL') {
                  count = devTickets.filter((t) => t.severity === 'CRITICAL' && t.status !== 'RESOLVED').length
                } else if (tab.id === 'BREACHED') {
                  count = devTickets.filter((t) => getTicketSlaStatus(t, effectiveNow) === 'SLA_BREACHED').length
                } else if (tab.id === 'DUPLICATE') {
                  count = devTickets.filter((t) => hasDuplicateFlag(t)).length
                } else if (tab.id === 'AWAITING_BUYER') {
                  count = devTickets.filter((t) => t.status === 'AWAITING_BUYER_CONFIRMATION').length
                } else if (tab.id === 'RESOLVED') {
                  count = devTickets.filter((t) => t.status === 'RESOLVED').length
                }

                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={`pressable inline-flex min-h-11 items-center gap-1.5 rounded-[3px] border-[1.5px] px-3 py-1.5 font-mono text-[12px] font-extrabold ${
                      active
                        ? 'border-[#1C1917] bg-[#881337] text-white shadow-[2px_2px_0_#1C1917]'
                        : 'border-[#881337]/50 bg-white text-ink-primary hover:bg-[#FADCE4]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-[2px] px-1.5 py-0.5 text-[10.5px] tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-[#FADCE4] text-[#881337]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <label htmlFor="search-dev-tickets" className="sr-only">
                Cari nomor berkas, ID SiPetruk, atau ruangan
              </label>
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-secondary"
              />
              <input
                id="search-dev-tickets"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari #GK, ID SiPetruk, ruang..."
                className="min-h-11 w-full rounded-[3px] border-[1.5px] border-[#881337] bg-white pr-3 pl-9 font-mono text-[13px] text-ink-primary placeholder:text-ink-muted"
              />
            </div>
          </section>

          {/* Master-Detail Work-Order Ledger */}
          <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-start">
            {/* Left: Ticket Ledger Rows */}
            <section aria-label="Daftar berkas SPK" className="lg:col-span-7">
              {filteredTickets.length === 0 ? (
                <div className="rounded-[3px] border-2 border-dashed border-[#881337]/50 bg-white px-6 py-12 text-center">
                  <Building2 size={34} className="mx-auto text-ink-muted" aria-hidden="true" />
                  <h3 className="mt-3 text-[16px] font-extrabold text-ink-primary">
                    Tidak ada berkas pada saringan ini
                  </h3>
                  <p className="mt-1 text-[13.5px] text-ink-secondary">
                    Seluruh berkas untuk kriteria terpilih sudah selesai atau belum dilaporkan.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFilter('ALL')
                      setSearchQuery('')
                    }}
                    className="btn-swift-tinted mt-4 min-h-11 px-4 py-2 text-[13px] font-extrabold"
                  >
                    Tampilkan Semua Berkas
                  </button>
                </div>
              ) : (
                <ul className="space-y-3">
                  {filteredTickets.map((ticket) => {
                    const sla = getTicketSlaStatus(ticket, effectiveNow)
                    const unit = state.units.find((u) => u.sipetrukId === ticket.sipetrukId)
                    const isSelected = selectedTicket?.id === ticket.id
                    const duplicate = hasDuplicateFlag(ticket)

                    return (
                      <li key={ticket.id}>
                        <button
                          type="button"
                          onClick={() => selectTicket(ticket)}
                          aria-pressed={isSelected}
                          className={`pressable flex w-full items-start gap-3.5 rounded-[3px] border-2 p-3.5 text-left transition-colors ${
                            isSelected
                              ? 'border-[#1C1917] bg-white shadow-[4px_4px_0_#881337]'
                              : 'border-[#881337]/45 bg-white/85 hover:border-[#881337]'
                          }`}
                        >
                          <img
                            src={resolvePhotoSrc(ticket.beforePhoto.photoUrl)}
                            alt=""
                            width={64}
                            height={64}
                            className="h-16 w-16 shrink-0 rounded-[2px] border border-[#1C1917] object-cover"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-[12.5px] font-extrabold text-[#881337]">
                                  {ticket.id}
                                </span>
                                <span className="font-mono text-[11.5px] font-bold text-ink-secondary">
                                  {`• ${ticket.sipetrukId}`}
                                </span>
                              </div>
                              <span className="masking-tape px-2 py-0.5 font-mono text-[10.5px] font-extrabold tabular-nums">
                                {formatSlaCountdown(ticket, effectiveNow)}
                              </span>
                            </div>

                            <p className="mt-1 text-[15.5px] leading-snug font-extrabold text-ink-primary">
                              {ticket.title}
                            </p>
                            <p className="mt-0.5 text-[12.5px] text-ink-secondary">
                              {`${unit?.projectName ?? 'Proyek'} (${unit?.address ?? '-'}) • Ruang: ${ticket.room}`}
                            </p>

                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <SeverityBadge severity={ticket.severity} />
                              <SlaBadge status={sla} />
                              <span className="rounded-[2px] border border-[#1C1917]/30 bg-[#EFECE4] px-2 py-0.5 font-mono text-[10.5px] font-bold text-ink-primary uppercase">
                                {STATUS_LABEL[ticket.status]}
                              </span>
                              {duplicate && (
                                <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#B91C1C] bg-[#FEE2E2] px-2 py-0.5 font-mono text-[10.5px] font-extrabold text-[#991B1B]">
                                  <FileWarning size={12} aria-hidden="true" />
                                  PERIKSA DUPLIKAT
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            {/* Right: Work Order Slip (SPK Tukang) */}
            <aside aria-label="Formulir Surat Perintah Kerja" className="lg:sticky lg:top-20 lg:col-span-5">
              {selectedTicket ? (
                <div className="rounded-[4px] border-2 border-[#1C1917] bg-[#FCFBF8] p-4 shadow-[4px_4px_0_#1C1917] sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-[#1C1917] pb-3">
                    <div>
                      <span className="font-mono text-[11px] font-extrabold text-[#881337] uppercase">
                        {`SURAT PERINTAH KERJA • ${selectedTicket.id}`}
                      </span>
                      <h2 className="mt-0.5 text-[19px] leading-snug font-extrabold text-ink-primary">
                        {selectedTicket.title}
                      </h2>
                    </div>
                    <SeverityBadge severity={selectedTicket.severity} />
                  </div>

                  {hasDuplicateFlag(selectedTicket) && (
                    <div className="mt-3.5 rounded-[3px] border-2 border-[#B91C1C] bg-[#FEE2E2] p-3">
                      <p className="font-mono text-[12px] leading-snug font-extrabold text-[#991B1B]">
                        {selectedTicket.beforePhoto.verification.status === 'DUPLICATE_SUSPECTED'
                          ? `STEMPEL PERINGATAN: Bukti awal mirip ${selectedTicket.beforePhoto.verification.similarityPct}% dgn ${selectedTicket.beforePhoto.verification.matchedTicketId ?? 'arsip'}.`
                          : `STEMPEL PERINGATAN: Foto perbaikan mirip ${selectedTicket.afterPhoto?.verification.similarityPct ?? 0}% dgn ${selectedTicket.afterPhoto?.verification.matchedTicketId ?? 'arsip'}.`}
                      </p>
                      <button
                        type="button"
                        onClick={() => setCompareTicket(selectedTicket)}
                        className="pressable mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-[3px] border border-[#991B1B] bg-white px-3 py-1.5 font-mono text-[11.5px] font-extrabold text-[#991B1B]"
                      >
                        <Eye size={15} aria-hidden="true" />
                        <span>Bandingkan Kedua Foto</span>
                      </button>
                    </div>
                  )}

                  {selectedTicket.status === 'REOPENED' && (
                    <div className="mt-3.5 rounded-[3px] border-2 border-[#9A3412] bg-[#FFEDD5] p-3 text-[12.5px] text-[#9A3412]">
                      <p className="font-extrabold">
                        {`DITOLAK / DIAJUKAN ULANG OLEH PEMBELI (${selectedTicket.reopenCount}X). ARLOJI SLA AWAL TETAP BERJALAN.`}
                      </p>
                      {selectedTicket.rejectReason && (
                        <p className="mt-1 font-medium">{`Catatan pembeli: "${selectedTicket.rejectReason}"`}</p>
                      )}
                    </div>
                  )}

                  {/* Taped Evidence Photo */}
                  <div className="mt-4">
                    {selectedTicket.afterPhoto ? (
                      <BeforeAfterSlider
                        leftSrc={resolvePhotoSrc(selectedTicket.beforePhoto.photoUrl)}
                        rightSrc={resolvePhotoSrc(selectedTicket.afterPhoto.photoUrl)}
                        leftLabel="LAPORAN PEMBELI"
                        rightLabel="BUKTI TUKANG"
                        leftTime={formatShortDateTime(selectedTicket.beforePhoto.capturedAt)}
                        rightTime={formatShortDateTime(selectedTicket.afterPhoto.capturedAt)}
                        ariaLabel={`Geser perbandingan foto berkas ${selectedTicket.id}`}
                        leftAlt={`Foto sebelum perbaikan ${selectedTicket.title}`}
                        rightAlt={`Foto sesudah perbaikan ${selectedTicket.title}`}
                      />
                    ) : (
                      <div className="relative overflow-hidden rounded-[3px] border-2 border-[#1C1917]">
                        <img
                          src={resolvePhotoSrc(selectedTicket.beforePhoto.photoUrl)}
                          alt={`Foto laporan awal ${selectedTicket.title}`}
                          width={640}
                          height={480}
                          className="aspect-[4/3] w-full object-cover"
                        />
                        <span className="masking-tape absolute bottom-2 left-2 px-2.5 py-0.5 font-mono text-[10.5px] font-extrabold tabular-nums">
                          {`TGL POTRET: ${formatDateTime(selectedTicket.beforePhoto.capturedAt)}`}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <VerificationPill verification={selectedTicket.beforePhoto.verification} />
                    <span className="inline-flex items-center gap-1 font-mono text-[11.5px] font-extrabold text-ink-secondary tabular-nums">
                      <Clock size={14} aria-hidden="true" />
                      {formatSlaCountdown(selectedTicket, effectiveNow)}
                    </span>
                  </div>

                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-ink-secondary">
                    {selectedTicket.description}
                  </p>

                  {/* Mini Taped Floorplan */}
                  <div className="mt-3.5">
                    <p className="mb-1.5 font-mono text-[11px] font-extrabold text-ink-secondary uppercase">
                      {`POSISI LAKBAN (${selectedTicket.room} • X ${selectedTicket.pin.xPct}% Y ${selectedTicket.pin.yPct}%):`}
                    </p>
                    <FloorplanCanvas
                      tickets={[selectedTicket]}
                      mode="view"
                      highlightRoom={selectedTicket.room}
                    />
                  </div>

                  {formError && (
                    <div
                      role="alert"
                      className="mt-4 rounded-[3px] border-2 border-[#B91C1C] bg-[#FEE2E2] px-3 py-2 text-[12.5px] font-extrabold text-[#991B1B]"
                    >
                      {formError}
                    </div>
                  )}

                  {(selectedTicket.status === 'OPEN' || selectedTicket.status === 'REOPENED') && (
                    <form onSubmit={handleStartRepair} className="perforated-top mt-4 space-y-3 pt-4">
                      <h3 className="flex items-center gap-2 font-mono text-[13px] font-extrabold text-[#14284B] uppercase">
                        <UserCheck size={17} aria-hidden="true" />
                        Terbitkan SPK Tukang Lapangan
                      </h3>

                      <div>
                        <label htmlFor="assignee-name" className="block text-[12.5px] font-extrabold text-ink-primary">
                          Nama pelaksana / mandor
                        </label>
                        <input
                          id="assignee-name"
                          type="text"
                          value={assigneeInput}
                          onChange={(e) => setAssigneeInput(e.target.value)}
                          className="mt-1 min-h-11 w-full rounded-[3px] border-[1.5px] border-[#1C1917] bg-white px-3 text-[14px] text-ink-primary"
                        />
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {TECH_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setAssigneeInput(preset)}
                              className="pressable min-h-9 rounded-[2px] border border-[#1C1917]/40 bg-[#EFECE4] px-2 py-1 font-mono text-[11px] font-bold text-ink-primary hover:bg-[#E4DFD3]"
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="schedule-note" className="block text-[12.5px] font-extrabold text-ink-primary">
                          Catatan jadwal pengerjaan
                        </label>
                        <textarea
                          id="schedule-note"
                          rows={2}
                          value={scheduleNote}
                          onChange={(e) => setScheduleNote(e.target.value)}
                          className="mt-1 w-full rounded-[3px] border-[1.5px] border-[#1C1917] bg-white p-2.5 text-[13.5px] text-ink-primary"
                        />
                      </div>

                      <button
                        type="submit"
                        className="btn-swift-primary flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[14px] font-extrabold"
                      >
                        <Wrench size={16} aria-hidden="true" />
                        <span>Mulai Pengerjaan Perbaikan</span>
                      </button>
                    </form>
                  )}

                  {selectedTicket.status === 'IN_PROGRESS' && (
                    <form onSubmit={handleSubmitRepairProof} className="perforated-top mt-4 space-y-3 pt-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="flex items-center gap-2 font-mono text-[13px] font-extrabold text-[#0F5D4E] uppercase">
                          <Camera size={17} aria-hidden="true" />
                          Tempel Foto Selesai Perbaikan
                        </h3>
                        {selectedTicket.assigneeName && (
                          <span className="font-mono text-[11px] font-bold text-ink-secondary">
                            {selectedTicket.assigneeName}
                          </span>
                        )}
                      </div>

                      {afterPhotoDraft ? (
                        <div className="rounded-[3px] border-2 border-[#0F5D4E] bg-[#E6F4F1]/50 p-2.5">
                          <img
                            src={resolvePhotoSrc(afterPhotoDraft.photoUrl)}
                            alt="Pratinjau foto sesudah perbaikan yang akan dikirim"
                            width={640}
                            height={480}
                            className="aspect-[4/3] w-full rounded-[2px] border border-[#1C1917] object-cover"
                          />
                          <p className="mt-1.5 font-mono text-[10.5px] font-extrabold text-[#0F5D4E]">
                            {`dHash 64-bit: ${afterPhotoDraft.hash64}`}
                          </p>
                        </div>
                      ) : (
                        <div className="rounded-[3px] border-2 border-dashed border-[#881337]/50 bg-white p-4 text-center">
                          <p className="text-[12.5px] font-bold text-ink-secondary">
                            {hashingPhoto
                              ? 'Memindai sidik jari visual 64-bit...'
                              : 'Lampirkan bukti foto kondisi sesudah diperbaiki.'}
                          </p>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2">
                        <label
                          htmlFor="upload-after-photo"
                          className="btn-swift-tinted inline-flex min-h-11 items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-extrabold"
                        >
                          <Upload size={14} aria-hidden="true" />
                          <span>Unggah Foto</span>
                        </label>
                        <input
                          id="upload-after-photo"
                          type="file"
                          accept="image/*"
                          onChange={handleAfterFileChange}
                          className="sr-only"
                        />

                        <button
                          type="button"
                          disabled={hashingPhoto}
                          onClick={handlePickSampleAfter}
                          className="btn-swift-tinted min-h-11 px-3 py-1.5 text-[12.5px] font-extrabold"
                        >
                          Contoh Foto Valid
                        </button>

                        <button
                          type="button"
                          disabled={hashingPhoto}
                          onClick={handlePickDuplicateAfter}
                          className="pressable min-h-11 rounded-[3px] border-[1.5px] border-[#B91C1C] bg-[#FEE2E2] px-2.5 py-1.5 font-mono text-[11.5px] font-extrabold text-[#991B1B]"
                        >
                          Uji Foto Daur Ulang
                        </button>
                      </div>

                      <div>
                        <label htmlFor="repair-note" className="block text-[12.5px] font-extrabold text-ink-primary">
                          Catatan teknis tindakan perbaikan
                        </label>
                        <textarea
                          id="repair-note"
                          rows={2}
                          value={repairNoteInput}
                          onChange={(e) => setRepairNoteInput(e.target.value)}
                          placeholder="Contoh: Sambungan pipa diganti baru dan diuji tekan tanpa bocor."
                          className="mt-1 w-full rounded-[3px] border-[1.5px] border-[#1C1917] bg-white p-2.5 text-[13.5px] text-ink-primary"
                        />
                      </div>

                      <p className="rounded-[3px] border border-[#1C1917]/25 bg-[#FFFDF2] p-2.5 text-[12px] leading-relaxed text-ink-secondary">
                        <strong className="text-ink-primary">Kunci Paraf Dua Arah:</strong> Pengiriman ini meneruskan tembusan ke <strong className="text-ink-primary">Lembar Kuning Pembeli</strong> untuk diparaf selesai.
                      </p>

                      <button
                        type="submit"
                        disabled={hashingPhoto}
                        className="btn-swift-accent flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[14px] font-extrabold"
                      >
                        <Stamp size={17} aria-hidden="true" />
                        <span>Kirim Bukti ke Lembar Pembeli</span>
                      </button>
                    </form>
                  )}

                  {selectedTicket.status === 'AWAITING_BUYER_CONFIRMATION' && (
                    <div className="perforated-top mt-4 space-y-3 pt-4">
                      <div className="rounded-[3px] border-2 border-[#0F5D4E] bg-[#E6F4F1] p-3 text-[12.5px] text-ink-primary">
                        <p className="font-mono font-extrabold text-[#0F5D4E]">
                          MENUNGGU PARAF TERIMA DI LEMBAR KUNING PEMBELI
                        </p>
                        <p className="mt-1 text-ink-secondary">
                          Penghuni kavling <span className="font-mono font-bold text-ink-primary">{selectedTicket.sipetrukId}</span> wajib memeriksa bukti foto sebelum berkas dinyatakan lunas.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSwitchToBuyerUnit(selectedTicket.sipetrukId)}
                        className="btn-swift-primary flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[13.5px] font-extrabold"
                      >
                        <span>Buka Lembar Kuning Unit Ini untuk Paraf</span>
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {selectedTicket.status === 'RESOLVED' && (
                    <div className="mt-4 rounded-[3px] border-2 border-[#0F5D4E] bg-[#E6F4F1] p-3.5 text-[12.5px] text-[#0F5D4E]">
                      <p className="flex items-center gap-1.5 font-mono font-extrabold uppercase">
                        <CheckCircle2 size={16} aria-hidden="true" />
                        STEMPEL LUNAS • DISETUJUI DUA ARAH
                      </p>
                      {selectedTicket.resolvedAt && (
                        <p className="mt-1 font-mono font-bold tabular-nums">
                          {`Diparaf selesai pada ${formatDateTime(selectedTicket.resolvedAt)}.`}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-[3px] border-2 border-dashed border-[#881337]/50 bg-white p-6 text-center text-[13.5px] text-ink-secondary">
                  Pilih salah satu baris berkas di sebelah kiri untuk membuka rincian foto, titik lakban denah, dan formulir SPK tukang.
                </div>
              )}
            </aside>
          </div>
        </div>
      </div>

      <DuplicateCompareModal
        ticket={compareTicket}
        allTickets={state.tickets}
        onClose={() => setCompareTicket(null)}
      />
    </div>
  )
}
