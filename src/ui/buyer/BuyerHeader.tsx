import { useEffect, useRef } from 'react'
import { QrCode, WifiOff } from 'lucide-react'
import { useReducedMotion } from './badges'

interface Props {
  title: string
  subtitle: string
  offlineQueueCount: number
  isOffline: boolean
  onOpenScan: () => void
}

/** Scroll distance (px) over which the large title collapses into the bar. */
const COLLAPSE_PX = 56

/**
 * SwiftUI-style navigation header. The 32px large title scrolls with the page and shrinks
 * while a sticky `.glass-ultra-thin` bar fades in with the 17px inline title.
 * Scroll progress is written to CSS variables so scrolling never re-renders React.
 */
export function BuyerHeader({ title, subtitle, offlineQueueCount, isOffline, onOpenScan }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const p = Math.min(1, Math.max(0, window.scrollY / COLLAPSE_PX))
      rootRef.current?.style.setProperty('--collapse', p.toFixed(3))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  const showStatus = isOffline || offlineQueueCount > 0

  return (
    <div ref={rootRef} className="contents">
      <div className="sticky top-0 z-30">
        <div
          aria-hidden
          className="glass-ultra-thin absolute inset-0 border-x-0 border-t-0"
          style={{ opacity: 'var(--collapse, 0)', borderBottom: '1px solid rgba(15, 23, 42, 0.08)' }}
        />
        <div className="relative flex h-[52px] items-center justify-between px-4" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <span aria-hidden className="w-11" />
          <p
            aria-hidden
            className="absolute inset-x-16 text-center text-[17px] font-semibold tracking-[-0.01em] text-ink-primary"
            style={{ opacity: 'var(--collapse, 0)' }}
          >
            {title}
          </p>
          <button
            type="button"
            onClick={onOpenScan}
            aria-label="Buka Scan QR atau Input ID Konstruksi SiPetruk"
            className="glass-ultra-thin pressable relative flex h-11 w-11 items-center justify-center rounded-full text-ink-primary shadow-[0_4px_12px_-2px_rgba(15,23,42,0.18)]"
          >
            <QrCode size={22} aria-hidden />
          </button>
        </div>
        {showStatus && (
          <div className="relative flex justify-center pb-2">
            <span
              role="status"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold tabular-nums"
              style={{ background: 'rgba(15, 23, 42, 0.92)', color: '#FDE68A' }}
            >
              <WifiOff size={14} aria-hidden />
              {isOffline
                ? `Offline \u2022 ${offlineQueueCount} laporan antre di perangkat`
                : `${offlineQueueCount} laporan antre menunggu sinkron`}
            </span>
          </div>
        )}
      </div>

      <div className="px-4 pt-1 pb-3">
        <h1
          className="origin-left text-[32px] leading-[1.1] font-bold tracking-[-0.025em] text-ink-primary"
          style={{
            opacity: 'calc(1 - var(--collapse, 0) * 1.1)',
            transform: reducedMotion ? 'none' : 'scale(calc(1 - var(--collapse, 0) * 0.47))',
          }}
        >
          {title}
        </h1>
        <p className="mt-1 text-[14px] text-ink-secondary" style={{ opacity: 'calc(1 - var(--collapse, 0) * 1.6)' }}>
          {subtitle}
        </p>
      </div>
    </div>
  )
}
