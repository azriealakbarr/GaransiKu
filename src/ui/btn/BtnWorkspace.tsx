import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Eye,
  FileWarning,
  Landmark,
  MapPin,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { DAY_MS } from '../../core/types'
import type { AppState, DefectTicket, RiskCategory, UnitPassport } from '../../core/types'
import {
  getBtnEarlyWarnings,
  getDeveloperScorecards,
  getEffectiveNow,
  getTicketSlaStatus,
  getWarrantyStatus,
} from '../../core/selectors'
import { DuplicateCompareModal } from '../buyer/DuplicateCompareModal'
import { FloorplanCanvas } from '../buyer/FloorplanCanvas'
import { Sheet } from '../buyer/Sheet'

interface Props {
  state: AppState
  now: number
  onInspectDeveloper: (developerId: string) => void
  onInspectBuyerUnit: (sipetrukId: string) => void
}

type PeriodWindow = '30D' | '90D' | 'ALL'
type RiskFilter = 'ALL' | RiskCategory

function StampedScoreBox({ score, risk }: { score: number; risk: RiskCategory }) {
  const clamped = Math.max(0, Math.min(100, score))
  const color =
    risk === 'HIJAU' ? '#0F5D4E' : risk === 'PANTAU' ? '#9A3412' : '#991B1B'
  const bg =
    risk === 'HIJAU' ? '#E6F4F1' : risk === 'PANTAU' ? '#FFEDD5' : '#FEE2E2'

  return (
    <div
      className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-[3px] border-2 text-center font-mono"
      style={{ borderColor: color, background: bg, color }}
    >
      <span className="text-[9px] font-extrabold tracking-widest uppercase">INDEKS</span>
      <span className="text-[26px] leading-none font-extrabold tabular-nums">{clamped}</span>
      <span className="mt-0.5 text-[9px] font-bold">/ 100</span>
    </div>
  )
}

/**
 * Bank BTN Workspace styled as the Original White Bond Ledger ("LEMBAR 1: PUTIH ASLI - ARSIP BANK BTN").
 */
