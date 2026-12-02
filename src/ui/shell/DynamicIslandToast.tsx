import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Copy, Info, WifiOff } from 'lucide-react'
import type { ToastMessage, ToastTone } from './notifications'

interface Props {
  toast: ToastMessage | null
  onDismiss: () => void
}

const TONE_COLOR: Record<ToastTone, string> = {
  info: '#B9CDFF',
  success: '#B9CDFF',
  warning: '#FDBFC2',
  alert: '#F98F94',
}

function ToneIcon({ tone, text }: { tone: ToastTone; text: string }) {
  const style = { color: TONE_COLOR[tone] }
  if (text.startsWith('Offline')) return <WifiOff size={18} style={style} aria-hidden />
  if (text.startsWith('Tersalin')) return <Copy size={18} style={style} aria-hidden />
  if (tone === 'success') return <CheckCircle2 size={18} style={style} aria-hidden />
  if (tone === 'info') return <Info size={18} style={style} aria-hidden />
  return <AlertTriangle size={18} style={style} aria-hidden />
}

/** Dark capsule that springs down from the top center, like the iOS Dynamic Island. */
export function DynamicIslandToast({ toast, onDismiss }: Props) {
  // Keep the last toast mounted while it animates out.
  const [shown, setShown] = useState<ToastMessage | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (toast) {
      setShown(toast)
      const frame = requestAnimationFrame(() => setOpen(true))
      return () => cancelAnimationFrame(frame)
    }
    setOpen(false)
    const t = setTimeout(() => setShown(null), 450)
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
          transform: open ? 'translateY(0)' : 'translateY(-160%)',
          opacity: open ? 1 : 0,
          transition: 'transform 320ms var(--ease-spring), opacity 220ms ease',
        }}
      >
        {shown && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={`${shown.text}. Ketuk untuk menutup`}
            className="pointer-events-auto flex min-h-11 max-w-[min(92vw,460px)] items-center gap-2.5 rounded-[4px] px-4 py-2.5 text-left text-[14px] font-semibold text-white"
            style={{
              background: '#0A1E52',
              boxShadow: '0 8px 20px -8px rgba(10,30,82,0.45)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <ToneIcon tone={shown.tone} text={shown.text} />
            <span className="leading-snug">{shown.text}</span>
          </button>
        )}
      </div>
    </div>
  )
}
