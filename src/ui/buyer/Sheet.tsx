import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  /** `sheet` slides up from the bottom with a drag handle. `modal` is a centered dialog. */
  variant?: 'sheet' | 'modal'
  children: ReactNode
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

const EXIT_MS = 280
const DISMISS_DISTANCE = 110

/**
 * Accessible dialog primitive: Escape closes, focus is trapped and restored,
 * background scroll is locked, and the sheet can be dragged down by its handle.
 */
export function Sheet({ open, onClose, title, variant = 'sheet', children }: Props) {
  const [mounted, setMounted] = useState(open)
  const [visible, setVisible] = useState(false)
  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const dragStartRef = useRef<{ y: number; id: number } | null>(null)
  const titleId = useId()

  useEffect(() => {
    if (open) {
      returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      setMounted(true)
      setDragY(0)
      const frame = requestAnimationFrame(() => setVisible(true))
      return () => cancelAnimationFrame(frame)
    }
    setVisible(false)
    const timer = setTimeout(() => setMounted(false), EXIT_MS)
    return () => clearTimeout(timer)
  }, [open])

  // Move focus into the dialog on open, and back to the trigger on close.
  useEffect(() => {
    if (!mounted || !open) return
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current
      if (!panel) return
      const first = panel.querySelector<HTMLElement>('[data-autofocus]') ?? panel
      first.focus({ preventScroll: true })
    })
    const returnTo = returnFocusRef.current
    return () => {
      cancelAnimationFrame(frame)
      if (returnTo && document.contains(returnTo)) returnTo.focus({ preventScroll: true })
    }
  }, [mounted, open])

  useEffect(() => {
    if (!mounted) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [mounted])

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== 'Tab') return
      const panel = panelRef.current
      if (!panel) return
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null)
      if (items.length === 0) {
        e.preventDefault()
        panel.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    },
    [],
  )

  // Escape closes from anywhere, including when focus is on the backdrop.
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!mounted) return null

  const isSheet = variant === 'sheet'

  const onHandleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartRef.current = { y: e.clientY, id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
  }
  const onHandleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current
    if (!start || start.id !== e.pointerId) return
    setDragY(Math.max(0, e.clientY - start.y))
  }
  const onHandleUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current
    if (!start || start.id !== e.pointerId) return
    dragStartRef.current = null
    setDragging(false)
    if (dragY > DISMISS_DISTANCE) onClose()
    else setDragY(0)
  }

  const panelTransform = isSheet
    ? `translateY(${visible ? dragY : 100}${visible ? 'px' : '%'})`
    : `scale(${visible ? 1 : 0.94})`

  return (
    <div className="buyer-root fixed inset-0 z-[60] flex justify-center" onKeyDown={onKeyDown}>
      <div
        aria-hidden
        onClick={onClose}
        className="absolute inset-0"
        style={{
          background: 'rgba(15, 23, 42, 0.42)',
          opacity: visible ? Math.max(0.2, 1 - dragY / 400) : 0,
          transition: dragging ? 'none' : 'opacity 280ms ease',
        }}
      />
      <div
        className={`relative flex w-full max-w-[430px] ${isSheet ? 'items-end' : 'items-center px-4'}`}
        style={{ pointerEvents: 'none' }}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={`glass-regular pointer-events-auto flex w-full flex-col outline-none ${
            isSheet ? 'max-h-[88dvh] rounded-t-[28px]' : 'max-h-[86dvh] rounded-[24px]'
          }`}
          style={{
            pointerEvents: 'auto',
            transform: panelTransform,
            opacity: isSheet ? 1 : visible ? 1 : 0,
            transition: dragging ? 'none' : 'transform 440ms var(--ease-spring), opacity 220ms ease',
            background: 'rgba(255, 255, 255, 0.94)',
          }}
        >
          {isSheet && (
            <div
              className="flex h-7 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
              onPointerDown={onHandleDown}
              onPointerMove={onHandleMove}
              onPointerUp={onHandleUp}
              onPointerCancel={onHandleUp}
              aria-hidden
            >
              <span className="h-[5px] w-10 rounded-full bg-slate-400/70" />
            </div>
          )}
          <div className={`flex items-center justify-between gap-3 px-5 ${isSheet ? 'pb-2' : 'pt-4 pb-2'}`}>
            <h2 id={titleId} className="text-[19px] leading-tight font-bold tracking-[-0.02em] text-ink-primary">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-900/[0.07] text-ink-primary"
            >
              <X size={20} aria-hidden />
            </button>
          </div>
          <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1"
            style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
