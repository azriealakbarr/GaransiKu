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
  ShieldCheck,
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
  { id: 'ALL', label: 'Semua Tiket' },
  { id: 'CRITICAL', label: 'Kritis P1' },
  { id: 'BREACHED', label: 'Lewat SLA' },
  { id: 'DUPLICATE', label: 'Cek Bukti' },
  { id: 'AWAITING_BUYER', label: 'Menunggu Pembeli' },
  { id: 'RESOLVED', label: 'Selesai' },
]

const TECH_PRESETS = ['Pak Darmawan (Sipil & Air)', 'Pak Ridwan (Atap & Struktur)', 'Pak Slamet (Finishing)'] as const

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

  // Inspector action form states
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
      setFormError('Unggah atau pilih bukti foto sesudah perbaikan terlebih dahulu.')
      return
    }
    const note = repairNoteInput.trim()
    if (!note) {
      setFormError('Isi catatan teknis hasil perbaikan agar dapat diperiksa pembeli.')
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
      text: `Bukti perbaikan ${selectedTicket.id} terkirim • Menunggu konfirmasi pembeli`,
      tone: 'success',
    })
  }

  const riskBadgeStyle =
    currentScorecard.riskCategory === 'HIJAU'
      ? { color: '#FFFFFF', bg: '#0057FF', border: '#0057FF', label: 'Mitra Hijau' }
      : currentScorecard.riskCategory === 'PANTAU'
        ? { color: '#0047D1', bg: '#FFFFFF', border: '#0057FF', label: 'Dalam Pantauan' }
        : { color: '#FFFFFF', bg: '#E30613', border: '#E30613', label: 'Risiko Tinggi' }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Developer Switcher & Header */}
      <div className="flex flex-col justify-between gap-4 border-b-[1.5px] border-[#0A1E52] pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-[34px] leading-[1] font-bold text-ink-primary sm:text-[44px]">
            {currentDeveloper.name}
          </h1>
          <p className="mt-1 text-[14px] text-ink-secondary">
            {`${currentDeveloper.kanwil} • Kelola SLA perbaikan cacat konstruksi dan jaga kelayakan pencairan dana retensi KPR BTN.`}
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-[2px] border-[1.5px] border-[#E30613] bg-white px-2 py-0.5 text-[12px] font-bold text-[#BC0510]">
            <HardHat size={13} aria-hidden="true" />
            Workspace Developer Mitra, Data Simulasi Pilot
          </p>
        </div>

        <div className="w-full sm:w-auto">
          <label htmlFor="select-developer" className="block text-[12px] font-bold text-ink-secondary">
            Pilih perusahaan pengembang sampel:
          </label>
          <select
            id="select-developer"
            value={currentDeveloper.id}
            onChange={(e) => {
              setSelectedDevId(e.target.value)
              setSelectedTicketId(null)
              setFormError(null)
            }}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-900/15 bg-white px-3.5 py-2 text-[14px] font-bold text-ink-primary  sm:min-w-[310px]"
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

      {/* Hierarchical KPI Row: 1 Wide Retention Gate Card + 2 Supporting Metric Cards */}
      <section aria-label="Ringkasan kinerja developer" className="mt-6 grid gap-4 lg:grid-cols-12">
        {/* Primary Focal Card: Retention Release Gate */}
        <div
          className={`relative overflow-hidden rounded-[2px] bg-white p-5 sm:p-6 lg:col-span-6 ${currentScorecard.retentionReleaseEligible ? '' : 'hatch-red'}`}
          style={{
            border: currentScorecard.retentionReleaseEligible ? '1.5px solid #0057FF' : '1.5px solid #E30613',
            backgroundColor: currentScorecard.retentionReleaseEligible ? '#FFFFFF' : '#FFF1F1',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-display text-[15px] font-bold tracking-[0.04em] text-ink-secondary uppercase">
                Status Gerbang Verifikasi Dana Retensi BTN
              </p>
              <h2
                className="mt-1 text-[26px] leading-tight font-bold uppercase sm:text-[30px]"
                style={{ color: currentScorecard.retentionReleaseEligible ? '#0047D1' : '#BC0510' }}
              >
                {currentScorecard.retentionReleaseEligible
                  ? 'Siap Verifikasi Pencairan Retensi'
                  : 'Pencairan Retensi Tertahan Sementara'}
              </h2>
            </div>

            <span
              className="inline-flex items-center gap-1.5 rounded-[2px] px-3 py-1 text-[12px] font-bold text-white"
              style={{ background: currentScorecard.retentionReleaseEligible ? '#0057FF' : '#E30613' }}
            >
              {currentScorecard.retentionReleaseEligible ? (
                <CheckCircle2 size={15} aria-hidden="true" />
              ) : (
                <AlertTriangle size={15} aria-hidden="true" />
              )}
              {currentScorecard.retentionReleaseEligible ? 'Memenuhi PKS' : 'Ada Bloker Aktif'}
            </span>
          </div>

          <p className="mt-2 text-[13px] leading-relaxed text-ink-secondary">
            Syarat pelepasan retensi pemeliharaan mewajibkan nol tiket kritis (P1) terbuka, nol tiket aktif melewati SLA, dan nol indikasi bukti foto daur ulang.
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-[2px] border border-[#C6D3F2] bg-white p-2.5">
              <p className="font-display text-[28px] leading-none font-bold text-ink-primary tabular-nums">
                {currentScorecard.openCriticalCount}
              </p>
              <p className="text-[11px] font-semibold text-ink-secondary">P1 Kritis Aktif</p>
            </div>
            <div className="rounded-[2px] border border-[#C6D3F2] bg-white p-2.5">
              <p className="font-display text-[28px] leading-none font-bold text-ink-primary tabular-nums">
                {currentScorecard.activeBreachedCount}
              </p>
              <p className="text-[11px] font-semibold text-ink-secondary">Aktif Lewat SLA</p>
            </div>
            <div className="rounded-[2px] border border-[#C6D3F2] bg-white p-2.5">
              <p className="font-display text-[28px] leading-none font-bold text-ink-primary tabular-nums">
                {currentScorecard.duplicateAlertCount}
              </p>
              <p className="text-[11px] font-semibold text-ink-secondary">Indikasi Duplikat</p>
            </div>
          </div>
        </div>

        {/* Supporting Metric 1: SLA Compliance */}
        <div className="card-swift flex flex-col justify-between p-5 lg:col-span-3">
          <div>
            <p className="font-display text-[15px] font-bold tracking-[0.04em] text-ink-secondary uppercase">
              Kepatuhan SLA Proyek
            </p>
            <p className="font-display mt-2 text-[48px] leading-none font-bold text-[#0057FF] tabular-nums">
              {`${slaCompliancePct}%`}
            </p>
            <p className="mt-1.5 text-[13px] text-ink-secondary tabular-nums">
              {`${onTrackOrTimelyCount} dari ${devTickets.length} tiket sesuai target SLA`}
            </p>
          </div>

          <div className="mt-4">
            <div className="h-3 w-full border border-[#0A1E52] bg-white" aria-hidden="true">
              <div
                className="h-full"
                style={{
                  width: `${Math.max(2, slaCompliancePct)}%`,
                  background: slaCompliancePct >= 80 ? '#0057FF' : '#E30613',
                }}
              />
            </div>
          </div>
        </div>

        {/* Supporting Metric 2: Developer Quality Score */}
        <div className="card-swift flex flex-col justify-between p-5 lg:col-span-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-display text-[15px] font-bold tracking-[0.04em] text-ink-secondary uppercase">
                Skor Mutu Mitra BTN
              </p>
              <p className="font-display mt-2 text-[48px] leading-none font-bold text-ink-primary tabular-nums">
                {currentScorecard.score}
                <span className="text-[16px] font-bold text-ink-secondary">/100</span>
              </p>
            </div>
            <span
              className="rounded-[2px] border-[1.5px] px-2 py-0.5 text-[12px] font-bold"
              style={{ color: riskBadgeStyle.color, background: riskBadgeStyle.bg, borderColor: riskBadgeStyle.border }}
            >
              {riskBadgeStyle.label}
            </span>
          </div>

          <p className="mt-4 text-[12px] leading-snug text-ink-secondary tabular-nums">
            {`Pengajuan ulang oleh pembeli: ${currentScorecard.totalReopenCount} kali • Total tiket klaster: ${currentScorecard.ticketCount}`}
          </p>
        </div>
      </section>

      {/* Filter Bar & Search */}
      <section aria-label="Filter dan pencarian tiket" className="mt-6 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Filter status tiket developer"
          className="flex flex-wrap border-[1.5px] border-[#0A1E52] bg-white"
        >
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
                className={`inline-flex min-h-11 items-center gap-1.5 border-r border-[#C6D3F2] px-3.5 py-2 text-[13px] font-bold transition-colors last:border-r-0 ${
                  active
                    ? 'bg-[#0057FF] text-white'
                    : 'text-ink-secondary hover:bg-[#EEF3FF] hover:text-ink-primary'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-[2px] px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                    active ? 'bg-white text-[#0057FF]' : 'bg-slate-900/8 text-ink-secondary'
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
            Cari ID tiket, unit SiPetruk, atau ruangan
          </label>
          <Search
            size={17}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-secondary"
          />
          <input
            id="search-dev-tickets"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari #GK, ID SiPetruk, ruangan..."
            className="min-h-11 w-full rounded-xl border border-slate-900/12 bg-white pr-3.5 pl-10 text-[14px] text-ink-primary placeholder:text-ink-muted"
          />
        </div>
      </section>

      {/* Master-Detail Split Workspace */}
      <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Ticket Queue */}
        <section aria-label="Daftar antrean tiket" className="lg:col-span-7">
          {filteredTickets.length === 0 ? (
            <div className="card-swift flex flex-col items-center justify-center px-6 py-12 text-center">
              <Building2 size={36} className="text-ink-muted" aria-hidden="true" />
              <h3 className="mt-3 text-[17px] font-bold text-ink-primary">
                Tidak ada tiket pada filter ini
              </h3>
              <p className="mt-1 max-w-md text-[14px] text-ink-secondary">
                Semua tiket untuk kriteria yang dipilih sudah tertangani atau belum ada laporan baru yang masuk.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('ALL')
                  setSearchQuery('')
                }}
                className="btn-swift-tinted mt-4 min-h-11 px-4 py-2 text-[13px] font-bold"
              >
                Tampilkan Semua Tiket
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
                      className={`card-swift flex w-full items-start gap-3.5 p-4 text-left transition-colors ${
                        isSelected
                          ? 'border-[#0057FF]! bg-[#EEF3FF]! outline-2 outline-[#0057FF]'
                          : 'hover:border-[#0A1E52]'
                      }`}
                    >
                      <img
                        src={resolvePhotoSrc(ticket.beforePhoto.photoUrl)}
                        alt=""
                        width={64}
                        height={64}
                        className="h-16 w-16 shrink-0 rounded-xl object-cover border border-[#C6D3F2]"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-display rounded-[2px] border border-[#0A1E52] bg-white px-1.5 text-[14px] leading-5 font-bold text-[#0A1E52]">
                              {(unit?.address ?? '').split(',')[0].replace('Blok ', '') || '-'}
                            </span>
                            <span className="font-mono text-[13px] font-semibold text-[#0057FF]">
                              {ticket.id}
                            </span>
                            <span className="font-mono text-[12px] font-semibold text-ink-secondary">
                              {`• ${ticket.sipetrukId}`}
                            </span>
                          </div>
                          <span className="font-mono text-[12px] font-bold text-ink-secondary tabular-nums">
                            {formatSlaCountdown(ticket, effectiveNow)}
                          </span>
                        </div>

                        <p className="mt-1 text-[16px] leading-snug font-bold text-ink-primary">
                          {ticket.title}
                        </p>
                        <p className="mt-0.5 text-[13px] text-ink-secondary">
                          {`${unit?.projectName ?? 'Proyek'} (${unit?.address ?? '-'}) • Ruang: ${ticket.room}`}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <SeverityBadge severity={ticket.severity} />
                          <SlaBadge status={sla} />
                          <span className="rounded-[2px] bg-slate-900/6 px-2.5 py-0.5 text-[12px] font-semibold text-ink-primary">
                            {STATUS_LABEL[ticket.status]}
                          </span>
                          {duplicate && (
                            <span
                              className="hatch-red inline-flex items-center gap-1 rounded-[2px] border border-[#E30613] px-2 py-0.5 text-[12px] font-bold"
                              style={{ color: '#970611', backgroundColor: '#FFF1F1' }}
                            >
                              <FileWarning size={13} aria-hidden="true" />
                              Cek Kemiripan Foto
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

        {/* Right: Sticky Ticket Inspector & Repair Proof Action Panel */}
        <aside aria-label="Panel inspeksi dan tindakan tiket" className="lg:sticky lg:top-20 lg:col-span-5">
          {selectedTicket ? (
            <div className="card-swift p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-900/8 pb-4">
                <div>
                  <span className="font-mono text-[13px] font-extrabold text-[#0057FF]">
                    {`${selectedTicket.id} • ${selectedTicket.sipetrukId}`}
                  </span>
                  <h2 className="mt-1 text-[26px] leading-tight font-bold text-ink-primary">
                    {selectedTicket.title}
                  </h2>
                </div>
                <SeverityBadge severity={selectedTicket.severity} />
              </div>

              {/* Duplicate Photo Alert Banner if Flagged */}
              {hasDuplicateFlag(selectedTicket) && (
                <div
                  className="hatch-red mt-4 rounded-[2px] p-3.5"
                  style={{
                    backgroundColor: '#FFF1F1',
                    border: '1.5px solid #E30613',
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-[13px] leading-snug font-bold text-[#BC0510]">
                      {selectedTicket.beforePhoto.verification.status === 'DUPLICATE_SUSPECTED'
                        ? `Bukti laporan terindikasi kemiripan ${selectedTicket.beforePhoto.verification.similarityPct}% dengan tiket ${selectedTicket.beforePhoto.verification.matchedTicketId ?? 'lain'}.`
                        : `Foto perbaikan terindikasi kemiripan ${selectedTicket.afterPhoto?.verification.similarityPct ?? 0}% dengan tiket ${selectedTicket.afterPhoto?.verification.matchedTicketId ?? 'lain'}.`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCompareTicket(selectedTicket)}
                    className="pressable mt-2.5 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-[13px] font-bold text-[#BC0510]  border-[1.5px] border-[#E30613]"
                  >
                    <Eye size={16} aria-hidden="true" />
                    <span>Bandingkan Kedua Foto</span>
                  </button>
                </div>
              )}

              {/* Reopened Warning if Buyer Rejected */}
              {selectedTicket.status === 'REOPENED' && (
                <div className="mt-4 rounded-2xl border border-amber-600/30 bg-amber-500/12 p-3.5 text-[13px] text-[#970611]">
                  <p className="font-bold">
                    {`Diajukan ulang oleh pembeli (${selectedTicket.reopenCount}x). Batas SLA awal tetap berjalan.`}
                  </p>
                  {selectedTicket.rejectReason && (
                    <p className="mt-1">{`Catatan pembeli: "${selectedTicket.rejectReason}"`}</p>
                  )}
                </div>
              )}

              {/* Photo / Comparison Preview */}
              <div className="mt-4">
                {selectedTicket.afterPhoto ? (
                  <BeforeAfterSlider
                    leftSrc={resolvePhotoSrc(selectedTicket.beforePhoto.photoUrl)}
                    rightSrc={resolvePhotoSrc(selectedTicket.afterPhoto.photoUrl)}
                    leftLabel="LAPORAN PEMBELI"
                    rightLabel="BUKTI TUKANG"
                    leftTime={formatShortDateTime(selectedTicket.beforePhoto.capturedAt)}
                    rightTime={formatShortDateTime(selectedTicket.afterPhoto.capturedAt)}
                    ariaLabel={`Geser perbandingan foto tiket ${selectedTicket.id}`}
                    leftAlt={`Foto sebelum perbaikan ${selectedTicket.title}`}
                    rightAlt={`Foto sesudah perbaikan ${selectedTicket.title}`}
                  />
                ) : (
                  <div className="relative overflow-hidden rounded-2xl border border-[#C6D3F2]">
                    <img
                      src={resolvePhotoSrc(selectedTicket.beforePhoto.photoUrl)}
                      alt={`Foto laporan awal ${selectedTicket.title}`}
                      width={640}
                      height={480}
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <span className="glass-ultra-thin absolute bottom-2.5 left-2.5 rounded-[2px] px-3 py-1 font-mono text-[11px] font-bold text-ink-primary tabular-nums">
                      {`Dipetakan: ${formatDateTime(selectedTicket.beforePhoto.capturedAt)}`}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <VerificationPill verification={selectedTicket.beforePhoto.verification} />
                <span className="inline-flex items-center gap-1 font-mono text-[12px] font-bold text-ink-secondary tabular-nums">
                  <Clock size={14} aria-hidden="true" />
                  {formatSlaCountdown(selectedTicket, effectiveNow)}
                </span>
              </div>

              <p className="mt-3 text-[14px] leading-relaxed text-ink-secondary">
                {selectedTicket.description}
              </p>

              {/* Mini Floorplan Location Context */}
              <div className="mt-4">
                <p className="mb-1.5 text-[12px] font-bold text-ink-secondary">
                  {`Titik Koordinat Kerusakan (${selectedTicket.room}, X ${selectedTicket.pin.xPct}% • Y ${selectedTicket.pin.yPct}%):`}
                </p>
                <FloorplanCanvas
                  tickets={[selectedTicket]}
                  mode="view"
                  highlightRoom={selectedTicket.room}
                />
              </div>

              {/* Error Banner for Form Validation */}
              {formError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-600/30 bg-rose-500/10 px-3.5 py-2.5 text-[13px] font-semibold text-[#BC0510]"
                >
                  {formError}
                </div>
              )}

              {/* STEP 1 ACTION: Assign Technician (`OPEN` or `REOPENED`) */}
              {(selectedTicket.status === 'OPEN' || selectedTicket.status === 'REOPENED') && (
                <form onSubmit={handleStartRepair} className="mt-5 space-y-3 border-t border-slate-900/10 pt-4">
                  <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-ink-primary">
                    <UserCheck size={18} className="text-[#0057FF]" aria-hidden="true" />
                    Tugaskan Teknisi Lapangan
                  </h3>

                  <div>
                    <label htmlFor="assignee-name" className="block text-[13px] font-bold text-ink-primary">
                      Nama tukang / tim pelaksana
                    </label>
                    <input
                      id="assignee-name"
                      type="text"
                      value={assigneeInput}
                      onChange={(e) => setAssigneeInput(e.target.value)}
                      className="mt-1 min-h-11 w-full rounded-xl border border-slate-900/15 bg-white px-3.5 text-[14px] text-ink-primary"
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {TECH_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAssigneeInput(preset)}
                          className="pressable min-h-11 rounded-lg bg-slate-900/6 px-2.5 py-1 text-[12px] font-semibold text-ink-primary hover:bg-slate-900/10"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="schedule-note" className="block text-[13px] font-bold text-ink-primary">
                      Catatan jadwal pengerjaan
                    </label>
                    <textarea
                      id="schedule-note"
                      rows={2}
                      value={scheduleNote}
                      onChange={(e) => setScheduleNote(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-900/15 bg-white p-3 text-[14px] text-ink-primary"
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn-swift-primary flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[15px] font-bold"
                  >
                    <Wrench size={17} aria-hidden="true" />
                    <span>Mulai Pengerjaan Perbaikan</span>
                  </button>
                </form>
              )}

              {/* STEP 2 ACTION: Submit After Repair Proof (`IN_PROGRESS`) */}
              {selectedTicket.status === 'IN_PROGRESS' && (
                <form onSubmit={handleSubmitRepairProof} className="mt-5 space-y-3.5 border-t border-slate-900/10 pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-ink-primary">
                      <Camera size={18} className="text-[#0047D1]" aria-hidden="true" />
                      Unggah Bukti Selesai Perbaikan
                    </h3>
                    {selectedTicket.assigneeName && (
                      <span className="text-[12px] font-semibold text-ink-secondary">
                        {`Pelaksana: ${selectedTicket.assigneeName}`}
                      </span>
                    )}
                  </div>

                  {afterPhotoDraft ? (
                    <div className="overflow-hidden rounded-2xl border border-teal-700/25 bg-teal-900/[0.04] p-3">
                      <img
                        src={resolvePhotoSrc(afterPhotoDraft.photoUrl)}
                        alt="Pratinjau foto sesudah perbaikan yang akan dikirim"
                        width={640}
                        height={480}
                        className="aspect-[4/3] w-full rounded-xl object-cover"
                      />
                      <p className="mt-2 font-mono text-[11px] font-bold text-[#0047D1]">
                        {`Sidik jari dHash 64-bit: ${afterPhotoDraft.hash64}`}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-[#F5F7FD] p-4 text-center">
                      <p className="text-[13px] font-semibold text-ink-secondary">
                        {hashingPhoto
                          ? 'Memindai sidik jari visual 64-bit...'
                          : 'Pilih foto kondisi sesudah diperbaiki untuk verifikasi penghuni.'}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <label
                      htmlFor="upload-after-photo"
                      className="btn-swift-tinted inline-flex min-h-11 items-center gap-1.5 px-3.5 py-2 text-[13px] font-bold"
                    >
                      <Upload size={15} aria-hidden="true" />
                      <span>Unggah File Foto</span>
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
                      className="btn-swift-tinted min-h-11 px-3.5 py-2 text-[13px] font-bold"
                    >
                      Contoh Foto Valid
                    </button>

                    <button
                      type="button"
                      disabled={hashingPhoto}
                      onClick={handlePickDuplicateAfter}
                      className="pressable min-h-11 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[12px] font-bold text-[#BC0510]"
                    >
                      Uji Foto Daur Ulang
                    </button>
                  </div>

                  <div>
                    <label htmlFor="repair-note" className="block text-[13px] font-bold text-ink-primary">
                      Catatan teknis tindakan perbaikan
                    </label>
                    <textarea
                      id="repair-note"
                      rows={2}
                      value={repairNoteInput}
                      onChange={(e) => setRepairNoteInput(e.target.value)}
                      placeholder="Contoh: Pipa retak telah diganti PVC AW baru dan dilapisi waterproofing 2 lapis."
                      className="mt-1 w-full rounded-xl border border-slate-900/15 bg-white p-3 text-[14px] text-ink-primary"
                    />
                  </div>

                  <p className="rounded-xl bg-slate-900/[0.04] p-3 text-[12px] leading-relaxed text-ink-secondary">
                    <strong className="text-ink-primary">Aturan Dua Arah:</strong> Pengiriman bukti ini mengubah status ke{' '}
                    <strong className="text-ink-primary">Menunggu Konfirmasi Pembeli</strong>, bukan langsung menutup tiket.
                  </p>

                  <button
                    type="submit"
                    disabled={hashingPhoto}
                    className="btn-swift-accent flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[15px] font-bold"
                  >
                    <ShieldCheck size={18} aria-hidden="true" />
                    <span>Kirim Bukti ke Pembeli</span>
                  </button>
                </form>
              )}

              {/* STEP 3 INFO: Waiting Buyer Confirmation or Resolved */}
              {selectedTicket.status === 'AWAITING_BUYER_CONFIRMATION' && (
                <div className="mt-5 space-y-3 border-t border-slate-900/10 pt-4">
                  <div className="rounded-2xl border border-teal-700/25 bg-teal-900/[0.06] p-3.5 text-[13px] leading-relaxed text-ink-primary">
                    <p className="font-bold text-[#0047D1]">Menunggu Verifikasi Penghuni Rumah</p>
                    <p className="mt-1 text-ink-secondary">
                      Bukti perbaikan sudah diterima sistem. Penghuni unit{' '}
                      <span className="font-mono font-bold text-ink-primary">{selectedTicket.sipetrukId}</span>{' '}
                      dapat menggeser komparasi foto lalu memilih Terima & Tutup atau Ajukan Ulang.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSwitchToBuyerUnit(selectedTicket.sipetrukId)}
                    className="btn-swift-primary flex min-h-12 w-full items-center justify-center gap-2 px-4 text-[14px] font-bold"
                  >
                    <span>Buka Unit Ini sebagai Pembeli untuk Verifikasi</span>
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </button>
                </div>
              )}

              {selectedTicket.status === 'RESOLVED' && (
                <div className="mt-5 rounded-2xl border border-emerald-700/25 bg-emerald-500/10 p-4 text-[13px] text-[#0047D1]">
                  <p className="flex items-center gap-1.5 font-extrabold">
                    <CheckCircle2 size={17} aria-hidden="true" />
                    Tiket Ditutup & Disetujui Dua Arah
                  </p>
                  {selectedTicket.resolvedAt && (
                    <p className="mt-1 font-medium tabular-nums">
                      {`Dikonfirmasi selesai pada ${formatDateTime(selectedTicket.resolvedAt)}.`}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="card-swift p-6 text-center text-[14px] text-ink-secondary">
              Pilih salah satu baris tiket di sebelah kiri untuk membuka detail bukti foto, titik denah, dan formulir penanganan.
            </div>
          )}
        </aside>
      </div>

      <DuplicateCompareModal
        ticket={compareTicket}
        allTickets={state.tickets}
        onClose={() => setCompareTicket(null)}
      />
    </div>
  )
}
