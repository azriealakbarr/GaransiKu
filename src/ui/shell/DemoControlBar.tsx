import { useState } from 'react'
import { ChevronDown, ChevronUp, CopyCheck, FastForward, RotateCcw, WifiOff } from 'lucide-react'
import { DAY_MS } from '../../core/types'
import type { AppEvent, AppState, Role } from '../../core/types'

interface Props {
  state: AppState
  onEvent: (event: AppEvent) => void
}

const ROLE_PILLS: ReadonlyArray<{ role: Role; label: string }> = [
  { role: 'BUYER', label: '1. Pembeli (PWA)' },
  { role: 'DEVELOPER', label: '2. Developer Mitra' },
  { role: 'BTN', label: '3. Eksekutif BTN' },
]

const BTN_BASE = 'pressable inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy'

/** Floating, collapsible toolbar for judges. All actions go through `onEvent`. */
export function DemoControlBar({ state, onEvent }: Props) {
  const [open, setOpen] = useState(true)

  const toggleOffline = () => {
    if (!state.isOffline) {
      onEvent({ type: 'SET_OFFLINE_MODE', isOffline: true })
      return
    }
    onEvent({ type: 'SET_OFFLINE_MODE', isOffline: false })
    onEvent({ type: 'SYNC_OFFLINE_QUEUE' })
  }

  return (
    <section
      aria-label="Simulasi Juri"
      className="glass-regular fixed right-3 bottom-24 z-50 w-[min(calc(100vw-24px),392px)] rounded-[22px] p-2 md:bottom-4"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="demo-control-panel"
        className="pressable flex min-h-11 w-full items-center justify-between gap-2 rounded-full px-3 text-[12px] font-bold tracking-[0.08em] text-ink-primary"
      >
        <span className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-brand-teal" aria-hidden />
          SIMULASI JURI
        </span>
        {open ? <ChevronDown size={18} aria-hidden /> : <ChevronUp size={18} aria-hidden />}
      </button>

      {open && (
        <div id="demo-control-panel" className="mt-1 flex flex-col gap-2 px-1 pb-1">
          <div role="group" aria-label="Pilih peran" className="flex flex-wrap gap-1.5">
            {ROLE_PILLS.map(({ role, label }) => {
              const active = state.activeRole === role
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onEvent({ type: 'SET_ACTIVE_ROLE', role })}
                  className={`${BTN_BASE} ${active ? 'btn-swift-primary' : 'btn-swift-tinted'}`}
                >
                  {label}
                </button>
              )
            })}
          </div>

          <div role="group" aria-label="Majukan waktu" className="flex flex-wrap gap-1.5">
            <button type="button" className={`${BTN_BASE} btn-swift-tinted`} onClick={() => onEvent({ type: 'FAST_FORWARD', deltaMs: 7 * DAY_MS })}>
              <FastForward size={16} aria-hidden />
              +7 Hari
            </button>
            <button type="button" className={`${BTN_BASE} btn-swift-tinted`} onClick={() => onEvent({ type: 'FAST_FORWARD', deltaMs: 30 * DAY_MS })}>
              <FastForward size={16} aria-hidden />
              +30 Hari
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              className={BTN_BASE}
              style={{ background: 'rgba(255, 45, 85, 0.12)', color: '#C81E3A', border: '1px solid rgba(255, 45, 85, 0.30)' }}
              onClick={() => onEvent({ type: 'SIMULATE_DUPLICATE_REPORT' })}
            >
              <CopyCheck size={16} aria-hidden />
              Uji Duplikat 94%
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={state.isOffline}
              onClick={toggleOffline}
              className={`${BTN_BASE} ${state.isOffline ? 'btn-swift-primary' : 'btn-swift-tinted'}`}
            >
              <WifiOff size={16} aria-hidden />
              Mode Offline
              <span className="tabular-nums text-[11px] opacity-80">{state.isOffline ? 'AKTIF' : 'MATI'}</span>
            </button>

            <button type="button" className={`${BTN_BASE} btn-swift-tinted`} onClick={() => onEvent({ type: 'RESET_DEMO' })}>
              <RotateCcw size={16} aria-hidden />
              Reset
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
