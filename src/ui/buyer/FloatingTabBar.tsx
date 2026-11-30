import { useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { ClipboardPlus, IdCard, Ticket, UserRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type BuyerTab = 'paspor' | 'lapor' | 'tiket' | 'profil'

export const TABS: ReadonlyArray<{ id: BuyerTab; label: string; icon: LucideIcon }> = [
  { id: 'paspor', label: 'Paspor', icon: IdCard },
  { id: 'lapor', label: 'Lapor', icon: ClipboardPlus },
  { id: 'tiket', label: 'Tiket', icon: Ticket },
  { id: 'profil', label: 'Profil & BAST', icon: UserRound },
]

interface Props {
  active: BuyerTab
  onChange: (tab: BuyerTab) => void
  /** Small count badge on the Tiket tab (tickets awaiting buyer confirmation). */
  ticketBadge: number
}

/** Floating glass tab bar, 12px above the bottom safe area, with a sliding active pill. */
export function FloatingTabBar({ active, onChange, ticketBadge }: Props) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const index = TABS.findIndex((t) => t.id === active)

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const delta = e.key === 'ArrowRight' ? 1 : -1
    const next = (index + delta + TABS.length) % TABS.length
    onChange(TABS[next].id)
    refs.current[next]?.focus()
  }

  return (
    <nav
      aria-label="Navigasi utama"
      className="buyer-root fixed left-1/2 z-40 w-[calc(100%-24px)] max-w-[406px] -translate-x-1/2"
      style={{ bottom: 'calc(12px + env(safe-area-inset-bottom))' }}
    >
      <div role="tablist" aria-label="Menu Pembeli" onKeyDown={onKeyDown} className="glass-regular relative grid grid-cols-4 rounded-full p-1.5">
        <span
          aria-hidden
          className="absolute top-1.5 bottom-1.5 left-1.5 rounded-full"
          style={{
            width: 'calc((100% - 12px) / 4)',
            background: 'rgba(15, 61, 110, 0.13)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.7), 0 2px 8px -2px rgba(15,61,110,0.25)',
            transform: `translateX(${index * 100}%)`,
            transition: 'transform 480ms var(--ease-spring)',
          }}
        />
        {TABS.map((tab, i) => {
          const selected = tab.id === active
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              className="pressable relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-full px-1"
              style={{ color: selected ? '#0F3D6E' : '#475569' }}
            >
              <span className="relative">
                <Icon size={22} strokeWidth={selected ? 2.4 : 2} aria-hidden />
                {tab.id === 'tiket' && ticketBadge > 0 && (
                  <span
                    className="absolute -top-1.5 -right-2.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-bold text-white tabular-nums"
                    style={{ background: '#D70015' }}
                  >
                    {ticketBadge}
                    <span className="sr-only"> tiket menunggu konfirmasi</span>
                  </span>
                )}
              </span>
              <span className={`text-[11px] leading-none whitespace-nowrap ${selected ? 'font-bold' : 'font-semibold'}`}>{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
