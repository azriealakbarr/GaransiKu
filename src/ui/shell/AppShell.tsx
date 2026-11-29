import type { ReactNode } from 'react'
import type { AppEvent, AppState } from '../../core/types'
import { DemoControlBar } from './DemoControlBar'
import { DynamicIslandToast } from './DynamicIslandToast'
import type { ToastMessage } from './notifications'

interface Props {
  state: AppState
  toast: ToastMessage | null
  onDismissToast: () => void
  onEvent: (event: AppEvent) => void
  children: ReactNode
}

export function AppShell({ state, toast, onDismissToast, onEvent, children }: Props) {
  return (
    <div className="min-h-dvh bg-canvas font-sans text-ink-primary">
      <DynamicIslandToast toast={toast} onDismiss={onDismissToast} />
      <main className="mx-auto w-full max-w-5xl px-4 pt-16 pb-48 md:pb-28">{children}</main>
      <DemoControlBar state={state} onEvent={onEvent} />
    </div>
  )
}
