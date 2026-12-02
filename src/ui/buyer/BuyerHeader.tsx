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
          className="absolute inset-0 bg-white"
          style={{ opacity: 'var(--collapse, 0)', borderBottom: '1.5px solid #0A1E52' }}
        />
        <div className="relative flex h-[52px] items-center justify-between px-4" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <span aria-hidden className="w-11" />
          <p
            aria-hidden
            className="font-display absolute inset-x-16 text-center text-[19px] font-bold tracking-[0.03em] text-ink-primary uppercase"
            style={{ opacity: 'var(--collapse, 0)' }}
          >
            {title}
          </p>
          <button
            type="button"
            onClick={onOpenScan}
            aria-label="Buka Scan QR atau Input ID Konstruksi SiPetruk"
            className="pressable relative flex h-11 w-11 items-center justify-center rounded-[2px] border-[1.5px] border-[#0A1E52] bg-white text-ink-primary"
          >
            <QrCode size={22} aria-hidden />
          </button>
        </div>
        {showStatus && (
          <div className="relative flex justify-center pb-2">
            <span
              role="status"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-[2px] px-3 text-[13px] font-bold tabular-nums"
              style={{ background: '#E30613', color: '#FFFFFF' }}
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
          className="origin-left text-[36px] leading-[1] font-bold text-ink-primary"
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