export function BtnWorkspace({
  state,
  now,
  onInspectDeveloper,
  onInspectBuyerUnit,
}: Props) {
  const [period, setPeriod] = useState<PeriodWindow>('ALL')
  const [kanwilFilter, setKanwilFilter] = useState<string>('ALL')
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('ALL')
  const [inspectedUnit, setInspectedUnit] = useState<UnitPassport | null>(null)
  const [compareTicket, setCompareTicket] = useState<DefectTicket | null>(null)

  const effectiveNow = getEffectiveNow(state, now)
  const allScorecards = getDeveloperScorecards(state, now)
  const allWarnings = getBtnEarlyWarnings(state, now)

  const kanwilOptions = useMemo(() => {
    const unique = Array.from(new Set(state.developers.map((d) => d.kanwil)))
    return ['ALL', ...unique]
  }, [state.developers])

  const filteredScorecards = useMemo(() => {
    return allScorecards.filter((sc) => {
      if (kanwilFilter !== 'ALL' && sc.kanwil !== kanwilFilter) return false
      if (riskFilter !== 'ALL' && sc.riskCategory !== riskFilter) return false
      return true
    })
  }, [allScorecards, kanwilFilter, riskFilter])

  const visibleDevIds = useMemo(
    () => new Set(filteredScorecards.map((s) => s.developerId)),
    [filteredScorecards],
  )

  const periodFilteredTickets = useMemo(() => {
    const windowMs = period === '30D' ? 30 * DAY_MS : period === '90D' ? 90 * DAY_MS : null
    return state.tickets.filter((t) => {
      if (!visibleDevIds.has(t.developerId)) return false
      if (windowMs !== null && effectiveNow - t.createdAt > windowMs) return false
      return true
    })
  }, [effectiveNow, period, state.tickets, visibleDevIds])

  const visibleWarnings = useMemo(
    () => allWarnings.filter((w) => visibleDevIds.has(w.developerId)),
    [allWarnings, visibleDevIds],
  )

  const visibleUnits = useMemo(
    () => state.units.filter((u) => visibleDevIds.has(u.developerId)),
    [state.units, visibleDevIds],
  )

  const timelyOrOnTrack = periodFilteredTickets.filter((t) => {
    const s = getTicketSlaStatus(t, effectiveNow)
    return s === 'ON_TRACK' || s === 'APPROACHING_SLA' || s === 'RESOLVED_ON_TIME'
  }).length
  const portfolioSlaPct =
    periodFilteredTickets.length > 0
      ? Math.round((timelyOrOnTrack / periodFilteredTickets.length) * 100)
      : 100

  const highRiskDevelopers = filteredScorecards.filter((s) => s.riskCategory === 'RISIKO_TINGGI').length
  const retentionReadyDevelopers = filteredScorecards.filter((s) => s.retentionReleaseEligible).length

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="ncr-sheet-white overflow-hidden shadow-[6px_6px_0_rgba(28,25,23,0.22)]">
        {/* Official White Copy Bank Header */}
        <div className="border-b-2 border-[#1C1917] bg-[#EFECE4] px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C1917]/25 pb-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-extrabold tracking-widest text-[#14284B] uppercase">
              <Landmark size={14} aria-hidden="true" />
              DOKUMEN ASLI LEMBAR 1 (PUTIH) • ARSIP KREDIT &amp; RISIKO AGUNAN BANK BTN
            </span>
            <span className="rounded-[2px] border border-[#9A3412] bg-[#FFEDD5] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#9A3412]">
              DATA SIMULASI PILOT FLPP
            </span>
          </div>

          <div className="mt-3 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <h1 className="text-[24px] leading-tight font-extrabold tracking-tight text-ink-primary sm:text-[30px]">
                Buku Induk Pengawasan Agunan Pasca-BAST &amp; Retensi
              </h1>
              <p className="mt-0.5 text-[13.5px] text-ink-secondary">
                Evaluasi mutu fisik jaminan KPR, audit kepatuhan pengembang mitra, dan persetujuan pelepasan dana retensi 5% / kuota KYG.
              </p>
            </div>

            {/* Period Selector */}
            <div role="group" aria-label="Rentang periode laporan" className="inline-flex border-2 border-[#1C1917] bg-white">
              {(
                [
                  ['30D', '30 Hari'],
                  ['90D', 'Kuartal'],
                  ['ALL', 'Semua Riwayat'],
                ] as const
              ).map(([id, label]) => {
                const active = period === id
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPeriod(id)}
                    className={`min-h-11 border-r border-[#1C1917] px-3.5 py-2 font-mono text-[12px] font-extrabold last:border-r-0 ${
                      active ? 'bg-[#14284B] text-[#FDE68A]' : 'bg-white text-ink-primary hover:bg-[#F5F1E6]'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Kanwil & Risk Dropdown Filters */}
          <div className="mt-3.5 flex flex-wrap items-center gap-3 pt-1">
            <div className="flex items-center gap-2">
              <label htmlFor="kanwil-select" className="font-mono text-[11.5px] font-extrabold text-ink-secondary uppercase">
                Kanwil:
              </label>
              <select
                id="kanwil-select"
                value={kanwilFilter}
                onChange={(e) => setKanwilFilter(e.target.value)}
                className="min-h-11 rounded-[3px] border-[1.5px] border-[#1C1917] bg-white px-3 font-mono text-[12.5px] font-bold text-ink-primary"
              >
                {kanwilOptions.map((kw) => (
                  <option key={kw} value={kw}>
                    {kw === 'ALL' ? 'Semua Kantor Wilayah' : kw}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="risk-select" className="font-mono text-[11.5px] font-extrabold text-ink-secondary uppercase">
                Klasifikasi Risiko:
              </label>
              <select
                id="risk-select"
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value as RiskFilter)}
                className="min-h-11 rounded-[3px] border-[1.5px] border-[#1C1917] bg-white px-3 font-mono text-[12.5px] font-bold text-ink-primary"
              >
                <option value="ALL">Semua Klasifikasi</option>
                <option value="RISIKO_TINGGI">Risiko Tinggi</option>
                <option value="PANTAU">Dalam Pantauan</option>
                <option value="HIJAU">Mitra Hijau</option>
              </select>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {/* EARLY WARNING AUDIT MEMO */}
          <section aria-label="Memo peringatan dini portofolio">
            {visibleWarnings.length > 0 ? (
              <div className="rounded-[3px] border-2 border-[#B91C1C] bg-[#FFF5F5] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B91C1C]/30 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-[3px] bg-[#991B1B] text-white">
                      <ShieldAlert size={19} aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="font-mono text-[15px] font-extrabold text-[#991B1B] uppercase tabular-nums">
                        {`MEMO PERINGATAN DINI AGUNAN (${visibleWarnings.length} TEMUAN AUDIT)`}
                      </h2>
                      <p className="text-[12.5px] text-ink-secondary">
                        Tembusan otomatis dari lapangan atas lonjakan cacat struktural P1, lewat SLA, atau kemiripan foto bukti.
                      </p>
                    </div>
                  </div>
                </div>

                <ul className="mt-3.5 grid gap-2.5 md:grid-cols-2">
                  {visibleWarnings.map((warning) => {
                    const ticket = warning.ticketId
                      ? state.tickets.find((t) => t.id === warning.ticketId) ?? null
                      : null
                    return (
                      <li
                        key={warning.id}
                        className="flex items-center justify-between gap-3 rounded-[3px] border border-[#1C1917]/30 bg-white p-3"
                      >
                        <div className="flex min-w-0 items-start gap-2">
                          {warning.kind === 'DUPLICATE_PHOTO' ? (
                            <FileWarning size={17} className="mt-0.5 shrink-0 text-[#991B1B]" aria-hidden="true" />
                          ) : (
                            <AlertTriangle size={17} className="mt-0.5 shrink-0 text-[#9A3412]" aria-hidden="true" />
                          )}
                          <span className="text-[13px] leading-snug font-bold text-ink-primary">
                            {warning.message}
                          </span>
                        </div>

                        {warning.kind === 'DUPLICATE_PHOTO' && ticket ? (
                          <button
                            type="button"
                            onClick={() => setCompareTicket(ticket)}
                            className="pressable min-h-11 shrink-0 rounded-[3px] border border-[#991B1B] bg-[#FEE2E2] px-3 py-1.5 font-mono text-[11px] font-extrabold text-[#991B1B]"
                          >
                            Cek Bukti
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onInspectDeveloper(warning.developerId)}
                            className="btn-swift-tinted min-h-11 shrink-0 px-3 py-1.5 font-mono text-[11px] font-extrabold"
                          >
                            Buka Lembar Pink
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-[3px] border-2 border-[#0F5D4E] bg-[#E6F4F1] p-4 text-[#0F5D4E]">
                <ShieldCheck size={22} aria-hidden="true" />
                <p className="font-mono text-[13px] font-extrabold">
                  STEMPEL AMAN: Portofolio terkendali, nol pelanggaran SLA maupun duplikasi foto pada filter saat ini.
                </p>
              </div>
            )}
          </section>

          {/* Ledger Summary Table (4 Cells) */}
          <section aria-label="Rekapitulasi buku induk BTN" className="mt-6 grid border-2 border-[#1C1917] bg-white sm:grid-cols-2 lg:grid-cols-4">
            <div className="border-b border-[#1C1917] p-4 sm:border-r lg:border-b-0">
              <p className="font-mono text-[10.5px] font-extrabold text-ink-secondary uppercase">Unit Agunan Terpantau</p>
              <p className="mt-1.5 font-mono text-[30px] leading-none font-extrabold text-[#14284B] tabular-nums">
                {visibleUnits.length}
              </p>
              <p className="mt-1.5 text-[12px] text-ink-secondary tabular-nums">
                {`${periodFilteredTickets.length} berkas pada periode ini`}
              </p>
            </div>

            <div className="border-b border-[#1C1917] p-4 lg:border-r lg:border-b-0">
              <p className="font-mono text-[10.5px] font-extrabold text-ink-secondary uppercase">Rasio Tepat SLA Portofolio</p>
              <p className="mt-1.5 font-mono text-[30px] leading-none font-extrabold text-[#0F5D4E] tabular-nums">
                {`${portfolioSlaPct}%`}
              </p>
              <p className="mt-1.5 text-[12px] text-ink-secondary">Kesehatan fisik agunan pasca-akad</p>
            </div>

            <div className="border-b border-[#1C1917] p-4 sm:border-r sm:border-b-0">
              <p className="font-mono text-[10.5px] font-extrabold text-ink-secondary uppercase">Layak Cair Retensi 5%</p>
              <p className="mt-1.5 font-mono text-[30px] leading-none font-extrabold text-[#0F5D4E] tabular-nums">
                {`${retentionReadyDevelopers}/${filteredScorecards.length || 0}`}
              </p>
              <p className="mt-1.5 text-[12px] text-ink-secondary">Nol P1 aktif, nol lewat SLA &amp; duplikat</p>
            </div>

            <div className="p-4">
              <p className="font-mono text-[10.5px] font-extrabold text-ink-secondary uppercase">Mitra Risiko Tinggi</p>
              <p className="mt-1.5 font-mono text-[30px] leading-none font-extrabold text-[#991B1B] tabular-nums">
                {highRiskDevelopers}
              </p>
              <p className="mt-1.5 text-[12px] text-ink-secondary">Wajib tahan retensi &amp; audit lapangan</p>
            </div>
          </section>

          {/* DEVELOPER QUALITY SCORECARDS */}
          <section aria-label="Daftar penilaian pengembang mitra" className="mt-8">
            <div className="border-b-2 border-[#1C1917] pb-2">
              <h2 className="text-[20px] font-extrabold tracking-tight text-ink-primary">
                Kartu Induk Skor Mutu Pengembang &amp; Keputusan Retensi / KYG
              </h2>
              <p className="text-[13.5px] text-ink-secondary">
                Acuan objektif analis kredit Bank BTN sebelum melepas dana retensi pemeliharaan atau menyetujui plafon proyek baru.
              </p>
            </div>

            {filteredScorecards.length === 0 ? (
              <div className="mt-4 rounded-[3px] border-2 border-dashed border-[#1C1917]/40 bg-white p-8 text-center">
                <Building2 size={32} className="mx-auto text-ink-muted" aria-hidden="true" />
                <p className="mt-2 text-[15px] font-extrabold text-ink-primary">
                  Tidak ada pengembang pada filter wilayah / risiko ini.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setKanwilFilter('ALL')
                    setRiskFilter('ALL')
                  }}
                  className="btn-swift-tinted mt-3 min-h-11 px-4 py-2 text-[13px] font-extrabold"
                >
                  Tampilkan Semua Pengembang
                </button>
              </div>
            ) : (
              <div className="mt-4 grid gap-5 lg:grid-cols-2">
                {filteredScorecards.map((sc) => {
                  const stamp =
                    sc.riskCategory === 'HIJAU'
                      ? { text: '#0F5D4E', bg: '#E6F4F1', label: 'HIJAU • AMAN' }
                      : sc.riskCategory === 'PANTAU'
                        ? { text: '#9A3412', bg: '#FFEDD5', label: 'DALAM PANTAUAN' }
                        : { text: '#991B1B', bg: '#FEE2E2', label: 'RISIKO TINGGI' }

                  return (
                    <article
                      key={sc.developerId}
                      className="flex flex-col justify-between rounded-[3px] border-2 border-[#1C1917] bg-white p-4 shadow-[3px_3px_0_rgba(28,25,23,0.16)] sm:p-5"
                    >
                      <div>
                        <div className="flex items-start gap-4">
                          <StampedScoreBox score={sc.score} risk={sc.riskCategory} />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-bold text-ink-secondary uppercase">
                                {sc.kanwil}
                              </span>
                              <span
                                className="rubber-stamp text-[10px]"
                                style={{ color: stamp.text, background: stamp.bg }}
                              >
                                {stamp.label}
                              </span>
                            </div>

                            <h3 className="mt-1 text-[17.5px] leading-snug font-extrabold text-ink-primary">
                              {sc.developerName}
                            </h3>

                            <dl className="mt-3 grid grid-cols-4 border border-[#1C1917] text-center font-mono text-[10.5px]">
                              <div className="border-r border-[#1C1917] p-1.5">
                                <dt className="text-ink-secondary">BERKAS</dt>
                                <dd className="text-[13.5px] font-extrabold text-ink-primary tabular-nums">{sc.ticketCount}</dd>
                              </div>
                              <div className="border-r border-[#1C1917] p-1.5">
                                <dt className="text-ink-secondary">P1 AKTIF</dt>
                                <dd className="text-[13.5px] font-extrabold text-[#991B1B] tabular-nums">{sc.openCriticalCount}</dd>
                              </div>
                              <div className="border-r border-[#1C1917] p-1.5">
                                <dt className="text-ink-secondary">LEWAT SLA</dt>
                                <dd className="text-[13.5px] font-extrabold text-[#9A3412] tabular-nums">{sc.breachedTicketCount}</dd>
                              </div>
                              <div className="p-1.5">
                                <dt className="text-ink-secondary">DUPLIKAT</dt>
                                <dd className="text-[13.5px] font-extrabold text-[#991B1B] tabular-nums">{sc.duplicateAlertCount}</dd>
                              </div>
                            </dl>
                          </div>
                        </div>

                        <div
                          className="mt-3.5 rounded-[3px] border px-3 py-2.5 text-[12.5px]"
                          style={{
                            borderColor: sc.retentionReleaseEligible ? '#0F5D4E' : '#9A3412',
                            background: sc.retentionReleaseEligible ? '#E6F4F1' : '#FFFBEB',
                            color: sc.retentionReleaseEligible ? '#0F5D4E' : '#9A3412',
                          }}
                        >
                          <p className="flex items-center gap-1.5 font-mono text-[11.5px] font-extrabold uppercase">
                            {sc.retentionReleaseEligible ? (
                              <CheckCircle2 size={15} aria-hidden="true" />
                            ) : (
                              <AlertTriangle size={15} aria-hidden="true" />
                            )}
                            {sc.retentionReleaseEligible
                              ? 'PUTUSAN RETENSI: SETUJUI CAIR RETENSI & KUOTA KYG LANJUTAN'
                              : 'PUTUSAN RETENSI: TAHAN RETENSI 5% & WAJIBKAN PENYELESAIAN P1'}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3.5 flex justify-end">
                        <button
                          type="button"
                          onClick={() => onInspectDeveloper(sc.developerId)}
                          className="btn-swift-tinted inline-flex min-h-11 items-center gap-1.5 px-3.5 py-1.5 font-mono text-[12px] font-extrabold"
                        >
                          <span>Periksa Tembusan Merah Muda Pengembang</span>
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          {/* UNIT LEDGER CARDS */}
          <section aria-label="Daftar kendali unit pasca-BAST" className="mt-9">
            <div className="border-b-2 border-[#1C1917] pb-2">
              <h2 className="text-[20px] font-extrabold tracking-tight text-ink-primary">
                Daftar Kendali Unit Agunan &amp; Sebaran Lakban Cacat
              </h2>
              <p className="text-[13.5px] text-ink-secondary">
                Telusuri kondisi fisik tiap kavling berdasarkan nomor ID Konstruksi SiPetruk.
              </p>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleUnits.map((unit) => {
                const w = getWarrantyStatus(unit, effectiveNow)
                const uTickets = state.tickets.filter((t) => t.sipetrukId === unit.sipetrukId)
                const p1 = uTickets.filter((t) => t.severity === 'CRITICAL' && t.status !== 'RESOLVED').length
                const openCount = uTickets.filter((t) => t.status !== 'RESOLVED').length
                const dev = state.developers.find((d) => d.id === unit.developerId)
                const pct = w.retentionDays > 0 ? (w.remainingDays / w.retentionDays) * 100 : 0

                return (
                  <article
                    key={unit.sipetrukId}
                    className="flex flex-col justify-between rounded-[3px] border-2 border-[#1C1917] bg-white p-4 shadow-[3px_3px_0_rgba(28,25,23,0.14)]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] font-extrabold text-[#14284B]">
                          {unit.sipetrukId}
                        </span>
                        <span
                          className="masking-tape px-2 py-0.5 font-mono text-[10.5px] font-extrabold tabular-nums"
                          style={{
                            color: p1 > 0 ? '#991B1B' : openCount > 0 ? '#9A3412' : '#166534',
                          }}
                        >
                          {p1 > 0 ? `${p1} P1 KRITIS` : openCount > 0 ? `${openCount} LAKBAN AKTIF` : 'UNIT BERSIH'}
                        </span>
                      </div>

                      <h3 className="mt-2 text-[16.5px] font-extrabold text-ink-primary">{unit.projectName}</h3>
                      <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-ink-secondary">
                        <MapPin size={13} aria-hidden="true" />
                        {`${unit.address} • Tipe ${unit.unitType}`}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-ink-secondary">{dev?.name ?? '-'}</p>

                      <div className="perforated-top mt-3 pt-2.5">
                        <div className="flex items-center justify-between font-mono text-[11px] font-bold">
                          <span className="text-ink-secondary">SISA RETENSI BAST</span>
                          <span className="text-ink-primary tabular-nums">{`${w.remainingDays}/${w.retentionDays} HARI`}</span>
                        </div>
                        <div className="mt-1.5 h-2.5 rounded-[2px] border border-[#1C1917] bg-[#EFECE4] p-0.5">
                          <div
                            className="h-full"
                            style={{
                              width: `${pct}%`,
                              background: w.tone === 'TEAL' ? '#0F5D4E' : w.tone === 'AMBER' ? '#B45309' : w.tone === 'RED' ? '#B91C1C' : '#78716C',
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectedUnit(unit)}
                        className="btn-swift-tinted inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 px-2.5 py-1.5 font-mono text-[11.5px] font-extrabold"
                      >
                        <Eye size={14} aria-hidden="true" />
                        <span>Denah Lakban</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onInspectBuyerUnit(unit.sipetrukId)}
                        className="btn-swift-primary inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 px-2.5 py-1.5 font-mono text-[11.5px] font-extrabold"
                      >
                        <span>Lembar Kuning</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Unit Floorplan Modal */}
      <Sheet
        open={inspectedUnit !== null}
        onClose={() => setInspectedUnit(null)}
        variant="modal"
        title={inspectedUnit ? `Denah Lakban Unit ${inspectedUnit.sipetrukId}` : 'Denah Unit'}
      >
        {inspectedUnit && (
          <div className="space-y-4 pb-1">
            <p className="text-[13.5px] text-ink-secondary">
              {`${inspectedUnit.projectName} (${inspectedUnit.address}) • Sebaran titik lakban cacat konstruksi pada unit agunan.`}
            </p>
            <FloorplanCanvas
              tickets={state.tickets.filter((t) => t.sipetrukId === inspectedUnit.sipetrukId)}
              mode="view"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const id = inspectedUnit.sipetrukId
                  setInspectedUnit(null)
                  onInspectBuyerUnit(id)
                }}
                className="btn-swift-accent min-h-11 flex-1 px-4 text-[13.5px] font-extrabold"
              >
                Buka Lembar Kuning Pembeli
              </button>
              <button
                type="button"
                data-autofocus
                onClick={() => setInspectedUnit(null)}
                className="btn-swift-tinted min-h-11 px-4 text-[13.5px] font-extrabold"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </Sheet>

      <DuplicateCompareModal
        ticket={compareTicket}
        allTickets={state.tickets}
        onClose={() => setCompareTicket(null)}
      />
    </div>
  )
}
