import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { ArrowLeft, ArrowRight, Camera, Info, MapPin, ScanSearch, Stamp, WifiOff } from 'lucide-react'
import type { AppEvent, AppState, FloorplanPin } from '../../core/types'
import { SIMULATED_DUPLICATE_HASH } from '../../core/initial'
import { getActiveUnit, getEffectiveNow, getWarrantyStatus } from '../../core/selectors'
import { classifyDefectDraft, verifyPhotoFingerprint } from '../../core/verification'
import {
  computePhotoFingerprint,
  createSamplePhotoDataUrl,
  createSampleCapture,
  type CapturedPhotoFingerprint,
  type SampleScene,
} from '../../effects/imageHash'
import { VerificationPill, useReducedMotion } from './badges'
import { FloorplanCanvas } from './FloorplanCanvas'
import { FLOORPLAN_ROOMS, findRoomByLabel, roomAt, roomCenter } from './floorplan'
import {
  DEFECT_CATEGORIES,
  SEVERITY_LABEL,
  SEVERITY_STYLE,
  describeDefect,
  formatDateTime,
  slaDaysFor,
} from './format'

interface Props {
  state: AppState
  now: number
  onEvent: (event: AppEvent) => AppState
  onSubmitted: () => void
}

type Step = 1 | 2 | 3
type SubmitStatus = 'idle' | 'sent' | 'queued' | 'rejected'

const SCAN_MS = 900
const SUCCESS_MS = 1400

interface Preset {
  scene: SampleScene
  label: string
  category: string
  description: string
}

const PRESETS: readonly Preset[] = [
  { scene: 'roof', label: 'Atap bocor', category: 'Atap & Struktur', description: 'Atap bocor deras saat hujan, air menetes ke lantai.' },
  { scene: 'seep', label: 'Rembesan dinding', category: 'Instalasi Air & Sanitasi', description: 'Rembesan air pada dinding, permukaan terasa lembap.' },
  { scene: 'crack', label: 'Retak dinding', category: 'Dinding & Plesteran', description: 'Retak rambut pada plesteran dinding.' },
  { scene: 'paint', label: 'Cat mengelupas', category: 'Finishing', description: 'Cat dinding mengelupas di beberapa titik.' },
]

