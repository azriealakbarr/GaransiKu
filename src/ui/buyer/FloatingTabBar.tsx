import { useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { ClipboardPlus, FileCheck2, FolderKanban, ScrollText } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type BuyerTab = 'paspor' | 'lapor' | 'tiket' | 'profil'

export const TABS: ReadonlyArray<{ id: BuyerTab; label: string; icon: LucideIcon }> = [
  { id: 'paspor', label: 'Paspor', icon: FileCheck2 },
  { id: 'lapor', label: 'Lapor', icon: ClipboardPlus },
  { id: 'tiket', label: 'Tiket', icon: FolderKanban },
  { id: 'profil', label: 'Pasal BAST', icon: ScrollText },
]

interface Props {
  active: BuyerTab
  onChange: (tab: BuyerTab) => void
  ticketBadge: number
}

/** Physical 4-tab manila/yellow folder index strip at the bottom of the Buyer pad. */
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
      aria-label="Navigasi lembar pembeli"
      className="buyer-root fixed left-1/2 z-40 w-full max-w-[440px] -translate-x-1/2 px-2"
      style={{ bottom: 'max(8px, env(safe-area-inset-bottom))' }}
    >
      <div
        role="tablist"
        aria-label="Menu Berkas Pembeli"
        onKeyDown={onKeyDown}
        className="grid grid-cols-4 gap-1 rounded-[4px] border-2 border-[#1C1917] bg-[#F5E6B3] p-1 shadow-[3px_3px_0_#1C1917]"
      >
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
              className={`pressable relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-[2px] px-1 transition-colors ${
                selected
                  ? 'border-[1.5px] border-[#1C1917] bg-[#14284B] text-[#FDE68A]'
                  : 'text-[#1C1917] hover:bg-[#FDE68A]'
              }`}
            >
              <span className="relative">
                <Icon size={20} strokeWidth={selected ? 2.4 : 2} aria-hidden />
                {tab.id === 'tiket' && ticketBadge > 0 && (
                  <span
                    className="absolute -top-1.5 -right-2.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-[2px] border border-white bg-[#B91C1C] px-1 font-mono text-[10px] font-extrabold text-white tabular-nums"
                  >
                    {ticketBadge}
                    <span className="sr-only"> tiket menunggu paraf konfirmasi</span>
                  </span>
                )}
              </span>
              <span className="font-mono text-[10.5px] leading-none font-extrabold whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
