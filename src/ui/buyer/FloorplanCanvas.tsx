import { useCallback, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { Check, MapPin, Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import type { DefectTicket, FloorplanPin } from '../../core/types'
import { FLOORPLAN_ROOMS, clampPct, findRoomByLabel, roomCenter, roundPct } from './floorplan'
import { SEVERITY_LABEL, SEVERITY_SHORT, SEVERITY_STYLE, STATUS_LABEL } from './format'

interface Props {
  tickets: readonly DefectTicket[]
  /** `view` shows tappable ticket pins. `pick` lets the user drop one new pin. */
  mode?: 'view' | 'pick'
  draftPin?: FloorplanPin | null
  /** Room label to tint, for example the room chosen in the report flow. */
  highlightRoom?: string | null
  onSelectTicket?: (ticket: DefectTicket) => void
  onPick?: (pin: FloorplanPin) => void
}

const MIN_ZOOM = 1
const MAX_ZOOM = 3
const ZOOM_STEP = 0.5
const DRAG_THRESHOLD_PX = 5

const WALL = '#1E293B'

function PlanDrawing({ highlightRoom }: { highlightRoom: string | null | undefined }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className="absolute inset-0 h-full w-full"
      role="img"
      aria-label="Denah Rumah Subsidi Tipe 36/60: Kamar Depan, Ruang Utama, Kamar Belakang, Dapur/Belakang, dan Kamar Mandi"
    >
      <defs>
        <pattern id="plan-grid" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M5 0H0V5" fill="none" stroke="#E2E8F0" strokeWidth="0.15" />
        </pattern>
      </defs>
      <rect width="100" height="100" fill="#FFFFFF" />
      <rect width="100" height="100" fill="url(#plan-grid)" />

      {FLOORPLAN_ROOMS.map((r) => (
        <rect
          key={r.id}
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.h}
          fill={highlightRoom === r.label ? 'rgba(13, 148, 136, 0.16)' : '#F8FAFC'}
          style={{ transition: 'fill 240ms ease' }}
        />
      ))}

      {/* Furniture and fixtures */}
      <g fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.4">
        {/* Kamar Depan bed */}
        <rect x="8" y="26" width="16" height="20" rx="1" />
        <rect x="9.5" y="27.5" width="5.5" height="4" rx="1" />
        <rect x="17" y="27.5" width="5.5" height="4" rx="1" />
        {/* Kamar Belakang bed */}
        <rect x="8" y="70" width="16" height="20" rx="1" />
        <rect x="9.5" y="71.5" width="5.5" height="4" rx="1" />
        <rect x="17" y="71.5" width="5.5" height="4" rx="1" />
        {/* Ruang Utama sofa and table */}
        <rect x="60" y="38" width="30" height="8" rx="2" />
        <rect x="68" y="28" width="14" height="6" rx="1" />
        {/* Dapur counter, sink, stove */}
        <rect x="40" y="85" width="30" height="7" rx="0.6" />
        <rect x="50" y="86.4" width="7" height="4.2" rx="0.8" />
        <circle cx="63" cy="88" r="1.5" />
        <circle cx="67" cy="88" r="1.5" />
        {/* Kamar Mandi toilet, shower, basin */}
        <rect x="87" y="54" width="6" height="3" rx="0.6" />
        <ellipse cx="90" cy="60" rx="2.6" ry="3.4" />
        <rect x="75" y="78" width="19" height="13" rx="0.8" strokeDasharray="1.2 0.8" />
        <circle cx="78.5" cy="66" r="1.8" />
      </g>

      {/* Windows */}
      <g stroke="#60A5FA" strokeWidth="1.8" strokeLinecap="butt">
        <path d="M14 6H28M42 6H52M4 62V80M14 94H28M46 94H62M96 18V36M96 66V72" />
      </g>

      {/* Walls with door openings */}
      <g fill="none" stroke={WALL} strokeLinecap="square" strokeLinejoin="miter">
        <path d="M4 6H58M70 6H96V94H4V6" strokeWidth="1.4" />
        <path d="M38 6V36M38 46V62M38 72V94M4 50H46M64 50H96M72 50V62M72 72V94" strokeWidth="0.9" />
      </g>

      {/* Door leaves and swing arcs */}
      <g fill="none" stroke="#64748B" strokeWidth="0.35">
        <path d="M70 6V18M58 6A12 12 0 0 0 70 18" />
        <path d="M38 46H28M38 36A10 10 0 0 0 28 46" />
        <path d="M38 72H28M38 62A10 10 0 0 0 28 72" />
        <path d="M72 72H62M72 62A10 10 0 0 0 62 72" />
      </g>

      {/* Labels */}
      <g fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Plus Jakarta Sans', sans-serif" fontWeight="600" fill="#334155" textAnchor="middle">
        <text x="21" y="14" fontSize="3">Kamar Depan</text>
        <text x="82" y="16" fontSize="3">Ruang Utama</text>
        <text x="21" y="58" fontSize="3">Kamar Belakang</text>
        <text x="51" y="61" fontSize="3">Dapur/Belakang</text>
        <text x="84" y="57" fontSize="2.6">Kamar Mandi</text>
        <text x="50" y="3.4" fontSize="2.2" fill="#475569" letterSpacing="0.3">SISI DEPAN (TERAS)</text>
      </g>
    </svg>
  )
}

