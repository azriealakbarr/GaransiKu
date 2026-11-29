import { useCallback, useEffect, useRef, useState } from 'react'
import type { ToastDraft, ToastMessage } from './notifications'

export function useToast(durationMs = 3200): {
  toast: ToastMessage | null
  showToast: (draft: ToastDraft) => void
  dismissToast: () => void
} {
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const seq = useRef(0)

  const dismissToast = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setToast(null)
  }, [])

  const showToast = useCallback(
    (draft: ToastDraft) => {
      if (timer.current) clearTimeout(timer.current)
      seq.current += 1
      setToast({ id: seq.current, ...draft })
      timer.current = setTimeout(() => {
        timer.current = null
        setToast(null)
      }, durationMs)
    },
    [durationMs],
  )

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  return { toast, showToast, dismissToast }
}
