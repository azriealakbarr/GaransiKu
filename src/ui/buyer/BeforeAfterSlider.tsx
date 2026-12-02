import { useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { ChevronsLeftRight } from 'lucide-react'

interface Props {
  /** Image shown on the left of the divider. */
  leftSrc: string
  /** Image shown on the right of the divider. */
  rightSrc: string
  leftLabel: string
  rightLabel: string
  leftTime: string
  rightTime: string
  /** Accessible name for the slider handle. */
  ariaLabel: string
  leftAlt: string
  rightAlt: string
}

const KEY_STEP = 5

/** Draggable split comparison. Works with mouse, touch, pen, and keyboard arrows. */
export function BeforeAfterSlider({ leftSrc, rightSrc, leftLabel, rightLabel, leftTime, rightTime, ariaLabel, leftAlt, rightAlt }: Props) {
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
      className="relative aspect-[4/3] w-full cursor-ew-resize overflow-hidden rounded-[2px] border-[1.5px] border-[#0A1E52] bg-slate-200 select-none"
      style={{ touchAction: 'pan-y' }}
    >
      <img src={rightSrc} alt={rightAlt} width={640} height={480} draggable={false} className="absolute inset-0 h-full w-full object-cover" />
      <img
        src={leftSrc}
        alt={leftAlt}
        width={640}
        height={480}
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      />

      <div
        className="pointer-events-none absolute inset-y-0 w-[3px] bg-white"
        style={{ left: `${pos}%`, transform: 'translateX(-50%)', boxShadow: '0 0 0 1px #0A1E52' }}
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
        className="absolute top-1/2 flex h-11 w-11 items-center justify-center rounded-[2px] border-[1.5px] border-[#0A1E52] bg-white text-ink-primary"
        style={{
          left: `${pos}%`,
          transform: 'translate(-50%, -50%)',
          background: dragging ? '#0057FF' : '#FFFFFF',
          color: dragging ? '#FFFFFF' : '#0A1E52',
          transition: 'background-color 140ms ease',
        }}
      >
        <ChevronsLeftRight size={22} aria-hidden />
      </div>

      <span className="pointer-events-none absolute top-2 left-2 flex max-w-[46%] flex-col rounded-[2px] bg-[#0A1E52] px-2 py-1 text-white">
        <span className="text-[12px] leading-tight font-bold">{leftLabel}</span>
        <span className="font-mono text-[11px] leading-tight font-semibold tabular-nums">{leftTime}</span>
      </span>
      <span className="pointer-events-none absolute top-2 right-2 flex max-w-[46%] flex-col items-end rounded-[2px] bg-[#0057FF] px-2 py-1 text-white">
        <span className="text-[12px] leading-tight font-bold">{rightLabel}</span>
        <span className="font-mono text-[11px] leading-tight font-semibold tabular-nums">{rightTime}</span>
      </span>
    </div>
  )
}