function PinGlyph({ ticket }: { ticket: DefectTicket }) {
  if (ticket.status === 'RESOLVED') return <Check size={16} strokeWidth={3.2} aria-hidden />
  return <span className="text-[11px] leading-none font-extrabold">{SEVERITY_SHORT[ticket.severity]}</span>
}

function pinColors(ticket: DefectTicket): { bg: string; fg: string } {
  if (ticket.status === 'RESOLVED') return { bg: '#34C759', fg: '#0F172A' }
  const solid = SEVERITY_STYLE[ticket.severity].solid
  return { bg: solid, fg: ticket.severity === 'MAJOR' ? '#0F172A' : '#FFFFFF' }
}

export function FloorplanCanvas({ tickets, mode = 'view', draftPin, highlightRoom, onSelectTicket, onPick }: Props) {
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [panning, setPanning] = useState(false)
  const viewportRef = useRef<HTMLDivElement>(null)
  const planRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ id: number; startX: number; startY: number; baseX: number; baseY: number; moved: boolean } | null>(null)
  const swallowClickRef = useRef(false)

  const clampOffset = useCallback((x: number, y: number, z: number) => {
    const size = viewportRef.current?.clientWidth ?? 0
    const max = ((z - 1) * size) / 2
    return { x: Math.min(max, Math.max(-max, x)), y: Math.min(max, Math.max(-max, y)) }
  }, [])

  const applyZoom = useCallback(
    (next: number) => {
      const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next))
      setZoom(z)
      setOffset((o) => clampOffset(o.x, o.y, z))
    },
    [clampOffset],
  )

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return
    dragRef.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, baseX: offset.x, baseY: offset.y, moved: false }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
      d.moved = true
      setPanning(true)
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    setOffset(clampOffset(d.baseX + dx, d.baseY + dy, zoom))
  }
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d || d.id !== e.pointerId) return
    dragRef.current = null
    setPanning(false)
    if (d.moved) {
      swallowClickRef.current = true
      setTimeout(() => {
        swallowClickRef.current = false
      }, 0)
    }
  }

  const pickFromEvent = (clientX: number, clientY: number) => {
    const rect = planRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0 || !onPick) return
    onPick({
      xPct: roundPct(((clientX - rect.left) / rect.width) * 100),
      yPct: roundPct(((clientY - rect.top) / rect.height) * 100),
    })
  }

  const onViewportClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mode !== 'pick' || swallowClickRef.current) return
    pickFromEvent(e.clientX, e.clientY)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (mode !== 'pick' || !onPick) return
    const step = e.shiftKey ? 5 : 2
    const base = draftPin ?? roomCenter(findRoomByLabel(highlightRoom ?? '') ?? FLOORPLAN_ROOMS[1])
    let next: FloorplanPin | null = null
    if (e.key === 'ArrowLeft') next = { xPct: base.xPct - step, yPct: base.yPct }
    else if (e.key === 'ArrowRight') next = { xPct: base.xPct + step, yPct: base.yPct }
    else if (e.key === 'ArrowUp') next = { xPct: base.xPct, yPct: base.yPct - step }
    else if (e.key === 'ArrowDown') next = { xPct: base.xPct, yPct: base.yPct + step }
    else if ((e.key === 'Enter' || e.key === ' ') && !draftPin) next = base
    if (!next) return
    e.preventDefault()
    onPick({ xPct: roundPct(clampPct(next.xPct)), yPct: roundPct(clampPct(next.yPct)) })
  }

  const interactivePins = mode === 'view'
  const counterScale = 1 / zoom

  return (
    <div className="relative">
      <div
        ref={viewportRef}
        role={mode === 'pick' ? 'group' : undefined}
        aria-label={
          mode === 'pick'
            ? 'Denah untuk menandai lokasi cacat. Ketuk denah, atau gunakan tombol panah untuk memindahkan pin.'
            : undefined
        }
        tabIndex={mode === 'pick' ? 0 : undefined}
        onKeyDown={onKeyDown}
        onClick={onViewportClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={`relative aspect-square w-full overflow-hidden rounded-2xl bg-white select-none ${
          mode === 'pick' ? 'cursor-crosshair' : zoom > 1 ? (panning ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y', boxShadow: 'inset 0 0 0 1px rgba(15, 23, 42, 0.08)' }}
      >
        <div
          ref={planRef}
          className="absolute inset-0"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: panning ? 'none' : 'transform 360ms var(--ease-ios)',
          }}
        >
          <PlanDrawing highlightRoom={highlightRoom} />

          {tickets.map((t, i) => {
            const colors = pinColors(t)
            const halo = t.severity === 'CRITICAL' && t.status !== 'RESOLVED'
            const label = `Pin ${t.id}, ${t.title}, ${SEVERITY_LABEL[t.severity]}, ${STATUS_LABEL[t.status]}`
            const common = {
              left: `${clampPct(t.pin.xPct)}%`,
              top: `${clampPct(t.pin.yPct)}%`,
              transform: `translate(-50%, -50%) scale(${counterScale})`,
              transition: 'transform 360ms var(--ease-ios)',
              opacity: mode === 'pick' ? 0.55 : 1,
            }
            const body = (
              <span
                className="buyer-pin-drop relative flex h-[30px] w-[30px] items-center justify-center rounded-full"
                style={{
                  background: colors.bg,
                  color: colors.fg,
                  border: '2.5px solid #FFFFFF',
                  boxShadow: '0 4px 10px rgba(15, 23, 42, 0.38), 0 1px 2px rgba(15, 23, 42, 0.25)',
                  animationDelay: `${Math.min(i, 8) * 70}ms`,
                }}
              >
                {halo && (
                  <span
                    aria-hidden
                    className="buyer-pin-halo absolute -inset-[2.5px] rounded-full"
                    style={{ background: colors.bg }}
                  />
                )}
                <span className="relative flex items-center justify-center">
                  <PinGlyph ticket={t} />
                </span>
              </span>
            )
            return interactivePins ? (
              <button
                key={t.id}
                type="button"
                aria-label={label}
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectTicket?.(t)
                }}
                className="absolute flex h-11 w-11 items-center justify-center rounded-full"
                style={common}
              >
                {body}
              </button>
            ) : (
              <span key={t.id} aria-hidden className="pointer-events-none absolute flex h-11 w-11 items-center justify-center" style={common}>
                {body}
              </span>
            )
          })}

          {mode === 'pick' && draftPin && (
            <span
              aria-hidden
              className="pointer-events-none absolute flex h-11 w-11 items-center justify-center"
              style={{
                left: `${clampPct(draftPin.xPct)}%`,
                top: `${clampPct(draftPin.yPct)}%`,
                transform: `translate(-50%, -50%) scale(${counterScale})`,
                transition: 'left 220ms var(--ease-ios), top 220ms var(--ease-ios), transform 360ms var(--ease-ios)',
              }}
            >
              <span
                key="draft-pin"
                className="buyer-pin-drop flex h-[30px] w-[30px] items-center justify-center rounded-full text-white"
                style={{
                  background: 'linear-gradient(135deg, #5856D6, #0D9488)',
                  border: '2.5px solid #FFFFFF',
                  boxShadow: '0 4px 10px rgba(15, 23, 42, 0.38)',
                }}
              >
                <MapPin size={16} aria-hidden />
              </span>
            </span>
          )}
        </div>
      </div>

      <div
        role="group"
        aria-label="Kontrol zoom denah"
        className="glass-ultra-thin absolute right-2 bottom-2 flex flex-col overflow-hidden rounded-full shadow-[0_6px_16px_-4px_rgba(15,23,42,0.25)]"
      >
        <button
          type="button"
          onClick={() => applyZoom(zoom + ZOOM_STEP)}
          disabled={zoom >= MAX_ZOOM}
          aria-label="Perbesar denah"
          className="pressable flex h-11 w-11 items-center justify-center text-ink-primary disabled:opacity-40"
        >
          <ZoomIn size={20} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => applyZoom(zoom - ZOOM_STEP)}
          disabled={zoom <= MIN_ZOOM}
          aria-label="Perkecil denah"
          className="pressable flex h-11 w-11 items-center justify-center border-t border-slate-900/10 text-ink-primary disabled:opacity-40"
        >
          <ZoomOut size={20} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1)
            setOffset({ x: 0, y: 0 })
          }}
          disabled={zoom === 1 && offset.x === 0 && offset.y === 0}
          aria-label="Setel ulang zoom denah"
          className="pressable flex h-11 w-11 items-center justify-center border-t border-slate-900/10 text-ink-primary disabled:opacity-40"
        >
          <Maximize2 size={18} aria-hidden />
        </button>
      </div>
      <div
        className="glass-ultra-thin pointer-events-none absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-[12px] font-semibold text-ink-primary tabular-nums"
        aria-live="polite"
      >
        {`Zoom ${Math.round(zoom * 100)}%`}
      </div>
    </div>
  )
}
