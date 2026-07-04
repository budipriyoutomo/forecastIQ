'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LineChart,
  Home,
  Plus,
  SlidersHorizontal,
  BarChart3,
  History,
  Settings,
  LogOut,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { authService } from '@/lib/authService'
import { useSessionStore } from '@/lib/sessionStore'

interface NavItem {
  href: string
  label: string
  icon: LucideIcon
}

const navItems: NavItem[] = [
  { href: '/', label: 'Landing', icon: Home },
  { href: '/upload', label: 'New forecast', icon: Plus },
  { href: '/configure', label: 'Konfigurasi', icon: SlidersHorizontal },
  { href: '/results', label: 'Hasil forecast', icon: BarChart3 },
  { href: '/dashboard', label: 'History', icon: History },
  { href: '/settings', label: 'Pengaturan', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const reset = useSessionStore((s) => s.reset)

  function logout() {
    authService.logout()
    reset()
    router.push('/login')
  }

  return (
    <aside className="flex w-[210px] flex-shrink-0 flex-col border-r border-line bg-surface py-5">
      <div className="flex items-center gap-2 border-b border-line px-[18px] pb-5">
        <div className="flex size-7 items-center justify-center rounded-md bg-brand">
          <LineChart className="size-4 text-white" />
        </div>
        <span className="text-[15px] font-medium text-foreground">ForecastIQ</span>
      </div>

      <nav className="flex-1 px-2.5 py-3.5">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'mb-0.5 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors',
                active
                  ? 'bg-brand-tint font-medium text-brand'
                  : 'text-secondary hover:bg-muted'
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-line px-2.5 py-3.5">
        <div className="flex items-center gap-2.5 px-2.5 py-2">
          <div className="flex size-7 flex-shrink-0 items-center justify-center rounded-full bg-brand-tint text-[11px] font-medium text-brand">
            BU
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-[13px] font-medium text-foreground">Budi</div>
            <div className="text-[11px] text-secondary">Pro plan</div>
          </div>
          <button
            onClick={logout}
            title="Keluar"
            className="flex size-7 items-center justify-center rounded-md text-tertiary transition-colors hover:bg-muted hover:text-foreground"
          >
            <LogOut className="size-3.5" />
          </button>
        </div>
      </div>
    </aside>
  )
}
