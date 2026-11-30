import { useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  CopyCheck,
  EyeOff,
  FastForward,
  RotateCcw,
  SlidersHorizontal,
  WifiOff,
} from 'lucide-react'
import { DAY_MS } from '../../core/types'
import type { AppEvent, AppState } from '../../core/types'

interface Props {
  state: AppState
  onEvent: (event: AppEvent) => void
  hiddenForScreenshot: boolean
  onToggleScreenshotMode: () => void
}

const BTN_BASE =
  'pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-bold'

/**
 * In-flow Simulation Engineering Ribbon docked directly under the simulation header.
 * Never overlaps workspace cards, inspector actions, or the mobile tab bar.
 */
export function DemoControlBar({
  state,
  onEvent,
  hiddenForScreenshot,
  onToggleScreenshotMode,
}: Props) {
  const [open, setOpen] = useState(true)

  if (hiddenForScreenshot) {
    return (
      <div className="border-b border-slate-900/8 bg-[#F8FAFC] px-4 py-1.5 text-right sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <button
            type="button"
            onClick={onToggleScreenshotMode}
            aria-label="Tampilkan kembali panel Rekayasa Simulasi Juri"
            className="pressable min-h-9 rounded-lg bg-slate-900/6 px-3 py-1 text-[12px] font-bold text-[#0F3D6E] hover:bg-slate-900/10"
          >
            Tampilkan Panel Simulasi Juri
          </button>
        </div>
      </div>
    )
  }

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
      aria-label="Rekayasa Simulasi Juri"
      className="border-b border-slate-900/10 bg-[#EEF2F7]"
    >
      <div className="mx-auto max-w-7xl px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="demo-control-panel"
            className="pressable inline-flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-[12px] font-extrabold tracking-wider text-[#0F3D6E] uppercase"
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>Panel Rekayasa Simulasi Juri (Waktu, Mode Offline, Duplikasi & Reset)</span>
            {open ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={onToggleScreenshotMode}
            aria-label="Sembunyikan panel untuk tangkapan layar bersih"
            className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-[12px] font-bold text-ink-secondary hover:bg-slate-900/6 hover:text-ink-primary"
          >
            <EyeOff size={15} aria-hidden="true" />
            <span>Mode Screenshot Bersih</span>
          </button>
        </div>

        {open && (
          <div id="demo-control-panel" className="mt-2 flex flex-wrap items-center gap-2 pb-1">
            <button
              type="button"
              className={`${BTN_BASE} bg-white text-[#0F3D6E] ring-1 ring-slate-900/10 hover:bg-slate-50`}
              onClick={() => onEvent({ type: 'FAST_FORWARD', deltaMs: 7 * DAY_MS })}
            >
              <FastForward size={15} aria-hidden="true" />
              <span>Majukan +7 Hari</span>
            </button>

            <button
              type="button"
              className={`${BTN_BASE} bg-white text-[#0F3D6E] ring-1 ring-slate-900/10 hover:bg-slate-50`}
              onClick={() => onEvent({ type: 'FAST_FORWARD', deltaMs: 30 * DAY_MS })}
            >
              <FastForward size={15} aria-hidden="true" />
              <span>Majukan +30 Hari</span>
            </button>

            <button
              type="button"
              className={BTN_BASE}
              style={{
                background: 'rgba(255, 45, 85, 0.12)',
                color: '#C81E3A',
                border: '1px solid rgba(255, 45, 85, 0.30)',
              }}
              onClick={() => onEvent({ type: 'SIMULATE_DUPLICATE_REPORT' })}
            >
              <CopyCheck size={15} aria-hidden="true" />
              <span>Uji Duplikat 94%</span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={state.isOffline}
              onClick={toggleOffline}
              className={`${BTN_BASE} ${
                state.isOffline
                  ? 'btn-swift-primary'
                  : 'bg-white text-[#0F3D6E] ring-1 ring-slate-900/10 hover:bg-slate-50'
              }`}
            >
              <WifiOff size={15} aria-hidden="true" />
              <span>Mode Offline: {state.isOffline ? 'AKTIF' : 'MATI'}</span>
            </button>

            <button
              type="button"
              className={`${BTN_BASE} bg-white text-ink-primary ring-1 ring-slate-900/10 hover:bg-slate-50`}
              onClick={() => onEvent({ type: 'RESET_DEMO' })}
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Reset State Awal</span>
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
