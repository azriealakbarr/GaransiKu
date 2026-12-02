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

const BTN_STAMP =
  'pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[3px] border-[1.5px] border-[#1C1917] bg-[#FCFBF8] px-3 py-1.5 font-mono text-[12px] font-extrabold text-[#1C1917] shadow-[2px_2px_0_rgba(28,25,23,0.22)] hover:bg-[#F5F1E6]'

/**
 * In-flow Simulation Engineering Strip styled as a perforated masking-tape audit toolbar.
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
      <div className="border-b border-[#1C1917]/30 bg-[#EFECE4] px-4 py-1.5 text-right sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <button
            type="button"
            onClick={onToggleScreenshotMode}
            aria-label="Tampilkan kembali panel Rekayasa Simulasi Juri"
            className="pressable min-h-9 rounded-[3px] border border-[#1C1917] bg-[#FCFBF8] px-3 py-1 font-mono text-[11px] font-extrabold text-[#14284B]"
          >
            Tampilkan Panel Rekayasa Juri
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
      className="perforated-bottom bg-[#F3E9D2]"
    >
      <div className="mx-auto max-w-7xl px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="demo-control-panel"
            className="pressable inline-flex min-h-11 items-center gap-2 px-1 font-mono text-[11.5px] font-extrabold tracking-wider text-[#1C1917] uppercase"
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>ALAT REKAYASA SIMULASI JURI (WAKTU • OFFLINE • DUPLIKAT 94% • RESET)</span>
            {open ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={onToggleScreenshotMode}
            aria-label="Sembunyikan panel untuk tangkapan layar bersih"
            className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-[3px] border border-[#1C1917]/40 bg-[#FCFBF8] px-2.5 font-mono text-[11px] font-bold text-ink-secondary hover:text-ink-primary"
          >
            <EyeOff size={14} aria-hidden="true" />
            <span>Mode Screenshot Bersih</span>
          </button>
        </div>

        {open && (
          <div id="demo-control-panel" className="mt-2 flex flex-wrap items-center gap-2 pb-1">
            <button
              type="button"
              className={BTN_STAMP}
              onClick={() => onEvent({ type: 'FAST_FORWARD', deltaMs: 7 * DAY_MS })}
            >
              <FastForward size={14} aria-hidden="true" />
              <span>Majukan +7 Hari</span>
            </button>

            <button
              type="button"
              className={BTN_STAMP}
              onClick={() => onEvent({ type: 'FAST_FORWARD', deltaMs: 30 * DAY_MS })}
            >
              <FastForward size={14} aria-hidden="true" />
              <span>Majukan +30 Hari</span>
            </button>

            <button
              type="button"
              className="pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[3px] border-2 border-[#B91C1C] bg-[#FEE2E2] px-3 py-1.5 font-mono text-[12px] font-extrabold text-[#991B1B] shadow-[2px_2px_0_#991B1B]"
              onClick={() => onEvent({ type: 'SIMULATE_DUPLICATE_REPORT' })}
            >
              <CopyCheck size={14} aria-hidden="true" />
              <span>Uji Duplikat 94%</span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={state.isOffline}
              onClick={toggleOffline}
              className={
                state.isOffline
                  ? 'pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[3px] border-2 border-[#1C1917] bg-[#14284B] px-3 py-1.5 font-mono text-[12px] font-extrabold text-[#FDE68A]'
                  : BTN_STAMP
              }
            >
              <WifiOff size={14} aria-hidden="true" />
              <span>Mode Offline: {state.isOffline ? 'AKTIF' : 'MATI'}</span>
            </button>

            <button
              type="button"
              className={BTN_STAMP}
              onClick={() => onEvent({ type: 'RESET_DEMO' })}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reset State Awal</span>
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
