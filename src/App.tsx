import { useCallback, useEffect, useRef, useState } from 'react'
import { createInitialState } from './core/initial'
import { reduce } from './core/reducer'
import type { AppEvent, AppState, Role } from './core/types'
import { copyToClipboard } from './effects/clipboard'
import { useEffectiveClock } from './effects/clock'
import { loadAppState, loadOfflineQueue, saveAppState, saveOfflineQueue } from './effects/storage'
import { BtnWorkspace } from './ui/btn/BtnWorkspace'
import { BuyerWorkspace } from './ui/buyer/BuyerWorkspace'
import { DeveloperWorkspace } from './ui/developer/DeveloperWorkspace'
import { LandingPage } from './ui/landing/LandingPage'
import { AppShell } from './ui/shell/AppShell'
import { DynamicIslandToast } from './ui/shell/DynamicIslandToast'
import { describeTransition } from './ui/shell/notifications'
import { useToast } from './ui/shell/useToast'

type ViewMode = 'LANDING' | 'SIMULATION'

function App() {
  const now = useEffectiveClock(1000)
  const { toast, showToast, dismissToast } = useToast()

  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    typeof window !== 'undefined' && window.location.hash === '#simulasi' ? 'SIMULATION' : 'LANDING',
  )
  const [preferredDeveloperId, setPreferredDeveloperId] = useState<string | null>(null)

  const [state, setState] = useState<AppState>(() => loadAppState() ?? createInitialState(Date.now()))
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

  useEffect(() => {
    if (hydrationStarted.current) return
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

  const enterSimulation = useCallback(
    (role?: Role) => {
      if (role) dispatch({ type: 'SET_ACTIVE_ROLE', role })
      setViewMode('SIMULATION')
      window.scrollTo({ top: 0 })
    },
    [dispatch],
  )

  const backToLanding = useCallback(() => {
    setViewMode('LANDING')
    window.scrollTo({ top: 0 })
  }, [])

  const inspectDeveloperFromBtn = useCallback(
    (developerId: string) => {
      setPreferredDeveloperId(developerId)
      dispatch({ type: 'SET_ACTIVE_ROLE', role: 'DEVELOPER' })
      window.scrollTo({ top: 0 })
    },
    [dispatch],
  )

  const switchToBuyerUnit = useCallback(
    (sipetrukId: string) => {
      dispatch({ type: 'SELECT_UNIT_BY_SIPETRUK', sipetrukId })
      dispatch({ type: 'SET_ACTIVE_ROLE', role: 'BUYER' })
      window.scrollTo({ top: 0 })
    },
    [dispatch],
  )

  if (viewMode === 'LANDING') {
    return (
      <>
        <DynamicIslandToast toast={toast} onDismiss={dismissToast} />
        <LandingPage
          state={state}
          now={now}
          onEnterSimulation={enterSimulation}
          onCopySipetruk={copySipetruk}
        />
      </>
    )
  }

  return (
    <AppShell
      state={state}
      now={now}
      toast={toast}
      onDismissToast={dismissToast}
      onEvent={dispatch}
      onBackToLanding={backToLanding}
      buyerSelfMain={state.activeRole === 'BUYER'}
    >
      {state.activeRole === 'BUYER' && (
        <BuyerWorkspace
          state={state}
          now={now}
          onEvent={dispatch}
          onCopySipetruk={copySipetruk}
          onToast={showToast}
        />
      )}

      {state.activeRole === 'DEVELOPER' && (
        <DeveloperWorkspace
          state={state}
          now={now}
          preferredDeveloperId={preferredDeveloperId}
          onEvent={dispatch}
          onToast={showToast}
          onSwitchToBuyerUnit={switchToBuyerUnit}
        />
      )}

      {state.activeRole === 'BTN' && (
        <BtnWorkspace
          state={state}
          now={now}
          onInspectDeveloper={inspectDeveloperFromBtn}
          onInspectBuyerUnit={switchToBuyerUnit}
        />
      )}
    </AppShell>
  )
}

export default App
