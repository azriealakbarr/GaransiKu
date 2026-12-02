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

/** Docked tab bar printed like a legend strip; the active tab carries a blue rule that slides between cells. */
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
      className="buyer-root fixed left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t-[1.5px] border-[#0A1E52] bg-white"
      style={{ bottom: 0, paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div role="tablist" aria-label="Menu Pembeli" onKeyDown={onKeyDown} className="relative grid grid-cols-4">
        <span
          aria-hidden
          className="absolute top-0 left-0 h-[4px] bg-[#0057FF]"
          style={{
            width: '25%',
            transform: `translateX(${index * 100}%)`,
            transition: 'transform 260ms var(--ease-spring)',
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
              className="relative flex min-h-[60px] flex-col items-center justify-center gap-1 border-r border-[#DCE3F3] px-1 last:border-r-0"
              style={{ color: selected ? '#0057FF' : '#44557F', background: selected ? '#EEF3FF' : 'transparent' }}
            >
              <span className="relative">
                <Icon size={22} strokeWidth={selected ? 2.4 : 2} aria-hidden />
                {tab.id === 'tiket' && ticketBadge > 0 && (
                  <span
                    className="absolute -top-1.5 -right-2.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-[2px] px-1 text-[11px] font-bold text-white tabular-nums"
                    style={{ background: '#E30613' }}
                  >
                    {ticketBadge}
                    <span className="sr-only"> tiket menunggu konfirmasi</span>
                  </span>
                )}
              </span>
              <span className="text-[12px] leading-none font-bold whitespace-nowrap">{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
