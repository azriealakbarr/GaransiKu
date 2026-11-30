import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { ArrowLeft, ArrowRight, Camera, Info, MapPin, Sparkles, WifiOff } from 'lucide-react'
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
  /** Real `Date.now()` from the shell clock. */
  now: number
  onEvent: (event: AppEvent) => AppState
  /** Called after a successful submit, once the success animation has played. */
  onSubmitted: () => void
}

type Step = 1 | 2 | 3
type SubmitStatus = 'idle' | 'sent' | 'queued' | 'rejected'

const SCAN_MS = 900
const SUCCESS_MS = 1500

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

const STEP_LABELS = ['Foto', 'Lokasi', 'Kirim'] as const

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

  /** Fingerprints the photo, then shows the 900ms scanning shimmer. */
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
      // Demo only: forces a hash 4 bits away from #GK-2026-0089 so the 94% warning can be shown.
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
    // Keep the pin if it is already inside this room.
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
        <div role="alert" className="flex items-start gap-2 rounded-2xl p-3 text-[14px] leading-snug font-semibold" style={{ background: 'rgba(255, 149, 0, 0.14)', color: '#B25000' }}>
          <Info size={18} className="mt-px shrink-0" aria-hidden />
          Masa retensi unit ini sudah berakhir. Laporan cacat baru tidak dapat diajukan.
        </div>
      )}

      {step === 1 && (
        <section aria-labelledby="lapor-step-1" className="card-swift flex flex-col gap-3.5 p-4">
          <div>
            <h2 id="lapor-step-1" className="text-[19px] font-bold tracking-[-0.02em]">
              Langkah 1: Ambil Bukti Foto
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-secondary">Foto diperiksa keasliannya sebelum laporan dikirim.</p>
          </div>

          <div
            className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-100"
            style={{ boxShadow: 'inset 0 0 0 1px rgba(15,23,42,0.1)', border: photo ? 'none' : '2px dashed #94A3B8' }}
          >
            {photo ? (
              <img src={photo.photoUrl} alt="Foto cacat yang dipilih" width={640} height={480} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-ink-secondary">
                <Camera size={36} aria-hidden />
                <p className="text-[14px] font-semibold">Ambil foto cacat dengan kamera, atau pilih contoh foto di bawah.</p>
              </div>
            )}

            <span className="glass-ultra-thin absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold text-ink-primary tabular-nums">
              {`${unit?.sipetrukId ?? '-'} \u2022 ${formatDateTime(photo?.capturedAt ?? effectiveNow)}`}
            </span>

            {scanning && (
              <div className="absolute inset-0" role="status" aria-live="polite">
                <div className="absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(135deg, rgba(88,86,214,0.14), rgba(13,148,136,0.14))' }}>
                  {!reducedMotion && <div className="buyer-scan-band absolute inset-y-0 left-0 w-1/3" />}
                </div>
                <span className="glass-ultra-thin absolute right-2.5 bottom-2.5 left-2.5 flex items-center gap-2 rounded-2xl px-3 py-2 text-[13px] leading-snug font-bold text-ink-primary">
                  <Sparkles size={16} className="shrink-0" style={{ color: '#4338CA' }} aria-hidden />
                  Memverifikasi keaslian foto &amp; menganalisis kerusakan...
                </span>
              </div>
            )}
          </div>

          {photoReady && verification && (
            <div className="buyer-fade-up flex flex-col gap-2">
              <div>
                <VerificationPill verification={verification} />
              </div>
              <p className="text-[12px] leading-snug text-ink-secondary tabular-nums">
                {verification.status === 'DUPLICATE_SUSPECTED'
                  ? 'Anda tetap dapat melanjutkan. Developer dan BTN akan memeriksa kemiripan ini.'
                  : `Sidik jari foto ${photo.hash64} \u2022 waktu pengambilan ${formatDateTime(photo.capturedAt)}`}
              </p>
            </div>
          )}

          <label className="btn-swift-accent relative flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 text-[18px] font-bold focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[#0F3D6E]">
            <Camera size={20} aria-hidden />
            Ambil Foto
            <input type="file" accept="image/*" capture="environment" onChange={onFile} className="sr-only" aria-label="Ambil foto dengan kamera atau pilih berkas gambar" />
          </label>

          <div>
            <p className="mb-1.5 text-[12px] font-bold tracking-wide text-ink-secondary uppercase">Contoh foto untuk demo desktop</p>
            <div className="buyer-hide-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Contoh foto">
              {PRESETS.map((p) => (
                <button key={p.scene} type="button" onClick={() => onPreset(p)} disabled={scanning} className="btn-swift-tinted min-h-11 shrink-0 px-3.5 text-[14px] font-semibold">
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={onDuplicatePreset}
                disabled={scanning}
                className="pressable min-h-11 shrink-0 rounded-[14px] px-3.5 text-[14px] font-semibold disabled:opacity-55"
                style={{ background: 'rgba(255, 45, 85, 0.12)', color: '#C81E3A' }}
              >
                Foto daur ulang (94%)
              </button>
            </div>
          </div>

          <button type="button" onClick={() => setStep(2)} disabled={!photoReady || expired} className="btn-swift-primary flex min-h-12 w-full items-center justify-center gap-2 text-[16px] font-bold">
            Lanjut: Tandai Lokasi
            <ArrowRight size={18} aria-hidden />
          </button>
        </section>
      )}

      {step === 2 && (
        <section aria-labelledby="lapor-step-2" className="card-swift flex flex-col gap-3.5 p-4">
          <div>
            <h2 id="lapor-step-2" className="text-[19px] font-bold tracking-[-0.02em]">
              Langkah 2: Tandai Lokasi di Denah
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-secondary">Ketuk titik kerusakan pada denah. Pin akan jatuh di titik tersebut.</p>
          </div>

          <FloorplanCanvas mode="pick" tickets={unitTickets} draftPin={pin} highlightRoom={room || null} onPick={placePin} />

          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-primary tabular-nums" aria-live="polite">
            <MapPin size={15} aria-hidden />
            {pin ? `${room} \u2022 X ${pin.xPct}% \u2022 Y ${pin.yPct}%` : 'Belum ada titik. Ketuk denah atau pilih ruangan.'}
          </p>

          <div>
            <p id="room-pills-label" className="mb-1.5 text-[12px] font-bold tracking-wide text-ink-secondary uppercase">
              Ruangan
            </p>
            <div role="group" aria-labelledby="room-pills-label" className="buyer-hide-scrollbar -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1">
              {FLOORPLAN_ROOMS.map((r) => {
                const active = room === r.label
                return (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => chooseRoom(r.label)}
                    className={`pressable min-h-11 shrink-0 snap-start rounded-full px-4 text-[14px] font-semibold ${active ? 'btn-swift-primary' : 'btn-swift-tinted'}`}
                  >
                    {r.label}
                  </button>
                )
              })}
            </div>
          </div>

          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-primary">
            Kategori cacat
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-11 rounded-xl border border-slate-900/15 bg-white px-3 text-[16px] font-normal text-ink-primary"
            >
              <option value="" disabled>
                Pilih kategori
              </option>
              {DEFECT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-primary">
            Deskripsi singkat
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={240}
              placeholder="Contoh: rembesan air pada dinding kamar mandi"
              className="rounded-xl border border-slate-900/15 bg-white px-3 py-2.5 text-[16px] font-normal text-ink-primary placeholder:text-slate-500"
            />
          </label>

          <div className="grid grid-cols-[auto_1fr] gap-2.5">
            <button type="button" onClick={() => setStep(1)} className="btn-swift-tinted flex min-h-12 items-center justify-center gap-1.5 px-4 text-[15px] font-bold">
              <ArrowLeft size={18} aria-hidden />
              Kembali
            </button>
            <button type="button" onClick={() => setStep(3)} disabled={!step2Ready} className="btn-swift-primary flex min-h-12 items-center justify-center gap-2 text-[16px] font-bold">
              Lanjut: Konfirmasi
              <ArrowRight size={18} aria-hidden />
            </button>
          </div>
        </section>
      )}

      {step === 3 && photo && pin && severity && verification && (
        <section aria-labelledby="lapor-step-3" className="card-swift flex flex-col gap-3.5 p-4">
          <div>
            <h2 id="lapor-step-3" className="text-[19px] font-bold tracking-[-0.02em]">
              Langkah 3: Konfirmasi &amp; Kirim
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-secondary">Periksa saran klasifikasi sebelum laporan dikirim ke developer.</p>
          </div>

          <div
            className="rounded-2xl p-[1.5px]"
            style={{ background: 'linear-gradient(135deg, #5856D6, #0D9488)' }}
          >
            <div className="rounded-[14.5px] bg-white p-3.5">
              <p className="flex items-center gap-1.5 text-[12px] font-bold tracking-wide uppercase" style={{ color: '#4338CA' }}>
                <Sparkles size={14} aria-hidden />
                Saran Klasifikasi Kerusakan
              </p>
              <p className="mt-1.5 text-[17px] leading-snug font-bold" style={{ color: SEVERITY_STYLE[severity].text }}>
                {`Saran Klasifikasi: ${SEVERITY_LABEL[severity]} - ${defectName}`}
              </p>
              <p className="mt-1 text-[15px] font-semibold text-ink-primary tabular-nums">{`Estimasi SLA: ${slaDaysFor(severity)} Hari`}</p>
            </div>
          </div>

          <div>
            <VerificationPill verification={verification} />
          </div>

          <div className="flex gap-3">
            <img src={photo.photoUrl} alt="Foto cacat yang akan dikirim" width={80} height={80} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
            <dl className="min-w-0 flex-1 text-[13px]">
              <dt className="sr-only">Lokasi</dt>
              <dd className="font-bold text-ink-primary tabular-nums">{`${room} \u2022 X ${pin.xPct}% \u2022 Y ${pin.yPct}%`}</dd>
              <dt className="sr-only">Kategori</dt>
              <dd className="mt-0.5 text-ink-secondary">{category}</dd>
              <dt className="sr-only">Deskripsi</dt>
              <dd className="mt-0.5 leading-snug text-ink-primary">{trimmedDescription}</dd>
            </dl>
          </div>

          <p className="text-[12px] leading-snug text-ink-secondary tabular-nums">
            {`Kelayakan garansi dihitung dari waktu foto diambil (${formatDateTime(photo.capturedAt)}), bukan waktu pengiriman.`}
          </p>

          {state.isOffline && (
            <p className="flex items-start gap-2 rounded-xl p-3 text-[13px] leading-snug font-semibold" style={{ background: 'rgba(255, 149, 0, 0.14)', color: '#B25000' }}>
              <WifiOff size={16} className="mt-px shrink-0" aria-hidden />
              Mode offline aktif. Laporan disimpan di antrean perangkat dan dikirim saat sinyal kembali.
            </p>
          )}

          {status === 'rejected' && (
            <p role="alert" className="rounded-xl p-3 text-[13px] leading-snug font-semibold" style={{ background: 'rgba(255, 59, 48, 0.12)', color: '#D70015' }}>
              Laporan ditolak karena waktu foto berada di luar masa retensi unit ini.
            </p>
          )}

          <SubmitButton status={status} disabled={expired || status === 'rejected'} onClick={submit} />

          {status === 'idle' && (
            <button type="button" onClick={() => setStep(2)} className="btn-swift-tinted flex min-h-12 items-center justify-center gap-1.5 text-[15px] font-bold">
              <ArrowLeft size={18} aria-hidden />
              Ubah Detail
            </button>
          )}
        </section>
      )}
    </div>
  )
}

function StepIndicator({ step }: { step: Step }) {
  return (
    <ol className="card-swift relative grid grid-cols-3 p-1.5" aria-label="Langkah laporan">
      <span
        aria-hidden
        className="absolute top-1.5 bottom-1.5 left-1.5 rounded-[14px]"
        style={{
          width: 'calc((100% - 12px) / 3)',
          background: 'rgba(15, 61, 110, 0.12)',
          transform: `translateX(${(step - 1) * 100}%)`,
          transition: 'transform 440ms var(--ease-spring)',
        }}
      />
      {STEP_LABELS.map((label, i) => {
        const n = i + 1
        const active = n === step
        return (
          <li
            key={label}
            aria-current={active ? 'step' : undefined}
            className={`relative flex min-h-11 items-center justify-center gap-1.5 text-[14px] ${active ? 'font-bold text-brand-navy' : 'font-semibold text-ink-secondary'}`}
          >
            <span
              aria-hidden
              className="flex h-5 w-5 items-center justify-center rounded-full text-[12px] font-bold tabular-nums"
              style={{ background: n <= step ? '#0F3D6E' : 'rgba(15,23,42,0.12)', color: n <= step ? '#FFFFFF' : '#334155' }}
            >
              {n}
            </span>
            {label}
            <span className="sr-only">{`Langkah ${n} dari 3`}</span>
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
      className="btn-swift-accent flex min-h-14 w-full items-center justify-center gap-2.5 text-[18px] font-bold"
      style={done ? { filter: 'none', opacity: 1 } : undefined}
    >
      {done ? (
        <>
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden>
            <circle cx="13" cy="13" r="11.5" stroke="#FFFFFF" strokeWidth="2" opacity="0.5" />
            <path className="buyer-check-path" d="M7.5 13.5l4 4 7-8" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {status === 'queued' ? 'Tersimpan di Antrean' : 'Laporan Terkirim'}
        </>
      ) : (
        <>Kirim Laporan Cacat</>
      )}
    </button>
  )
}
