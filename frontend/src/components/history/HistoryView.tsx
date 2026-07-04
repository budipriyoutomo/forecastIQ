'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Search, Eye, Download, Check, Loader } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useForecasts } from '@/hooks/useForecast'
import { useSessionStore } from '@/lib/sessionStore'
import { forecastToCsv } from '@/lib/mock/forecastEngine'
import { formatNumber, formatDate, downloadTextFile } from '@/lib/utils'
import type { ForecastRun } from '@/types/Forecast'

const DOT_COLORS = ['#4f46e5', '#818cf8', '#c7d2fe', '#a5b4fc']

export function HistoryView() {
  const router = useRouter()
  const { data: forecasts = [], isLoading } = useForecasts()
  const setRun = useSessionStore((s) => s.setRun)
  const reset = useSessionStore((s) => s.reset)
  const [query, setQuery] = useState('')

  const filtered = useMemo(
    () => forecasts.filter((f) => f.fileName.toLowerCase().includes(query.toLowerCase())),
    [forecasts, query]
  )

  const stats = useMemo(() => {
    const total = forecasts.length
    const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000
    const doneThisMonth = forecasts.filter(
      (f) => f.status === 'Selesai' && new Date(f.createdAt).getTime() >= monthAgo
    ).length
    const done = forecasts.filter((f) => f.status === 'Selesai')
    const avgMape = done.length
      ? done.reduce((a, f) => a + f.metrics.mape, 0) / done.length
      : 0
    return { total, doneThisMonth, avgMape: avgMape.toFixed(1) }
  }, [forecasts])

  function openResult(f: ForecastRun) {
    setRun(f.id)
    router.push('/results')
  }
  function download(f: ForecastRun) {
    downloadTextFile(
      `forecast_${f.fileName.replace(/\.csv$/i, '')}.csv`,
      forecastToCsv(f.forecast, f.valueColumn)
    )
  }
  function newForecast() {
    reset()
    router.push('/upload')
  }

  return (
    <div className="p-9">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <div className="text-xl font-medium text-foreground">History</div>
          <div className="mt-0.5 text-[13px] text-secondary">
            Semua forecast yang pernah dibuat
          </div>
        </div>
        <Button onClick={newForecast}>
          <Plus className="size-4" />
          New forecast
        </Button>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard val={formatNumber(stats.total)} lbl="Total forecast" />
        <StatCard val={formatNumber(stats.doneThisMonth)} lbl="Selesai bulan ini" />
        <StatCard val={`${stats.avgMape}%`} lbl="Rata-rata MAPE" />
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-[18px] py-4">
          <div className="text-sm font-medium text-foreground">Semua forecast</div>
          <div className="flex items-center gap-2 rounded-md border border-line-strong bg-muted px-3 py-1.5">
            <Search className="size-3.5 text-secondary" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari file..."
              className="w-36 border-none bg-transparent text-[13px] text-foreground outline-none placeholder:text-tertiary"
            />
          </div>
        </div>

        <div className="grid grid-cols-[2fr_1fr_1fr_1fr_80px] items-center bg-muted px-[18px] py-3 text-[11px] font-medium uppercase tracking-wide text-secondary">
          <div>Nama file</div>
          <div>Metode</div>
          <div>Horizon</div>
          <div>Status</div>
          <div>Aksi</div>
        </div>

        {isLoading && (
          <div className="flex items-center justify-center gap-2 px-[18px] py-10 text-[13px] text-secondary">
            <Loader className="size-4 animate-spin" /> Memuat…
          </div>
        )}

        {!isLoading && filtered.length === 0 && (
          <div className="px-[18px] py-10 text-center text-[13px] text-secondary">
            Tidak ada forecast yang cocok.
          </div>
        )}

        {filtered.map((f, i) => (
          <div
            key={f.id}
            className="grid grid-cols-[2fr_1fr_1fr_1fr_80px] items-center border-b border-line px-[18px] py-3 text-[13px] last:border-b-0 hover:bg-muted"
          >
            <div className="flex items-center gap-2">
              <div
                className="size-2 flex-shrink-0 rounded-full"
                style={{ background: DOT_COLORS[i % DOT_COLORS.length] }}
              />
              <div>
                <div className="font-medium text-foreground">{f.fileName}</div>
                <div className="text-[11px] text-secondary">{formatDate(f.createdAt)}</div>
              </div>
            </div>
            <div>
              <span className="inline-block rounded-full border border-line bg-muted px-2 py-0.5 text-[11px] text-secondary">
                {f.method}
              </span>
            </div>
            <div className="text-secondary">{f.horizon} hari</div>
            <div>
              {f.status === 'Selesai' ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-[3px] text-[11px] font-medium text-green-800">
                  <Check className="size-3" />
                  Selesai
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-tint px-2 py-[3px] text-[11px] font-medium text-brand">
                  <Loader className="size-3 animate-spin" />
                  Proses...
                </span>
              )}
            </div>
            <div className="flex gap-1.5">
              <IconButton onClick={() => openResult(f)} title="Lihat hasil">
                <Eye className="size-3.5" />
              </IconButton>
              <IconButton onClick={() => download(f)} title="Download CSV">
                <Download className="size-3.5" />
              </IconButton>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function StatCard({ val, lbl }: { val: string; lbl: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="text-[22px] font-medium text-foreground">{val}</div>
      <div className="mt-0.5 text-xs text-secondary">{lbl}</div>
    </div>
  )
}

function IconButton({
  children,
  onClick,
  title,
}: {
  children: React.ReactNode
  onClick: () => void
  title: string
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="flex size-7 items-center justify-center rounded-md border border-line text-secondary transition-colors hover:bg-muted"
    >
      {children}
    </button>
  )
}