const STEP_LABELS = ['1. Foto Bukti', '2. Tempel Lakban', '3. Paraf Kirim'] as const

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export function ReportFlow({ state, now, onEvent, onSubmitted }: Props) {
  const reducedMotion = useReducedMotion()
  const effectiveNow = getEffectiveNow(state, now)
  const unit = getActiveUnit(state)
  const warranty = unit ? getWarrantyStatus(unit, effectiveNow) : null
  const expired = warranty?.tone === 'EXPIRED'

  const [step, setStep] = useState<Step>(1)
  const [photo, setPhoto] = useState<CapturedPhotoFingerprint | null>(null)
  const [scanning, setScanning] = useState(false)
  const [pin, setPin] = useState<FloorplanPin | null>(null)
  const [room, setRoom] = useState('')
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<SubmitStatus>('idle')

  const tokenRef = useRef(0)
  const mountedRef = useRef(true)
  const submitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const nowRef = useRef(effectiveNow)
  nowRef.current = effectiveNow

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (submitTimerRef.current) clearTimeout(submitTimerRef.current)
    }
  }, [])

  const unitTickets = useMemo(
    () => state.tickets.filter((t) => t.sipetrukId === state.activeSipetrukId),
    [state.tickets, state.activeSipetrukId],
  )

  const verification = useMemo(() => {
    if (!photo) return null
    const existing = state.tickets.flatMap((t) => [
      { ticketId: t.id, hash64: t.beforePhoto.hash64 },
      ...(t.afterPhoto ? [{ ticketId: t.id, hash64: t.afterPhoto.hash64 }] : []),
    ])
    return verifyPhotoFingerprint(photo, existing)
  }, [photo, state.tickets])

  const acceptPhoto = useCallback(async (build: (capturedAt: number) => Promise<CapturedPhotoFingerprint>, preset?: Preset) => {
    const token = ++tokenRef.current
    setScanning(true)
    setPhoto(null)
    setStatus('idle')
    const fp = await build(nowRef.current)
    if (!mountedRef.current || token !== tokenRef.current) return
    setPhoto(fp)
    if (preset) {
      setCategory((c) => c || preset.category)
      setDescription((d) => d || preset.description)
    }
    await sleep(SCAN_MS)
    if (!mountedRef.current || token !== tokenRef.current) return
    setScanning(false)
  }, [])

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0]
    e.currentTarget.value = ''
    if (!file) return
    void acceptPhoto((capturedAt) => computePhotoFingerprint(file, capturedAt))
  }

  const onPreset = (preset: Preset) => {
    void acceptPhoto((capturedAt) => createSampleCapture(preset.scene, capturedAt), preset)
  }

  const onDuplicatePreset = () => {
    void acceptPhoto(async (capturedAt) => {
      const fp = await computePhotoFingerprint(createSamplePhotoDataUrl('paint', 'contoh-daur-ulang'), capturedAt)
      return { ...fp, hash64: SIMULATED_DUPLICATE_HASH }
    })
  }

  const placePin = (next: FloorplanPin) => {
    setPin(next)
    setRoom(roomAt(next.xPct, next.yPct).label)
  }

  const chooseRoom = (label: string) => {
    setRoom(label)
    const target = findRoomByLabel(label)
    if (!target) return
    if (pin && roomAt(pin.xPct, pin.yPct).id === target.id) return
    setPin(roomCenter(target))
  }

  const resetFlow = () => {
    tokenRef.current++
    setStep(1)
    setPhoto(null)
    setScanning(false)
    setPin(null)
    setRoom('')
    setCategory('')
    setDescription('')
    setStatus('idle')
  }

  const trimmedDescription = description.trim()
  const step2Ready = pin !== null && room !== '' && category !== '' && trimmedDescription.length >= 5
  const severity = step2Ready ? classifyDefectDraft(category, trimmedDescription, room) : null
  const defectName = describeDefect(category, trimmedDescription)

  const submit = () => {
    if (!photo || !pin || !severity || status !== 'idle' || expired) return
    const event: AppEvent = {
      type: 'SUBMIT_DEFECT',
      draft: { category, title: `${defectName} di ${room}`, description: trimmedDescription, room },
      pin: { xPct: pin.xPct, yPct: pin.yPct },
      capturedAt: photo.capturedAt,
      photoFingerprint: { hash64: photo.hash64, photoUrl: photo.photoUrl },
    }
    const before = state.tickets.length + state.offlineQueue.length
    const next = onEvent(event)
    const queued = next.offlineQueue.length > state.offlineQueue.length
    const created = next.tickets.length + next.offlineQueue.length > before
    if (!created) {
      setStatus('rejected')
      return
    }
    setStatus(queued ? 'queued' : 'sent')
    submitTimerRef.current = setTimeout(() => {
      submitTimerRef.current = null
      if (!mountedRef.current) return
      resetFlow()
      onSubmitted()
    }, SUCCESS_MS)
  }

  const photoReady = photo !== null && !scanning

  return (
    <div className="flex flex-col gap-4">
      <StepIndicator step={step} />

      {expired && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[3px] border-2 border-[#9A3412] bg-[#FFEDD5] p-3 text-[13.5px] leading-snug font-bold text-[#9A3412]"
        >
          <Info size={18} className="mt-px shrink-0" aria-hidden />
          <span>Masa retensi unit ini sudah berakhir. Formulir laporan cacat baru ditutup.</span>
        </div>
      )}

      {step === 1 && (
        <section aria-labelledby="lapor-step-1" className="card-swift flex flex-col gap-3.5 p-4">
          <div className="border-b border-dashed border-[#78350F]/40 pb-2">
            <h2 id="lapor-step-1" className="text-[18px] font-extrabold tracking-tight text-ink-primary">
              Bagian 1: Lampirkan Foto Kondisi Awal
            </h2>
            <p className="mt-0.5 text-[12.5px] text-ink-secondary">
              Foto dipindai sidik jari visual 64-bit dan ditempelkan ke formulir BAST.
            </p>
          </div>

          <div
            className="relative aspect-[4/3] w-full overflow-hidden rounded-[3px] bg-[#EFECE4]"
            style={{
              border: photo ? '2px solid #1C1917' : '2px dashed #78350F',
            }}
          >
            {photo ? (
              <img
                src={photo.photoUrl}
                alt="Foto cacat yang dipilih"
                width={640}
                height={480}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-ink-secondary">
                <Camera size={34} aria-hidden />
                <p className="text-[13.5px] font-bold">
                  Potret bagian bangunan yang rusak, atau pilih sampel foto uji di bawah.
                </p>
              </div>
            )}

            <span className="masking-tape absolute top-2 left-2 px-2.5 py-0.5 font-mono text-[10.5px] font-extrabold text-[#1C1917] tabular-nums">
              {`${unit?.sipetrukId ?? '-'} • ${formatDateTime(photo?.capturedAt ?? effectiveNow)}`}
            </span>

            {scanning && (
              <div className="absolute inset-0" role="status" aria-live="polite">
                <div className="absolute inset-0 overflow-hidden bg-[#14284B]/12">
                  {!reducedMotion && <div className="buyer-scan-band absolute inset-y-0 left-0 w-1/3" />}
                </div>
                <span className="absolute right-2.5 bottom-2.5 left-2.5 flex items-center gap-2 rounded-[3px] border-2 border-[#1C1917] bg-[#FCFBF8] px-3 py-2 font-mono text-[12px] leading-snug font-extrabold text-ink-primary">
                  <ScanSearch size={16} className="shrink-0 text-[#0F5D4E]" aria-hidden />
                  MEMERIKSA SIDIK JARI 64-BIT &amp; KEASLIAN FOTO...
                </span>
              </div>
            )}
          </div>

          {photoReady && verification && (
            <div className="buyer-fade-up flex flex-col gap-1.5">
              <div>
                <VerificationPill verification={verification} />
              </div>
              <p className="font-mono text-[11px] leading-snug text-ink-secondary tabular-nums">
                {verification.status === 'DUPLICATE_SUSPECTED'
                  ? 'Laporan tetap dapat dikirim; tembusan Developer & BTN akan meninjau peringatan ini.'
                  : `dHash: ${photo.hash64} • Jam potret: ${formatDateTime(photo.capturedAt)}`}
              </p>
            </div>
          )}

          <label className="btn-swift-accent relative flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 text-[16px] font-extrabold focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[#14284B]">
            <Camera size={19} aria-hidden />
            Ambil Foto Bukti
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={onFile}
              className="sr-only"
              aria-label="Ambil foto dengan kamera atau pilih berkas gambar"
            />
          </label>

          <div>
            <p className="mb-1.5 font-mono text-[10.5px] font-extrabold tracking-wider text-ink-secondary uppercase">
              Sampel foto uji (untuk demo laptop):
            </p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Contoh foto">
              {PRESETS.map((p) => (
                <button
                  key={p.scene}
                  type="button"
                  onClick={() => onPreset(p)}
                  disabled={scanning}
                  className="btn-swift-tinted min-h-11 px-3 text-[12.5px] font-bold"
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={onDuplicatePreset}
                disabled={scanning}
                className="pressable min-h-11 rounded-[3px] border-[1.5px] border-[#B91C1C] bg-[#FEE2E2] px-3 font-mono text-[12px] font-extrabold text-[#991B1B] disabled:opacity-55"
              >
                Foto daur ulang (94%)
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep(2)}
            disabled={!photoReady || expired}
            className="btn-swift-primary flex min-h-12 w-full items-center justify-center gap-2 text-[15px] font-extrabold"
          >
            Lanjut: Tempel Lakban di Denah
            <ArrowRight size={17} aria-hidden />
          </button>
        </section>
      )}

      {step === 2 && (
        <section aria-labelledby="lapor-step-2" className="card-swift flex flex-col gap-3.5 p-4">
          <div className="border-b border-dashed border-[#78350F]/40 pb-2">
            <h2 id="lapor-step-2" className="text-[18px] font-extrabold tracking-tight text-ink-primary">
              Bagian 2: Tempel Lakban Lokasi di Denah
            </h2>
            <p className="mt-0.5 text-[12.5px] text-ink-secondary">
              Ketuk posisi dinding/atap pada gambar kerja untuk menempel lakban penanda.
            </p>
          </div>

          <FloorplanCanvas mode="pick" tickets={unitTickets} draftPin={pin} highlightRoom={room || null} onPick={placePin} />

          <p className="flex items-center gap-1.5 font-mono text-[12px] font-extrabold text-ink-primary tabular-nums" aria-live="polite">
            <MapPin size={15} aria-hidden />
            {pin ? `${room} • KOORDINAT X ${pin.xPct}% • Y ${pin.yPct}%` : 'Belum ada lakban. Ketuk denah atau pilih ruangan.'}
          </p>

          <div>
            <p id="room-pills-label" className="mb-1.5 font-mono text-[10.5px] font-extrabold tracking-wider text-ink-secondary uppercase">
              Pilih Ruangan:
            </p>
            <div role="group" aria-labelledby="room-pills-label" className="flex flex-wrap gap-1.5">
              {FLOORPLAN_ROOMS.map((r) => {
                const active = room === r.label
                return (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => chooseRoom(r.label)}
                    className={`min-h-11 px-3 text-[12.5px] font-extrabold ${
                      active ? 'btn-swift-primary' : 'btn-swift-tinted'
                    }`}
                  >
                    {r.label}
                  </button>
                )
              })}
            </div>
          </div>

          <label className="flex flex-col gap-1 text-[13px] font-extrabold text-ink-primary">
            Jenis / Kategori Kerusakan
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-11 rounded-[3px] border-[1.5px] border-[#1C1917] bg-white px-3 text-[15px] font-medium text-ink-primary"
            >
              <option value="" disabled>
                Pilih kategori komponen bangunan
              </option>
              {DEFECT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-[13px] font-extrabold text-ink-primary">
            Uraian Temuan Lapangan
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={240}
              placeholder="Contoh: rembesan air pada dinding kamar mandi dekat kran"
              className="rounded-[3px] border-[1.5px] border-[#1C1917] bg-white px-3 py-2 text-[15px] font-normal text-ink-primary placeholder:text-ink-muted"
            />
          </label>

          <div className="grid grid-cols-[auto_1fr] gap-2.5">
            <button type="button" onClick={() => setStep(1)} className="btn-swift-tinted flex min-h-12 items-center justify-center gap-1.5 px-4 text-[14px] font-extrabold">
              <ArrowLeft size={17} aria-hidden />
              Kembali
            </button>
            <button type="button" onClick={() => setStep(3)} disabled={!step2Ready} className="btn-swift-primary flex min-h-12 items-center justify-center gap-2 text-[15px] font-extrabold">
              Lanjut: Periksa Tembusan
              <ArrowRight size={17} aria-hidden />
            </button>
          </div>
        </section>
      )}

      {step === 3 && photo && pin && severity && verification && (
        <section aria-labelledby="lapor-step-3" className="card-swift flex flex-col gap-3.5 p-4">
          <div className="border-b border-dashed border-[#78350F]/40 pb-2">
            <h2 id="lapor-step-3" className="text-[18px] font-extrabold tracking-tight text-ink-primary">
              Bagian 3: Stempel Triase &amp; Terbitkan Rangkap 3
            </h2>
            <p className="mt-0.5 text-[12.5px] text-ink-secondary">
              Laporan ini akan langsung menembus ke Lembar Merah Muda Developer dan Lembar Putih BTN.
            </p>
          </div>

          <div className="rounded-[3px] border-2 border-[#1C1917] bg-[#FCFBF8] p-3.5">
            <p className="flex items-center gap-1.5 font-mono text-[11px] font-extrabold tracking-wider text-[#14284B] uppercase">
              <Stamp size={14} aria-hidden />
              HASIL TRIASE KEPARAHAN &amp; TENGGAT SLA
            </p>
            <p className="mt-1.5 text-[16px] leading-snug font-extrabold" style={{ color: SEVERITY_STYLE[severity].text }}>
              {`${SEVERITY_LABEL[severity]}: ${defectName}`}
            </p>
            <p className="mt-1 font-mono text-[13.5px] font-extrabold text-ink-primary tabular-nums">
              {`BATAS WAKTU PERBAIKAN (SLA): ${slaDaysFor(severity)} HARI KALENDER`}
            </p>
          </div>

          <div>
            <VerificationPill verification={verification} />
          </div>

          <div className="flex gap-3 rounded-[3px] border border-[#1C1917]/25 bg-white p-2.5">
            <img src={photo.photoUrl} alt="Foto cacat yang akan dikirim" width={80} height={80} className="h-20 w-20 shrink-0 rounded-[2px] border border-[#1C1917] object-cover" />
            <dl className="min-w-0 flex-1 text-[13px]">
              <dt className="sr-only">Lokasi</dt>
              <dd className="font-mono font-extrabold text-ink-primary tabular-nums">{`${room} • X ${pin.xPct}% • Y ${pin.yPct}%`}</dd>
              <dt className="sr-only">Kategori</dt>
              <dd className="mt-0.5 font-semibold text-ink-secondary">{category}</dd>
              <dt className="sr-only">Deskripsi</dt>
              <dd className="mt-0.5 leading-snug text-ink-primary">{trimmedDescription}</dd>
            </dl>
          </div>

          <p className="font-mono text-[11px] leading-snug text-ink-secondary tabular-nums">
            {`Keabsahan retensi dihitung dari jam foto diambil (${formatDateTime(photo.capturedAt)}).`}
          </p>

          {state.isOffline && (
            <p className="flex items-start gap-2 rounded-[3px] border-[1.5px] border-[#9A3412] bg-[#FFEDD5] p-3 text-[12.5px] leading-snug font-bold text-[#9A3412]">
              <WifiOff size={16} className="mt-px shrink-0" aria-hidden />
              Mode offline aktif. Berkas disimpan di perangkat dan otomatis disinkronkan saat sinyal pulih.
            </p>
          )}

          {status === 'rejected' && (
            <p role="alert" className="rounded-[3px] border-2 border-[#B91C1C] bg-[#FEE2E2] p-3 text-[13px] leading-snug font-bold text-[#991B1B]">
              Berkas ditolak karena waktu foto melewati batas masa retensi BAST unit ini.
            </p>
          )}

          <SubmitButton status={status} disabled={expired || status === 'rejected'} onClick={submit} />

          {status === 'idle' && (
            <button type="button" onClick={() => setStep(2)} className="btn-swift-tinted flex min-h-12 items-center justify-center gap-1.5 text-[14px] font-extrabold">
              <ArrowLeft size={17} aria-hidden />
              Koreksi Isian
            </button>
          )}
        </section>
      )}
    </div>
  )
}

function StepIndicator({ step }: { step: Step }) {
  return (
    <ol className="grid grid-cols-3 border-2 border-[#1C1917] bg-[#FCFBF8]" aria-label="Tahap pengisian formulir">
      {STEP_LABELS.map((label, i) => {
        const n = i + 1
        const active = n === step
        return (
          <li
            key={label}
            aria-current={active ? 'step' : undefined}
            className={`flex min-h-11 items-center justify-center border-r border-[#1C1917] px-1.5 text-center font-mono text-[11px] last:border-r-0 ${
              active ? 'bg-[#14284B] font-extrabold text-[#FDE68A]' : 'font-bold text-ink-secondary'
            }`}
          >
            {label}
          </li>
        )
      })}
    </ol>
  )
}

function SubmitButton({ status, disabled, onClick }: { status: SubmitStatus; disabled: boolean; onClick: () => void }) {
  const done = status === 'sent' || status === 'queued'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-live="polite"
      className="btn-swift-accent flex min-h-13 w-full items-center justify-center gap-2.5 text-[16px] font-extrabold"
    >
      {done ? (
        <>
          <svg width="24" height="24" viewBox="0 0 26 26" fill="none" aria-hidden>
            <rect x="2" y="2" width="22" height="22" rx="2" stroke="#FFFFFF" strokeWidth="2" />
            <path className="buyer-check-path" d="M7.5 13.5l4 4 7-8" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {status === 'queued' ? 'TERSIMPAN DI ANTREAN LOKAL' : 'BERKAS TEMBUSAN DITERBITKAN'}
        </>
      ) : (
        <>Terbitkan Berkas Laporan Cacat</>
      )}
    </button>
  )
}
