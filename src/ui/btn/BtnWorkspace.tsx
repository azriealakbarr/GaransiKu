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

interface Props {
  state: AppState
  now: number
  onInspectDeveloper: (developerId: string) => void
  onInspectBuyerUnit: (sipetrukId: string) => void
}

type PeriodWindow = '30D' | '90D' | 'ALL'
type RiskFilter = 'ALL' | RiskCategory

function ScoreRing({ score, risk }: { score: number; risk: RiskCategory }) {
  const radius = 30
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, score))
  const offset = circumference - (clamped / 100) * circumference
  const stroke =
    risk === 'HIJAU' ? '#007A3D' : risk === 'PANTAU' ? '#FF9500' : '#FF3B30'

  return (
    <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
      <svg width="80" height="80" viewBox="0 0 80 80" aria-hidden="true">
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="7"
        />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 40 40)"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-[19px] leading-none font-extrabold text-ink-primary tabular-nums">
          {clamped}
        </span>
        <span className="mt-0.5 text-[10px] font-bold text-ink-secondary">SKOR</span>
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
      <div className="flex flex-col justify-between gap-4 border-b border-slate-900/8 pb-5 lg:flex-row lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F3D6E]/10 px-3 py-1 font-mono text-[12px] font-bold text-[#0F3D6E]">
              <Landmark size={14} aria-hidden="true" />
              KONSOL RISIKO AGUNAN & KEMITRAAN BANK BTN
            </span>
            <span className="rounded-full bg-amber-500/14 px-2.5 py-1 font-mono text-[11px] font-bold text-[#9A4400]">
              Data Simulasi Pilot FLPP
            </span>
          </div>
          <h1 className="mt-2 text-[26px] leading-tight font-extrabold tracking-tight text-ink-primary sm:text-[32px]">
            Pemantauan Mutu Pasca-BAST & Kelayakan Retensi
          </h1>
          <p className="mt-1 text-[14px] text-ink-secondary">
            Sinyal peringatan dini kualitas bangunan agunan KPR, kepatuhan SLA pengembang, dan rekomendasi pencairan dana retensi / plafon KYG.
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
                  active ? 'bg-white text-[#0F3D6E] shadow-2xs' : 'text-ink-secondary hover:text-ink-primary'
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
            className="rounded-3xl p-5 sm:p-6"
            style={{
              background: 'linear-gradient(135deg, #FFF5F5 0%, #FFFBEB 100%)',
              border: '1px solid rgba(215, 0, 21, 0.22)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D70015] text-white">
                  <ShieldAlert size={20} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[17px] font-extrabold text-[#991B1B] tabular-nums">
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
                    className="flex items-center justify-between gap-3 rounded-2xl bg-white/95 p-3.5 ring-1 ring-slate-900/8"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      {warning.kind === 'DUPLICATE_PHOTO' ? (
                        <FileWarning size={18} className="mt-0.5 shrink-0 text-[#C81E3A]" aria-hidden="true" />
                      ) : (
                        <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#B25000]" aria-hidden="true" />
                      )}
                      <span className="text-[13px] leading-snug font-semibold text-ink-primary">
                        {warning.message}
                      </span>
                    </div>

                    {warning.kind === 'DUPLICATE_PHOTO' && ticket ? (
                      <button
                        type="button"
                        onClick={() => setCompareTicket(ticket)}
                        className="pressable shrink-0 rounded-xl bg-rose-500/12 px-3 py-2 text-[12px] font-bold text-[#C81E3A] min-h-11"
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
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-700/25 bg-emerald-500/10 p-4 text-[#007A3D]">
            <ShieldCheck size={22} aria-hidden="true" />
            <p className="text-[14px] font-bold">
              Portofolio Terkendali: Tidak ditemukan pelanggaran SLA, lonjakan tiket kritis, atau duplikasi foto pada filter saat ini.
            </p>
          </div>
        )}
      </section>

      {/* Portfolio Aggregate Metrics */}
      <section aria-label="Metrik agregat portofolio BTN" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-swift p-5">
          <p className="text-[12px] font-bold text-ink-secondary uppercase">Unit Agunan Terpantau</p>
          <p className="mt-2 font-mono text-[32px] leading-none font-extrabold text-[#0F3D6E] tabular-nums">
            {visibleUnits.length}
          </p>
          <p className="mt-1.5 text-[12px] text-ink-secondary tabular-nums">
            {`${periodFilteredTickets.length} tiket tercatat pada periode terpilih`}
          </p>
        </div>

        <div className="card-swift p-5">
          <p className="text-[12px] font-bold text-ink-secondary uppercase">Rasio Tepat SLA Portofolio</p>
          <p className="mt-2 font-mono text-[32px] leading-none font-extrabold text-[#0B6E66] tabular-nums">
            {`${portfolioSlaPct}%`}
          </p>
          <p className="mt-1.5 text-[12px] text-ink-secondary">
            Indikator kesehatan fisik bangunan pasca-akad
          </p>
        </div>

        <div className="card-swift p-5">
          <p className="text-[12px] font-bold text-ink-secondary uppercase">Mitra Layak Cair Retensi</p>
          <p className="mt-2 font-mono text-[32px] leading-none font-extrabold text-[#007A3D] tabular-nums">
            {`${retentionReadyDevelopers}/${filteredScorecards.length || 0}`}
          </p>
          <p className="mt-1.5 text-[12px] text-ink-secondary">
            Bebas tiket kritis P1, pelanggaran SLA, & duplikat
          </p>
        </div>

        <div className="card-swift p-5">
          <p className="text-[12px] font-bold text-ink-secondary uppercase">Developer Risiko Tinggi</p>
          <p className="mt-2 font-mono text-[32px] leading-none font-extrabold text-[#D70015] tabular-nums">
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
            <h2 className="text-[22px] font-extrabold tracking-tight text-ink-primary">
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
                  ? { text: '#007A3D', bg: 'rgba(52, 199, 89, 0.14)', label: 'HIJAU • AMAN' }
                  : sc.riskCategory === 'PANTAU'
                    ? { text: '#B25000', bg: 'rgba(255, 149, 0, 0.15)', label: 'PANTAU' }
                    : { text: '#D70015', bg: 'rgba(255, 59, 48, 0.14)', label: 'RISIKO TINGGI' }

              return (
                <article key={sc.developerId} className="card-swift flex flex-col justify-between p-5 sm:p-6">
                  <div>
                    <div className="flex items-start gap-4">
                      <ScoreRing score={sc.score} risk={sc.riskCategory} />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-ink-secondary">{sc.kanwil}</span>
                          <span
                            className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold"
                            style={{ color: badge.text, background: badge.bg }}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <h3 className="mt-1 text-[18px] leading-snug font-extrabold text-ink-primary">
                          {sc.developerName}
                        </h3>

                        <dl className="mt-3 grid grid-cols-4 gap-2 text-center text-[11px]">
                          <div className="rounded-xl bg-[#F8FAFC] p-2">
                            <dt className="text-ink-secondary">Tiket</dt>
                            <dd className="font-mono text-[14px] font-extrabold text-ink-primary tabular-nums">
                              {sc.ticketCount}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#F8FAFC] p-2">
                            <dt className="text-ink-secondary">P1 Aktif</dt>
                            <dd className="font-mono text-[14px] font-extrabold text-[#D70015] tabular-nums">
                              {sc.openCriticalCount}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#F8FAFC] p-2">
                            <dt className="text-ink-secondary">Lewat SLA</dt>
                            <dd className="font-mono text-[14px] font-extrabold text-[#B25000] tabular-nums">
                              {sc.breachedTicketCount}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#F8FAFC] p-2">
                            <dt className="text-ink-secondary">Duplikat</dt>
                            <dd className="font-mono text-[14px] font-extrabold text-[#C81E3A] tabular-nums">
                              {sc.duplicateAlertCount}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>

                    {/* Bank Credit Action Recommendation */}
                    <div
                      className="mt-4 rounded-2xl p-3.5 text-[13px]"
                      style={{
                        background: sc.retentionReleaseEligible
                          ? 'rgba(52, 199, 89, 0.10)'
                          : 'rgba(255, 149, 0, 0.12)',
                      }}
                    >
                      <p
                        className="flex items-center gap-1.5 font-bold"
                        style={{ color: sc.retentionReleaseEligible ? '#007A3D' : '#9A4400' }}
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
        <h2 className="text-[22px] font-extrabold tracking-tight text-ink-primary">
          Peta Mutu Proyek & Unit Agunan Pasca-BAST
        </h2>
        <p className="text-[14px] text-ink-secondary">
          Inspeksi kondisi fisik unit rumah subsidi per ID Konstruksi SiPetruk beserta sebaran titik cacat pada denah.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                    <span className="font-mono text-[12px] font-extrabold text-[#0F3D6E]">
                      {unit.sipetrukId}
                    </span>
                    <span
                      className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums"
                      style={{
                        color: p1 > 0 ? '#D70015' : openCount > 0 ? '#B25000' : '#007A3D',
                        background:
                          p1 > 0
                            ? 'rgba(255,59,48,0.12)'
                            : openCount > 0
                              ? 'rgba(255,149,0,0.14)'
                              : 'rgba(52,199,89,0.14)',
                      }}
                    >
                      {p1 > 0 ? `${p1} P1 Kritis` : openCount > 0 ? `${openCount} Aktif` : 'Unit Sehat'}
                    </span>
                  </div>

                  <h3 className="mt-2 text-[17px] font-extrabold text-ink-primary">{unit.projectName}</h3>
                  <p className="mt-0.5 flex items-center gap-1 text-[13px] text-ink-secondary">
                    <MapPin size={14} aria-hidden="true" />
                    {`${unit.address} • Tipe ${unit.unitType}`}
                  </p>
                  <p className="mt-1 text-[12px] font-medium text-ink-secondary">{dev?.name ?? '-'}</p>

                  {/* Warranty progress */}
                  <div className="mt-4 rounded-xl bg-[#F8FAFC] p-3 ring-1 ring-slate-900/6">
                    <div className="flex items-center justify-between text-[12px] font-bold">
                      <span className="text-ink-secondary">Masa Retensi BAST</span>
                      <span className="font-mono text-ink-primary tabular-nums">
                        {`${w.remainingDays}/${w.retentionDays} hari`}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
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
