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
  /** Drops the page padding and width cap so a role workspace can frame itself (Buyer phone viewport). */
  fullBleed?: boolean
}

export function AppShell({ state, toast, onDismissToast, onEvent, children, fullBleed = false }: Props) {
  return (
    <div className={`min-h-dvh font-sans text-ink-primary ${fullBleed ? 'bg-canvas md:bg-[#DCDDE4]' : 'bg-canvas'}`}>
      <DynamicIslandToast toast={toast} onDismiss={onDismissToast} />
      {fullBleed ? (
        <div className="w-full">{children}</div>
      ) : (
        <main className="mx-auto w-full max-w-5xl px-4 pt-16 pb-48 md:pb-28">{children}</main>
      )}
      <DemoControlBar state={state} onEvent={onEvent} />
    </div>
  )
}
