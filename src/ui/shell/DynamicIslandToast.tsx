import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Copy, Info, WifiOff } from 'lucide-react'
import type { ToastMessage, ToastTone } from './notifications'

interface Props {
  toast: ToastMessage | null
  onDismiss: () => void
}

const TONE_STYLE: Record<ToastTone, { bg: string; border: string; ink: string }> = {
  info: { bg: '#FEF3C7', border: '#1C1917', ink: '#1C1917' },
  success: { bg: '#E6F4F1', border: '#0F5D4E', ink: '#0F5D4E' },
  warning: { bg: '#FFEDD5', border: '#9A3412', ink: '#9A3412' },
  alert: { bg: '#FEE2E2', border: '#991B1B', ink: '#991B1B' },
}

function ToneIcon({ tone, text, color }: { tone: ToastTone; text: string; color: string }) {
  const style = { color }
  if (text.startsWith('Offline')) return <WifiOff size={17} style={style} aria-hidden />
  if (text.startsWith('Tersalin')) return <Copy size={17} style={style} aria-hidden />
  if (tone === 'success') return <CheckCircle2 size={17} style={style} aria-hidden />
  if (tone === 'info') return <Info size={17} style={style} aria-hidden />
  return <AlertTriangle size={17} style={style} aria-hidden />
}

/** Stamped paper notice slip that drops from the top binder clip. */
export function DynamicIslandToast({ toast, onDismiss }: Props) {
  const [shown, setShown] = useState<ToastMessage | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (toast) {
      setShown(toast)
      const frame = requestAnimationFrame(() => setOpen(true))
      return () => cancelAnimationFrame(frame)
    }
    setOpen(false)
    const t = setTimeout(() => setShown(null), 350)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    if (!toast) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toast, onDismiss])

  const palette = shown ? TONE_STYLE[shown.tone] : TONE_STYLE.info

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-14 z-[100] flex justify-center px-4"
      style={{ paddingTop: 'max(8px, env(safe-area-inset-top))' }}
    >
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="motion-reduce:transition-none"
        style={{
          transform: open ? 'translateY(0) rotate(-0.5deg)' : 'translateY(-150%)',
          opacity: open ? 1 : 0,
          transition: 'transform 320ms var(--ease-spring), opacity 180ms ease',
        }}
      >
        {shown && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={`${shown.text}. Ketuk untuk menutup`}
            className="pointer-events-auto flex min-h-11 max-w-[min(92vw,480px)] items-center gap-2.5 rounded-[3px] border-2 px-4 py-2 text-left font-mono text-[12px] font-extrabold tracking-tight"
            style={{
              background: palette.bg,
              borderColor: palette.border,
              color: palette.ink,
              boxShadow: '3px 3px 0 rgba(28, 25, 23, 0.35)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <ToneIcon tone={shown.tone} text={shown.text} color={palette.ink} />
            <span className="leading-snug">{shown.text}</span>
          </button>
        )}
      </div>
    </div>
  )
}
