'use client'

import { User, CreditCard, Bell, Cpu } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { api } from '@/lib/api'

const sections = [
  {
    icon: User,
    title: 'Profil',
    rows: [
      ['Nama', 'Budi'],
      ['Email', 'utomo2@gmail.com'],
    ],
  },
  {
    icon: CreditCard,
    title: 'Langganan',
    rows: [
      ['Plan', 'Pro'],
      ['Kuota forecast', 'Tidak terbatas'],
    ],
  },
  {
    icon: Cpu,
    title: 'Model engine',
    rows: [
      ['Engine aktif', 'Prophet · ARIMA · ETS · LightGBM'],
      ['Seleksi model', 'Otomatis (weighted scoring)'],
    ],
  },
  {
    icon: Bell,
    title: 'Notifikasi',
    rows: [
      ['Email hasil forecast', 'Aktif'],
      ['Ringkasan mingguan', 'Nonaktif'],
    ],
  },
]

export default function SettingsPage() {
  return (
    <div className="p-9">
      <div className="mb-7 flex items-center justify-between">
        <div>
          <div className="text-xl font-medium text-foreground">Pengaturan</div>
          <div className="mt-0.5 text-[13px] text-secondary">
            Kelola akun, langganan, dan preferensi model
          </div>
        </div>
        {api.isMock && (
          <Badge variant="neutral">Mode demo · mock backend</Badge>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {sections.map((s) => {
          const Icon = s.icon
          return (
            <div key={s.title} className="rounded-xl border border-line bg-surface p-[18px]">
              <div className="mb-3 flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                <Icon className="size-4 text-brand" />
                {s.title}
              </div>
              <div className="divide-y divide-line">
                {s.rows.map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between py-2 text-[13px]">
                    <span className="text-secondary">{k}</span>
                    <span className="font-medium text-foreground">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
