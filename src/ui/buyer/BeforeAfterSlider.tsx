import { useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { ChevronsLeftRight } from 'lucide-react'

interface Props {
  leftSrc: string
  rightSrc: string
  leftLabel: string
  rightLabel: string
  leftTime: string
  rightTime: string
  ariaLabel: string
  leftAlt: string
  rightAlt: string
}

const KEY_STEP = 5

/**
 * Taped site-inspection photo comparison: printed frame with masking-tape corner labels
 * and a mechanical ruler handle. Works with mouse, touch, pen, and keyboard arrows.
 */
export function BeforeAfterSlider({
  leftSrc,
  rightSrc,
  leftLabel,
  rightLabel,
  leftTime,
  rightTime,
  ariaLabel,
  leftAlt,
  rightAlt,
}: Props) {
  const [pos, setPos] = useState(50)
  const [dragging, setDragging] = useState(false)
  const frameRef = useRef<HTMLDivElement>(null)
  const pointerIdRef = useRef<number | null>(null)

  const setFromClientX = (clientX: number) => {
    const rect = frameRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return
    setPos(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)))
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    pointerIdRef.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
    setFromClientX(e.clientX)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return
    setFromClientX(e.clientX)
  }
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return
    pointerIdRef.current = null
    setDragging(false)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? KEY_STEP * 2 : KEY_STEP
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setPos((p) => Math.max(0, p - step))
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setPos((p) => Math.min(100, p + step))
    else if (e.key === 'Home') setPos(0)
    else if (e.key === 'End') setPos(100)
    else return
    e.preventDefault()
  }

  const rounded = Math.round(pos)

  return (
    <div
      ref={frameRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      className="relative aspect-[4/3] w-full cursor-ew-resize overflow-hidden rounded-[3px] border-2 border-[#1C1917] bg-[#E7E5E4] select-none"
      style={{ touchAction: 'pan-y', boxShadow: '3px 3px 0 rgba(28, 25, 23, 0.2)' }}
    >
      <img
        src={rightSrc}
        alt={rightAlt}
        width={640}
        height={480}
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <img
        src={leftSrc}
        alt={leftAlt}
        width={640}
        height={480}
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      />

      {/* Ruled Divider Line */}
      <div
        className="pointer-events-none absolute inset-y-0 w-[2.5px] bg-[#1C1917]"
        style={{ left: `${pos}%`, transform: 'translateX(-50%)', boxShadow: '0 0 0 1px #FFFFFF' }}
      />
      <div
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={rounded}
        aria-valuetext={`${rounded}% menampilkan ${leftLabel}, ${100 - rounded}% menampilkan ${rightLabel}`}
        onKeyDown={onKeyDown}
        className="absolute top-1/2 flex h-11 w-11 items-center justify-center rounded-[3px] border-2 border-[#1C1917] bg-[#F2DFAA] text-[#1C1917]"
        style={{
          left: `${pos}%`,
          transform: `translate(-50%, -50%) scale(${dragging ? 1.08 : 1})`,
          transition: 'transform 160ms ease',
          boxShadow: '2px 2px 0 #1C1917',
        }}
      >
        <ChevronsLeftRight size={20} strokeWidth={2.4} aria-hidden />
      </div>

      {/* Masking-Tape Corner Photo Labels */}
      <span
        className="masking-tape pointer-events-none absolute top-2 left-2 flex max-w-[46%] flex-col px-2.5 py-1 text-[#1C1917]"
        style={{ transform: 'rotate(-1.2deg)' }}
      >
        <span className="font-mono text-[11px] leading-tight font-extrabold uppercase">{leftLabel}</span>
        <span className="font-mono text-[10px] leading-tight font-bold tabular-nums">{leftTime}</span>
      </span>

      <span
        className="masking-tape pointer-events-none absolute top-2 right-2 flex max-w-[46%] flex-col items-end px-2.5 py-1 text-[#1C1917]"
        style={{ transform: 'rotate(1.2deg)' }}
      >
        <span className="font-mono text-[11px] leading-tight font-extrabold uppercase">{rightLabel}</span>
        <span className="font-mono text-[10px] leading-tight font-bold tabular-nums">{rightTime}</span>
      </span>
    </div>
  )
}
