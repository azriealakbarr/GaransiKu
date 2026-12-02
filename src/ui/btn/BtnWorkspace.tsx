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
import { WARRANTY_STYLE } from '../buyer/format'
import { Sheet } from '../buyer/Sheet'
import { ClusterSiteplan, SiteplanLegend, plotStatusFor } from '../siteplan/ClusterSiteplan'

interface Props {
  state: AppState
  now: number
  onInspectDeveloper: (developerId: string) => void
  onInspectBuyerUnit: (sipetrukId: string) => void
}

type PeriodWindow = '30D' | '90D' | 'ALL'
type RiskFilter = 'ALL' | RiskCategory

/** Score printed on a 0-100 scale bar with the 60 and 80 thresholds marked, like a siteplan scale. */
function ScoreScale({ score, risk }: { score: number; risk: RiskCategory }) {
  const clamped = Math.max(0, Math.min(100, score))
  const ink = risk === 'RISIKO_TINGGI' ? '#E30613' : '#0057FF'
  return (
    <div className="w-full">
      <div className="flex items-baseline gap-2">
        <span className="font-display text-[44px] leading-none font-bold tabular-nums" style={{ color: risk === 'RISIKO_TINGGI' ? '#BC0510' : '#0A1E52' }}>
          {clamped}
        </span>
        <span className="text-[13px] font-bold text-ink-secondary">/ 100 Skor Mutu</span>
      </div>
      <div className="relative mt-2 h-3 border border-[#0A1E52] bg-white" aria-hidden="true">
        <div className="h-full" style={{ width: `${clamped}%`, background: ink, transition: 'width 500ms var(--ease-ios)' }} />
        <span className="absolute -top-1 bottom-[-4px] w-px bg-[#0A1E52]" style={{ left: '60%' }} />
        <span className="absolute -top-1 bottom-[-4px] w-px bg-[#0A1E52]" style={{ left: '80%' }} />
      </div>
      <div className="relative mt-1 h-3 font-mono text-[10px] text-[#5D6E99]" aria-hidden="true">
        <span className="absolute left-0">0</span>
        <span className="absolute -translate-x-1/2" style={{ left: '60%' }}>60</span>
        <span className="absolute -translate-x-1/2" style={{ left: '80%' }}>80</span>
        <span className="absolute right-0">100</span>
      </div>
    </div>
  )
}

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

  const projectSheets = useMemo(() => {
    const groups = new Map<string, ReturnType<typeof plotStatusFor>[]>()
    for (const u of visibleUnits) {
      const list = groups.get(u.projectName) ?? []
      list.push(plotStatusFor(u, state.tickets))
      groups.set(u.projectName, list)
    }
    return Array.from(groups, ([projectName, plots]) => ({ projectName, plots }))
  }, [visibleUnits, state.tickets])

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
      {/* Executive Header & Multi-Filter Bar */}
      <div className="flex flex-col justify-between gap-4 border-b-[1.5px] border-[#0A1E52] pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-[34px] leading-[1] font-bold text-ink-primary sm:text-[44px]">
            Pemantauan Mutu Pasca-BAST & Kelayakan Retensi
          </h1>
          <p className="mt-1 text-[14px] text-ink-secondary">
            Sinyal peringatan dini kualitas bangunan agunan KPR, kepatuhan SLA pengembang, dan rekomendasi pencairan dana retensi / plafon KYG.
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-[2px] border-[1.5px] border-[#E30613] bg-white px-2 py-0.5 text-[12px] font-bold text-[#BC0510]">
            <Landmark size={13} aria-hidden="true" />
            Konsol Risiko Agunan BTN, Data Simulasi Pilot FLPP
          </p>
        </div>

        {/* Period Picker */}
        <div
          role="group"
          aria-label="Rentang periode laporan"
          className="inline-flex self-start rounded-2xl bg-slate-900/[0.06] p-1 lg:self-auto"
        >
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
                className={`pressable min-h-11 rounded-xl px-3.5 py-2 text-[13px] font-bold ${
                  active ? 'bg-white text-[#0057FF] ' : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Filter Pills: Kanwil & Risk */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="kanwil-select" className="text-[13px] font-bold text-ink-secondary">
            Kanwil:
          </label>
          <select
            id="kanwil-select"
            value={kanwilFilter}
            onChange={(e) => setKanwilFilter(e.target.value)}
            className="min-h-11 rounded-xl border border-slate-900/12 bg-white px-3 text-[13px] font-bold text-ink-primary"
          >
            {kanwilOptions.map((kw) => (
              <option key={kw} value={kw}>
                {kw === 'ALL' ? 'Semua Kantor Wilayah' : kw}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="risk-select" className="text-[13px] font-bold text-ink-secondary">
            Profil Risiko:
          </label>
          <select
            id="risk-select"
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as RiskFilter)}
            className="min-h-11 rounded-xl border border-slate-900/12 bg-white px-3 text-[13px] font-bold text-ink-primary"
          >
            <option value="ALL">Semua Kategori Risiko</option>
            <option value="RISIKO_TINGGI">Risiko Tinggi</option>
            <option value="PANTAU">Dalam Pantauan</option>
            <option value="HIJAU">Mitra Hijau</option>
          </select>
        </div>
      </div>

      {/* LIVE EARLY WARNING BANNER */}
      <section aria-label="Peringatan dini portofolio" className="mt-6">
        {visibleWarnings.length > 0 ? (
          <div
            className="hatch-red rounded-[2px] p-5 sm:p-6"
            style={{
              backgroundColor: '#FFF1F1',
              border: '1.5px solid #E30613',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-[#E30613] text-white">
                  <ShieldAlert size={20} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[22px] leading-tight font-bold text-[#970611] uppercase tabular-nums">
                    {`Early Warning Agunan Aktif (${visibleWarnings.length} Sinyal Risiko)`}
                  </h2>
                  <p className="text-[13px] text-ink-secondary">
                    Deteksi otomatis atas lonjakan cacat struktural P1, pelanggaran batas SLA, atau indikasi bukti foto daur ulang.
                  </p>
                </div>
              </div>
            </div>

            <ul className="mt-4 grid gap-2.5 md:grid-cols-2">
              {visibleWarnings.map((warning) => {
                const ticket = warning.ticketId
                  ? state.tickets.find((t) => t.id === warning.ticketId) ?? null
                  : null
                return (
                  <li
                    key={warning.id}
                    className="flex items-center justify-between gap-3 rounded-[2px] border border-[#F98F94] bg-white p-3.5"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      {warning.kind === 'DUPLICATE_PHOTO' ? (
                        <FileWarning size={18} className="mt-0.5 shrink-0 text-[#BC0510]" aria-hidden="true" />
                      ) : (
                        <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#970611]" aria-hidden="true" />
                      )}
                      <span className="text-[13px] leading-snug font-semibold text-ink-primary">
                        {warning.message}
                      </span>
                    </div>

                    {warning.kind === 'DUPLICATE_PHOTO' && ticket ? (
                      <button
                        type="button"
                        onClick={() => setCompareTicket(ticket)}
                        className="pressable min-h-11 shrink-0 rounded-[4px] border-[1.5px] border-[#E30613] bg-white px-3 py-2 text-[12px] font-bold text-[#BC0510] hover:bg-[#FFF1F1]"
                      >
                        Cek Bukti
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onInspectDeveloper(warning.developerId)}
                        className="btn-swift-tinted shrink-0 px-3 py-2 text-[12px] font-bold min-h-11"
                      >
                        Audit Mitra
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-[2px] border-[1.5px] border-[#0057FF] bg-white p-4 text-[#0047D1]">
            <ShieldCheck size={22} aria-hidden="true" />
            <p className="text-[14px] font-bold">
              Portofolio Terkendali: Tidak ditemukan pelanggaran SLA, lonjakan tiket kritis, atau duplikasi foto pada filter saat ini.
            </p>
          </div>
        )}
      </section>

      {/* Portfolio Aggregate Metrics */}
      <section aria-label="Metrik agregat portofolio BTN" className="mt-6 grid border-[1.5px] border-[#0A1E52] bg-white sm:grid-cols-2 lg:grid-cols-4 [&>div]:border-[#C6D3F2] [&>div:not(:last-child)]:border-b sm:[&>div:nth-child(odd)]:border-r lg:[&>div:not(:last-child)]:border-r lg:[&>div]:border-b-0">
        <div className="p-5">
          <p className="text-[13px] font-bold text-ink-secondary">Unit Agunan Terpantau</p>
          <p className="font-display mt-2 text-[44px] leading-none font-bold text-[#0057FF] tabular-nums">
            {visibleUnits.length}
          </p>
          <p className="mt-1.5 text-[12px] text-ink-secondary tabular-nums">
            {`${periodFilteredTickets.length} tiket tercatat pada periode terpilih`}
          </p>
        </div>

        <div className="p-5">
          <p className="text-[13px] font-bold text-ink-secondary">Rasio Tepat SLA Portofolio</p>
          <p className="font-display mt-2 text-[44px] leading-none font-bold text-[#0047D1] tabular-nums">
            {`${portfolioSlaPct}%`}
          </p>
          <p className="mt-1.5 text-[12px] text-ink-secondary">
            Indikator kesehatan fisik bangunan pasca-akad
          </p>
        </div>

        <div className="p-5">
          <p className="text-[13px] font-bold text-ink-secondary">Mitra Layak Cair Retensi</p>
          <p className="font-display mt-2 text-[44px] leading-none font-bold text-[#0047D1] tabular-nums">
            {`${retentionReadyDevelopers}/${filteredScorecards.length || 0}`}
          </p>
          <p className="mt-1.5 text-[12px] text-ink-secondary">
            Bebas tiket kritis P1, pelanggaran SLA, & duplikat
          </p>
        </div>

        <div className="p-5">
          <p className="text-[13px] font-bold text-ink-secondary">Developer Risiko Tinggi</p>
          <p className="font-display mt-2 text-[44px] leading-none font-bold text-[#BC0510] tabular-nums">
            {highRiskDevelopers}
          </p>
          <p className="mt-1.5 text-[12px] text-ink-secondary">
            Direkomendasikan penahanan retensi & evaluasi KYG
          </p>
        </div>
      </section>

      {/* DEVELOPER QUALITY SCORECARDS */}
      <section aria-label="Peringkat skor mutu developer mitra" className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-[30px] leading-tight font-bold text-ink-primary uppercase">
              Developer Quality Scorecard & Rekomendasi Kredit
            </h2>
            <p className="text-[14px] text-ink-secondary">
              Skor dihitung deterministik dari kepatuhan SLA, penyelesaian cacat struktural, pengajuan ulang penghuni, dan keaslian bukti.
            </p>
          </div>
        </div>

        {filteredScorecards.length === 0 ? (
          <div className="card-swift mt-4 p-8 text-center">
            <Building2 size={32} className="mx-auto text-ink-muted" aria-hidden="true" />
            <p className="mt-2 text-[15px] font-bold text-ink-primary">
              Tidak ada developer mitra yang sesuai dengan filter Kanwil / Risiko di atas.
            </p>
            <button
              type="button"
              onClick={() => {
                setKanwilFilter('ALL')
                setRiskFilter('ALL')
              }}
              className="btn-swift-tinted mt-3 min-h-11 px-4 py-2 text-[13px] font-bold"
            >
              Reset Filter Portofolio
            </button>
          </div>
        ) : (
          <div className="mt-4 grid gap-5 lg:grid-cols-2">
            {filteredScorecards.map((sc) => {
              const badge =
                sc.riskCategory === 'HIJAU'
                  ? { text: '#FFFFFF', bg: '#0057FF', border: '#0057FF', label: 'HIJAU, AMAN' }
                  : sc.riskCategory === 'PANTAU'
                    ? { text: '#0047D1', bg: '#FFFFFF', border: '#0057FF', label: 'PANTAU' }
                    : { text: '#FFFFFF', bg: '#E30613', border: '#E30613', label: 'RISIKO TINGGI' }

              return (
                <article key={sc.developerId} className="card-swift flex flex-col justify-between p-5 sm:p-6">
                  <div>
                    <div className="flex flex-col gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-ink-secondary">{sc.kanwil}</span>
                          <span
                            className="rounded-[2px] border-[1.5px] px-2 py-0.5 text-[12px] font-bold"
                            style={{ color: badge.text, background: badge.bg, borderColor: badge.border }}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <h3 className="mt-1 text-[24px] leading-tight font-bold text-ink-primary">
                          {sc.developerName}
                        </h3>

                        <div className="mt-3">
                          <ScoreScale score={sc.score} risk={sc.riskCategory} />
                        </div>

                        <dl className="mt-3 grid grid-cols-4 border border-[#C6D3F2] text-center text-[12px]">
                          <div className="border-r border-[#C6D3F2] p-2 last:border-r-0">
                            <dt className="text-ink-secondary">Tiket</dt>
                            <dd className="font-mono text-[14px] font-extrabold text-ink-primary tabular-nums">
                              {sc.ticketCount}
                            </dd>
                          </div>
                          <div className="border-r border-[#C6D3F2] p-2 last:border-r-0">
                            <dt className="text-ink-secondary">P1 Aktif</dt>
                            <dd className="font-mono text-[14px] font-extrabold text-[#BC0510] tabular-nums">
                              {sc.openCriticalCount}
                            </dd>
                          </div>
                          <div className="border-r border-[#C6D3F2] p-2 last:border-r-0">
                            <dt className="text-ink-secondary">Lewat SLA</dt>
                            <dd className="font-mono text-[14px] font-extrabold text-[#970611] tabular-nums">
                              {sc.breachedTicketCount}
                            </dd>
                          </div>
                          <div className="border-r border-[#C6D3F2] p-2 last:border-r-0">
                            <dt className="text-ink-secondary">Duplikat</dt>
                            <dd className="font-mono text-[14px] font-extrabold text-[#BC0510] tabular-nums">
                              {sc.duplicateAlertCount}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>

                    {/* Bank Credit Action Recommendation */}
                    <div
                      className={`mt-4 rounded-[2px] p-3.5 text-[13px] ${sc.retentionReleaseEligible ? '' : 'hatch-red'}`}
                      style={{
                        backgroundColor: sc.retentionReleaseEligible ? '#EEF3FF' : '#FFF1F1',
                        border: `1.5px solid ${sc.retentionReleaseEligible ? '#0057FF' : '#E30613'}`,
                      }}
                    >
                      <p
                        className="flex items-center gap-1.5 font-bold"
                        style={{ color: sc.retentionReleaseEligible ? '#0047D1' : '#970611' }}
                      >
                        {sc.retentionReleaseEligible ? (
                          <CheckCircle2 size={16} aria-hidden="true" />
                        ) : (
                          <AlertTriangle size={16} aria-hidden="true" />
                        )}
                        {sc.retentionReleaseEligible
                          ? 'Rekomendasi BTN: Setujui Pelepasan Retensi & Kuota KYG Lanjutan'
                          : 'Rekomendasi BTN: Tahan Pencairan Retensi Pemeliharaan & Evaluasi Kuota KYG'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onInspectDeveloper(sc.developerId)}
                      className="btn-swift-tinted inline-flex min-h-11 items-center gap-1.5 px-4 py-2 text-[13px] font-bold"
                    >
                      <span>Buka Antrean Developer Ini</span>
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* PETA MUTU KLASTER & UNIT PASCA-BAST */}
      <section aria-label="Peta mutu per proyek dan klaster" className="mt-10">
        <h2 className="text-[30px] leading-tight font-bold text-ink-primary uppercase">
          Peta Mutu Proyek & Unit Agunan Pasca-BAST
        </h2>
        <p className="text-[14px] text-ink-secondary">
          Inspeksi kondisi fisik unit rumah subsidi per ID Konstruksi SiPetruk beserta sebaran titik cacat pada denah.
        </p>

        {/* One printed siteplan sheet per project; monitored plots open the unit floorplan */}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {projectSheets.map((sheet) => (
            <figure key={sheet.projectName} className="border-[1.5px] border-[#0A1E52] bg-white">
              <div className="overflow-x-auto bg-[#F3F6FD]">
                <ClusterSiteplan
                  title={`Siteplan ${sheet.projectName}. ${sheet.plots.length} unit terpantau.`}
                  plots={sheet.plots}
                  roadName={sheet.projectName}
                  onSelect={(u) => setInspectedUnit(u)}
                  className="min-w-[520px]"
                />
              </div>
              <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t-[1.5px] border-[#0A1E52] px-3 py-2">
                <span className="font-display text-[17px] font-bold text-ink-primary uppercase">{sheet.projectName}</span>
                <span className="text-[12px] font-bold text-ink-secondary tabular-nums">
                  {`${sheet.plots.filter((pl) => pl.status === 'CRITICAL').length} kavling P1, ${sheet.plots.filter((pl) => pl.status === 'ACTIVE').length} aktif, ${sheet.plots.filter((pl) => pl.status === 'CLEAR').length} bersih`}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
        <SiteplanLegend className="mt-3 sm:grid-cols-2 lg:grid-cols-4" />

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleUnits.map((unit) => {
            const w = getWarrantyStatus(unit, effectiveNow)
            const wStyle = WARRANTY_STYLE[w.tone]
            const uTickets = state.tickets.filter((t) => t.sipetrukId === unit.sipetrukId)
            const p1 = uTickets.filter((t) => t.severity === 'CRITICAL' && t.status !== 'RESOLVED').length
            const openCount = uTickets.filter((t) => t.status !== 'RESOLVED').length
            const dev = state.developers.find((d) => d.id === unit.developerId)
            const pct = w.retentionDays > 0 ? (w.remainingDays / w.retentionDays) * 100 : 0

            return (
              <article key={unit.sipetrukId} className="card-swift flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-extrabold text-[#0057FF]">
                      {unit.sipetrukId}
                    </span>
                    <span
                      className={`rounded-[2px] border-[1.5px] px-2 py-0.5 text-[12px] font-bold tabular-nums ${p1 === 0 && openCount > 0 ? 'hatch-red' : ''}`}
                      style={{
                        color: p1 > 0 ? '#FFFFFF' : openCount > 0 ? '#970611' : '#FFFFFF',
                        backgroundColor: p1 > 0 ? '#E30613' : openCount > 0 ? '#FFFFFF' : '#0057FF',
                        borderColor: p1 > 0 ? '#E30613' : openCount > 0 ? '#E30613' : '#0057FF',
                      }}
                    >
                      {p1 > 0 ? `${p1} P1 Kritis` : openCount > 0 ? `${openCount} Aktif` : 'Unit Sehat'}
                    </span>
                  </div>

                  <h3 className="mt-2 text-[21px] leading-tight font-bold text-ink-primary">{unit.projectName}</h3>
                  <p className="mt-0.5 flex items-center gap-1 text-[13px] text-ink-secondary">
                    <MapPin size={14} aria-hidden="true" />
                    {`${unit.address} • Tipe ${unit.unitType}`}
                  </p>
                  <p className="mt-1 text-[12px] font-medium text-ink-secondary">{dev?.name ?? '-'}</p>

                  {/* Warranty progress */}
                  <div className="mt-4 rounded-xl bg-[#F5F7FD] p-3 border border-[#C6D3F2]">
                    <div className="flex items-center justify-between text-[12px] font-bold">
                      <span className="text-ink-secondary">Masa Retensi BAST</span>
                      <span className="font-mono text-ink-primary tabular-nums">
                        {`${w.remainingDays}/${w.retentionDays} hari`}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-[2px] bg-slate-200">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, background: wStyle.bar }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectedUnit(unit)}
                    className="btn-swift-tinted inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 px-3 py-2 text-[13px] font-bold"
                  >
                    <Eye size={15} aria-hidden="true" />
                    <span>Denah Unit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onInspectBuyerUnit(unit.sipetrukId)}
                    className="btn-swift-primary inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 px-3 py-2 text-[13px] font-bold"
                  >
                    <span>Paspor Unit</span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      {/* Unit Floorplan Modal */}
      <Sheet
        open={inspectedUnit !== null}
        onClose={() => setInspectedUnit(null)}
        variant="modal"
        title={inspectedUnit ? `Peta Cacat Unit ${inspectedUnit.sipetrukId}` : 'Denah Unit'}
      >
        {inspectedUnit && (
          <div className="space-y-4 pb-1">
            <p className="text-[14px] text-ink-secondary">
              {`${inspectedUnit.projectName} (${inspectedUnit.address}) • Sebaran titik laporan cacat konstruksi pada unit agunan.`}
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
                className="btn-swift-accent min-h-11 flex-1 px-4 text-[14px] font-bold"
              >
                Buka di Portal Pembeli
              </button>
              <button
                type="button"
                data-autofocus
                onClick={() => setInspectedUnit(null)}
                className="btn-swift-tinted min-h-11 px-4 text-[14px] font-bold"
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
