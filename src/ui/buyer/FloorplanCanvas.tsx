import { useCallback, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { Check, Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import type { DefectTicket, FloorplanPin } from '../../core/types'
import { FLOORPLAN_ROOMS, clampPct, findRoomByLabel, roomCenter, roundPct } from './floorplan'
import { SEVERITY_LABEL, SEVERITY_SHORT, STATUS_LABEL } from './format'

interface Props {
  tickets: readonly DefectTicket[]
  /** `view` shows tappable masking-tape markers. `pick` lets the user stick a new masking-tape tag. */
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

const WALL = '#1C1917'

function PlanDrawing({ highlightRoom }: { highlightRoom: string | null | undefined }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className="absolute inset-0 h-full w-full"
      role="img"
      aria-label="Gambar Kerja Denah Rumah Subsidi Tipe 36/60: Kamar Depan, Ruang Utama, Kamar Belakang, Dapur/Belakang, dan Kamar Mandi"
    >
      <defs>
        <pattern id="plan-grid" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M5 0H0V5" fill="none" stroke="rgba(20, 40, 75, 0.10)" strokeWidth="0.18" />
        </pattern>
      </defs>
      <rect width="100" height="100" fill="#FBF9F3" />
      <rect width="100" height="100" fill="url(#plan-grid)" />

      {FLOORPLAN_ROOMS.map((r) => (
        <rect
          key={r.id}
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.h}
          fill={highlightRoom === r.label ? 'rgba(242, 223, 170, 0.52)' : '#FDFCF8'}
          style={{ transition: 'fill 200ms ease' }}
        />
      ))}

      {/* Architectural Fixtures */}
      <g fill="#FFFFFF" stroke="#78716C" strokeWidth="0.4">
        <rect x="8" y="26" width="16" height="20" rx="0.6" />
        <rect x="9.5" y="27.5" width="5.5" height="4" rx="0.5" />
        <rect x="17" y="27.5" width="5.5" height="4" rx="0.5" />
        <rect x="8" y="70" width="16" height="20" rx="0.6" />
        <rect x="9.5" y="71.5" width="5.5" height="4" rx="0.5" />
        <rect x="17" y="71.5" width="5.5" height="4" rx="0.5" />
        <rect x="60" y="38" width="30" height="8" rx="1" />
        <rect x="68" y="28" width="14" height="6" rx="0.6" />
        <rect x="40" y="85" width="30" height="7" rx="0.4" />
        <rect x="50" y="86.4" width="7" height="4.2" rx="0.4" />
        <circle cx="63" cy="88" r="1.5" />
        <circle cx="67" cy="88" r="1.5" />
        <rect x="87" y="54" width="6" height="3" rx="0.4" />
        <ellipse cx="90" cy="60" rx="2.6" ry="3.4" />
        <rect x="75" y="78" width="19" height="13" rx="0.4" strokeDasharray="1.2 0.8" />
        <circle cx="78.5" cy="66" r="1.8" />
      </g>

      {/* Window Technical Symbols */}
      <g stroke="#1D4ED8" strokeWidth="1.6" strokeLinecap="butt">
        <path d="M14 6H28M42 6H52M4 62V80M14 94H28M46 94H62M96 18V36M96 66V72" />
      </g>

      {/* Structural Walls */}
      <g fill="none" stroke={WALL} strokeLinecap="square" strokeLinejoin="miter">
        <path d="M4 6H58M70 6H96V94H4V6" strokeWidth="1.5" />
        <path d="M38 6V36M38 46V62M38 72V94M4 50H46M64 50H96M72 50V62M72 72V94" strokeWidth="0.95" />
      </g>

      {/* Door Swing Arcs */}
      <g fill="none" stroke="#57534E" strokeWidth="0.38" strokeDasharray="1 0.6">
        <path d="M70 6V18M58 6A12 12 0 0 0 70 18" />
        <path d="M38 46H28M38 36A10 10 0 0 0 28 46" />
        <path d="M38 72H28M38 62A10 10 0 0 0 28 72" />
        <path d="M72 72H62M72 62A10 10 0 0 0 62 72" />
      </g>

      {/* Architectural Room Stamps */}
      <g fontFamily="'JetBrains Mono', 'Consolas', monospace" fontWeight="700" fill="#1C1917" textAnchor="middle">
        <text x="21" y="14" fontSize="2.8">R. TIDUR 1</text>
        <text x="80" y="16" fontSize="2.8">R. UTAMA</text>
        <text x="21" y="58" fontSize="2.8">R. TIDUR 2</text>
        <text x="53" y="61" fontSize="2.7">DAPUR</text>
        <text x="84" y="57" fontSize="2.5">KM/WC</text>
        <text x="50" y="3.5" fontSize="2.1" fill="#44403C" letterSpacing="0.3">TAMPAK DEPAN • SKALA TIPE 36/60</text>
      </g>
    </svg>
  )
}

/** Marker ink color written onto the masking-tape strip. */
function tapeStyleFor(ticket: DefectTicket, index: number): {
  ink: string
  border: string
  tiltDeg: number
} {
  const tilts = [-3.5, 2.5, -2, 3, -1.5]
  const tiltDeg = tilts[index % tilts.length]
  if (ticket.status === 'RESOLVED') {
    return { ink: '#166534', border: '#15803D', tiltDeg }
  }
  if (ticket.severity === 'CRITICAL') {
    return { ink: '#991B1B', border: '#B91C1C', tiltDeg }
  }
  if (ticket.severity === 'MAJOR') {
    return { ink: '#9A3412', border: '#C2410C', tiltDeg }
  }
  return { ink: '#1E40AF', border: '#1D4ED8', tiltDeg }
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
            ? 'Denah cek fisik untuk menempel lakban lokasi cacat. Ketuk denah, atau gunakan tombol panah.'
            : undefined
        }
        tabIndex={mode === 'pick' ? 0 : undefined}
        onKeyDown={onKeyDown}
        onClick={onViewportClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={`relative aspect-square w-full overflow-hidden rounded-[3px] border-[1.5px] border-[#1C1917] bg-[#FBF9F3] select-none ${
          mode === 'pick' ? 'cursor-crosshair' : zoom > 1 ? (panning ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
      >
        <div
          ref={planRef}
          className="absolute inset-0"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: panning ? 'none' : 'transform 300ms var(--ease-ios)',
          }}
        >
          <PlanDrawing highlightRoom={highlightRoom} />

          {/* Paper Masking-Tape Defect Markers */}
          {tickets.map((t, i) => {
            const tape = tapeStyleFor(t, i)
            const halo = t.severity === 'CRITICAL' && t.status !== 'RESOLVED'
            const label = `Lakban ${t.id}, ${t.title}, ${SEVERITY_LABEL[t.severity]}, ${STATUS_LABEL[t.status]}`
            const common = {
              left: `${clampPct(t.pin.xPct)}%`,
              top: `${clampPct(t.pin.yPct)}%`,
              transform: `translate(-50%, -50%) scale(${counterScale})`,
              transition: 'transform 300ms var(--ease-ios)',
              opacity: mode === 'pick' ? 0.55 : 1,
            }
            const body = (
              <span
                className="buyer-pin-drop relative inline-flex items-center justify-center"
                style={{
                  transform: `rotate(${tape.tiltDeg}deg)`,
                  animationDelay: `${Math.min(i, 8) * 55}ms`,
                }}
              >
                {halo && (
                  <span
                    aria-hidden
                    className="buyer-pin-halo absolute -inset-1.5 rounded-[2px] border-2 border-[#B91C1C]"
                  />
                )}
                <span
                  className="masking-tape relative flex min-h-[26px] min-w-[38px] items-center justify-center gap-0.5 px-1.5 py-0.5 font-mono text-[11px] leading-none font-extrabold"
                  style={{
                    color: tape.ink,
                    boxShadow: `inset 0 0 0 1.5px ${tape.border}, 1px 2px 4px rgba(28,25,23,0.32)`,
                  }}
                >
                  {t.status === 'RESOLVED' ? (
                    <>
                      <Check size={12} strokeWidth={3.2} aria-hidden />
                      <span>OK</span>
                    </>
                  ) : (
                    <span>{SEVERITY_SHORT[t.severity]}</span>
                  )}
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
                className="absolute flex h-11 w-11 items-center justify-center"
                style={common}
              >
                {body}
              </button>
            ) : (
              <span
                key={t.id}
                aria-hidden
                className="pointer-events-none absolute flex h-11 w-11 items-center justify-center"
                style={common}
              >
                {body}
              </span>
            )
          })}

          {/* New Masking Tape Strip Being Placed */}
          {mode === 'pick' && draftPin && (
            <span
              aria-hidden
              className="pointer-events-none absolute flex h-11 w-12 items-center justify-center"
              style={{
                left: `${clampPct(draftPin.xPct)}%`,
                top: `${clampPct(draftPin.yPct)}%`,
                transform: `translate(-50%, -50%) scale(${counterScale})`,
                transition: 'left 180ms var(--ease-ios), top 180ms var(--ease-ios)',
              }}
            >
              <span
                key="draft-pin"
                className="buyer-pin-drop masking-tape flex min-h-[26px] items-center justify-center px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#991B1B]"
                style={{
                  transform: 'rotate(-3deg)',
                  boxShadow: 'inset 0 0 0 1.5px #B91C1C, 1px 3px 6px rgba(28,25,23,0.35)',
                }}
              >
                TITIK X
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Drafting Scale Zoom Controls */}
      <div
        role="group"
        aria-label="Kontrol skala gambar denah"
        className="absolute right-2 bottom-2 flex flex-col overflow-hidden rounded-[3px] border-[1.5px] border-[#1C1917] bg-[#FCFBF8] shadow-[2px_2px_0_rgba(28,25,23,0.25)]"
      >
        <button
          type="button"
          onClick={() => applyZoom(zoom + ZOOM_STEP)}
          disabled={zoom >= MAX_ZOOM}
          aria-label="Perbesar denah"
          className="pressable flex h-11 w-11 items-center justify-center text-ink-primary disabled:opacity-40"
        >
          <ZoomIn size={19} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => applyZoom(zoom - ZOOM_STEP)}
          disabled={zoom <= MIN_ZOOM}
          aria-label="Perkecil denah"
          className="pressable flex h-11 w-11 items-center justify-center border-t border-[#1C1917]/25 text-ink-primary disabled:opacity-40"
        >
          <ZoomOut size={19} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1)
            setOffset({ x: 0, y: 0 })
          }}
          disabled={zoom === 1 && offset.x === 0 && offset.y === 0}
          aria-label="Setel ulang skala denah"
          className="pressable flex h-11 w-11 items-center justify-center border-t border-[#1C1917]/25 text-ink-primary disabled:opacity-40"
        >
          <Maximize2 size={17} aria-hidden />
        </button>
      </div>

      <div
        className="pointer-events-none absolute bottom-2 left-2 rounded-[2px] border border-[#1C1917] bg-[#FCFBF8] px-2 py-0.5 font-mono text-[11px] font-bold text-ink-primary tabular-nums"
        aria-live="polite"
      >
        {`SKALA ${Math.round(zoom * 100)}%`}
      </div>
    </div>
  )
}
