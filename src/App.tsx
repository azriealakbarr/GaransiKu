import { useCallback, useEffect, useRef, useState } from 'react'
import { createInitialState } from './core/initial'
import { reduce } from './core/reducer'
import type { AppEvent, AppState } from './core/types'
import { useEffectiveClock } from './effects/clock'
import { copyToClipboard } from './effects/clipboard'
import { loadAppState, loadOfflineQueue, saveAppState, saveOfflineQueue } from './effects/storage'
import { BuyerWorkspace } from './ui/buyer/BuyerWorkspace'
import { AppShell } from './ui/shell/AppShell'
import { RoleWorkspacePlaceholder } from './ui/shell/RoleWorkspacePlaceholder'
import { describeTransition } from './ui/shell/notifications'
import { useToast } from './ui/shell/useToast'

function App() {
  const now = useEffectiveClock(1000)
  const { toast, showToast, dismissToast } = useToast()

  const [state, setState] = useState<AppState>(() => loadAppState() ?? createInitialState(Date.now()))
  // Latest state, so events dispatched in the same tick are applied in order.
  const stateRef = useRef(state)
  const queueHydrated = useRef(false)
  const hydrationStarted = useRef(false)

  const dispatch = useCallback(
    (event: AppEvent): AppState => {
      const prev = stateRef.current
      const next = reduce(prev, event, Date.now())
      stateRef.current = next
      setState(next)
      const message = describeTransition(event, prev, next)
      if (message) showToast(message)
      return next
    },
    [showToast],
  )

  // IndexedDB holds the authoritative queue. Merge it in once, unless the user already queued something.
  useEffect(() => {
    if (hydrationStarted.current) return // StrictMode runs effects twice in dev
    hydrationStarted.current = true
    loadOfflineQueue()
      .then((queue) => {
        if (queue.length === 0 || stateRef.current.offlineQueue.length > 0) return
        const next = { ...stateRef.current, offlineQueue: queue }
        stateRef.current = next
        setState(next)
      })
      .catch(() => undefined)
      .finally(() => {
        queueHydrated.current = true
        // Persist whatever the queue looks like now (covers items queued before hydration finished).
        void saveOfflineQueue(stateRef.current.offlineQueue)
      })
  }, [])

  useEffect(() => {
    saveAppState(state)
  }, [state])

  useEffect(() => {
    if (queueHydrated.current) void saveOfflineQueue(state.offlineQueue)
  }, [state.offlineQueue])

  const copySipetruk = useCallback(
    async (id: string) => {
      const ok = await copyToClipboard(id)
      showToast(
        ok
          ? { text: `Tersalin \u2022 ID Konstruksi SiPetruk ${id}`, tone: 'success' }
          : { text: 'Gagal menyalin. Salin ID secara manual.', tone: 'alert' },
      )
    },
    [showToast],
  )

  return (
    <AppShell
      state={state}
      toast={toast}
      onDismissToast={dismissToast}
      onEvent={dispatch}
      fullBleed={state.activeRole === 'BUYER'}
    >
      {state.activeRole === 'BUYER' ? (
        <BuyerWorkspace state={state} now={now} onEvent={dispatch} onCopySipetruk={copySipetruk} onToast={showToast} />
      ) : (
        <RoleWorkspacePlaceholder state={state} now={now} onCopySipetruk={copySipetruk} />
      )}
    </AppShell>
  )
}

export default App
