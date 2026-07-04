'use client'

import Link from 'next/link'
import {
  LineChart,
  Sparkles,
  Zap,
  Cpu,
  MessageCircle,
  Download,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'

const features = [
  {
    icon: Cpu,
    name: 'Auto model selection',
    desc: 'Sistem membaca pola data dan memilihkan algoritma terbaik — Prophet, ARIMA, ETS, atau LightGBM.',
  },
  {
    icon: MessageCircle,
    name: 'Penjelasan bahasa natural',
    desc: 'Hasil forecast dijelaskan dalam bahasa Indonesia yang mudah dipahami, bukan istilah teknis.',
  },
  {
    icon: Download,
    name: 'Export CSV & PDF',
    desc: 'Download hasil prediksi dalam format siap pakai untuk laporan atau perencanaan bisnis.',
  },
]

const miniBars = [
  { h: 40, c: '#c7d2fe' },
  { h: 55, c: '#c7d2fe' },
  { h: 45, c: '#c7d2fe' },
  { h: 65, c: '#c7d2fe' },
  { h: 70, c: '#c7d2fe' },
  { h: 50, c: '#c7d2fe' },
  { h: 80, c: '#4f46e5' },
  { h: 85, c: '#4f46e5' },
  { h: 75, c: '#4f46e5' },
  { h: 90, c: '#4f46e5' },
  { h: 95, c: '#818cf8' },
  { h: 88, c: '#818cf8' },
  { h: 100, c: '#818cf8' },
]

export function Landing() {
  return (
    <div className="min-h-screen bg-surface">
      <div className="flex items-center justify-between border-b border-line px-6 py-[18px] md:px-10">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-md bg-brand">
            <LineChart className="size-3.5 text-white" />
          </div>
          <span className="text-[15px] font-medium text-foreground">ForecastIQ</span>
        </div>
        <div className="hidden gap-6 md:flex">
          {['Fitur', 'Harga', 'Dokumentasi'].map((l) => (
            <span
              key={l}
              className="cursor-pointer text-[13px] text-secondary hover:text-foreground"
            >
              {l}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2.5">
          <Link href="/login">
            <Button variant="outline" size="sm">
              Masuk
            </Button>
          </Link>
          <Link href="/register">
            <Button size="sm">Coba gratis</Button>
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-[640px] px-6 pb-12 pt-16 text-center md:px-10">
        <div className="mb-5 inline-flex items-center gap-1.5 rounded-full bg-brand-tint px-3 py-[5px] text-xs font-medium text-brand">
          <Sparkles className="size-3.5" />
          Auto model selection
        </div>
        <h1 className="mb-4 text-[32px] font-medium leading-[1.2] text-foreground md:text-[36px]">
          Prediksi data kamu
          <br />
          tanpa perlu <span className="text-brand">keahlian statistik</span>
        </h1>
        <p className="mb-7 text-[15px] leading-relaxed text-secondary">
          Upload CSV, sistem secara otomatis memilih metode terbaik dan menghasilkan
          forecast yang akurat — dalam hitungan detik.
        </p>
        <div className="mb-10 flex items-center justify-center gap-3">
          <Link href="/register">
            <Button size="lg">
              <Zap className="size-4" />
              Mulai gratis
            </Button>
          </Link>
          <Button variant="outline" size="lg">
            Lihat demo
          </Button>
        </div>
        <p className="text-xs text-tertiary">
          Sudah digunakan oleh 500+ bisnis di Indonesia
        </p>
      </div>

      <div className="grid grid-cols-1 gap-px border-y border-line bg-line md:grid-cols-3">
        {features.map((f) => {
          const Icon = f.icon
          return (
            <div key={f.name} className="bg-surface px-7 py-6">
              <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-brand-tint">
                <Icon className="size-[18px] text-brand" />
              </div>
              <div className="mb-1.5 text-sm font-medium text-foreground">{f.name}</div>
              <div className="text-xs leading-relaxed text-secondary">{f.desc}</div>
            </div>
          )
        })}
      </div>

      <div className="bg-page px-6 py-10 md:px-10">
        <div className="mx-auto max-w-[560px] rounded-xl border border-line bg-surface p-5">
          <div className="mb-3.5 flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="size-[9px] rounded-full bg-line-strong" />
            ))}
          </div>
          <div className="mb-2.5 text-xs font-medium text-foreground">
            Prediksi penjualan — 30 hari ke depan
          </div>
          <div className="flex h-20 items-end gap-1 rounded-md bg-muted p-2.5">
            {miniBars.map((b, i) => (
              <div
                key={i}
                className="flex-1 rounded-[2px]"
                style={{
                  height: `${b.h}%`,
                  background: b.c,
                  opacity: b.c === '#818cf8' ? 0.7 : 1,
                }}
              />
            ))}
          </div>
          <div className="mt-2.5 flex gap-3">
            <div className="flex items-center gap-1 text-[11px] text-secondary">
              <span className="size-2 rounded-full bg-brand" />
              Historis
            </div>
            <div className="flex items-center gap-1 text-[11px] text-secondary">
              <span className="size-2 rounded-full bg-brand-400 opacity-70" />
              Prediksi
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
