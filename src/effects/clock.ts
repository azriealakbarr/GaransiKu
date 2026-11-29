import { useEffect, useState } from 'react'

/**
 * Returns the real `Date.now()` and re-renders on an interval.
 * The interval only triggers a re-render. Countdowns are always derived by
 * selectors from this timestamp plus `state.clockOffsetMs`, never counted down.
 */
export function useEffectiveClock(intervalMs = 1000): number {
  const [now, setNow] = useState<number>(() => Date.now())

  useEffect(() => {
    const safeInterval = Number.isFinite(intervalMs) && intervalMs >= 50 ? intervalMs : 1000
    const tick = () => setNow(Date.now())
    const id = setInterval(tick, safeInterval)
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs])

  return now
}
