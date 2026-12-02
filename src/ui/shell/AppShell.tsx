import { useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, CalendarClock, HardHat, Landmark, RotateCcw, Smartphone, WifiOff } from 'lucide-react'
import { getBtnEarlyWarnings, getEffectiveNow } from '../../core/selectors'
import { DAY_MS } from '../../core/types'
import type { AppEvent, AppState, Role } from '../../core/types'
import { formatDate } from '../buyer/format'
import { DemoControlBar } from './DemoControlBar'
import { DynamicIslandToast } from './DynamicIslandToast'
import type { ToastMessage } from './notifications'

interface Props {
  state: AppState
  now: number
  toast: ToastMessage | null
  onDismissToast: () => void
  onEvent: (event: AppEvent) => void
  onBackToLanding: () => void
  children: ReactNode
  /** Buyer role frames its own `<main>` inside a mobile viewport container. */
  buyerSelfMain?: boolean
}

export function AppShell({
  state,
  now,
  toast,
  onDismissToast,
  onEvent,
  onBackToLanding,
  children,
  buyerSelfMain = false,
}: Props) {
  const [hiddenForScreenshot, setHiddenForScreenshot] = useState(false)

  const effectiveNow = getEffectiveNow(state, now)
  const offsetDays = Math.round(state.clockOffsetMs / DAY_MS)
  const openP1 = state.tickets.filter((t) => t.severity === 'CRITICAL' && t.status !== 'RESOLVED').length
  const warningsCount = getBtnEarlyWarnings(state, now).length
  const awaitingBuyer = state.tickets.filter(
    (t) => t.sipetrukId === state.activeSipetrukId && t.status === 'AWAITING_BUYER_CONFIRMATION',
  ).length

  const roleTabs: ReadonlyArray<{ role: Role; label: string; badge: number }> = [
    { role: 'BUYER', label: '1. Pembeli MBR (PWA)', badge: awaitingBuyer },
    { role: 'DEVELOPER', label: '2. Developer Mitra', badge: openP1 },
    { role: 'BTN', label: '3. Eksekutif BTN', badge: warningsCount },
  ]

  return (
    <div
      className={`flex min-h-dvh flex-col font-sans text-ink-primary ${
        buyerSelfMain ? 'bg-canvas md:bg-[#DCE3F3]' : 'bg-canvas'
      }`}
    >
      <DynamicIslandToast toast={toast} onDismiss={onDismissToast} />

      {/* Top Simulation Context Header */}
      <header className="border-b-[1.5px] border-[#0A1E52] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToLanding}
              className="btn-swift-tinted inline-flex min-h-11 items-center gap-1.5 px-3.5 py-2 text-[13px] font-bold"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Halaman Produk</span>
            </button>
            <span className="font-display hidden text-[20px] font-bold text-[#0A1E52] uppercase sm:inline">
              GaransiKu • Ruang Simulasi
            </span>
          </div>

          <nav aria-label="Perpindahan peran simulasi" className="flex flex-wrap items-center gap-1.5">
            {roleTabs.map((item) => {
              const active = state.activeRole === item.role
              return (
                <button
                  key={item.role}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onEvent({ type: 'SET_ACTIVE_ROLE', role: item.role })}
                  className={`pressable inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-bold ${
                    active ? 'btn-swift-primary' : 'bg-slate-900/[0.05] text-ink-primary hover:bg-slate-900/[0.09]'
                  }`}
                >
                  {item.role === 'BUYER' && <Smartphone size={15} aria-hidden="true" />}
                  {item.role === 'DEVELOPER' && <HardHat size={15} aria-hidden="true" />}
                  {item.role === 'BTN' && <Landmark size={15} aria-hidden="true" />}
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span
                      className={`rounded-[2px] px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                        active ? 'bg-white/22 text-white' : 'bg-[#0057FF]/12 text-[#0057FF]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Simulated Date & Offset Status */}
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-slate-900/[0.05] px-3 py-1.5 font-mono font-semibold text-ink-primary tabular-nums">
              <CalendarClock size={14} className="text-[#0057FF]" aria-hidden="true" />
              {formatDate(effectiveNow)}
            </span>

            {offsetDays > 0 && (
              <button
                type="button"
                onClick={() => onEvent({ type: 'RESET_DEMO' })}
                title="Klik untuk reset simulasi waktu kembali ke hari ini"
                className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border-[1.5px] border-[#E30613] bg-white px-3 py-1.5 font-mono text-[12px] font-bold text-[#BC0510] tabular-nums"
              >
                <span>{`+${offsetDays} Hari`}</span>
                <RotateCcw size={13} aria-hidden="true" />
              </button>
            )}

            {state.isOffline && (
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-[2px] bg-[#E30613] px-3 py-1.5 font-mono text-[12px] font-bold text-white tabular-nums">
                <WifiOff size={13} aria-hidden="true" />
                {`Offline (${state.offlineQueue.length})`}
              </span>
            )}
          </div>
        </div>
      </header>

      <DemoControlBar
        state={state}
        onEvent={onEvent}
        hiddenForScreenshot={hiddenForScreenshot}
        onToggleScreenshotMode={() => setHiddenForScreenshot((v) => !v)}
      />

      {buyerSelfMain ? (
        <div className="flex-1 md:py-6">{children}</div>
      ) : (
        <main className="flex-1 pb-20">{children}</main>
      )}

      <footer className="border-t border-slate-900/8 bg-white/80 py-4 text-center text-[12px] text-ink-secondary">
        Ruang Simulasi Interaktif GaransiKu • BTN Housingpreneur Batch 3 (Data Simulasi Pilot)
      </footer>
    </div>
  )
}
