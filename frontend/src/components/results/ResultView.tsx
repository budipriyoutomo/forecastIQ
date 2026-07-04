'use client'

import { useRouter } from 'next/navigation'
import {
  Cpu,
  Download,
  FileText,
  Sparkles,
  List,
  BarChart3,
  Loader,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { RichText } from '@/components/ui/RichText'
import { ForecastChart } from '@/components/results/ForecastChart'
import { useForecast } from '@/hooks/useForecast'
import { useSessionStore } from '@/lib/sessionStore'
import { forecastToCsv } from '@/lib/mock/forecastEngine'
import { formatNumber, downloadTextFile, cn } from '@/lib/utils'
import type { ForecastRun } from '@/types/Forecast'

export function ResultView() {
  const router = useRouter()
  const runId = useSessionStore((s) => s.currentRunId)
  const { data: run, isLoading, isError } = useForecast(runId)

  if (!runId || isError) {
    return <EmptyState onNew={() => router.push('/upload')} />
  }
  if (isLoading || !run) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-5 py-8 text-sm text-secondary">
        <Loader className="size-4 animate-spin" /> Memuat hasil…
      </div>
    )
  }

  return <ResultBody run={run} />
}

function ResultBody({ run }: { run: ForecastRun }) {
  const { metrics, method, horizon, fileName } = run
  const changeUp = metrics.changePct >= 0

  function handleDownloadCsv() {
    const csv = forecastToCsv(run.forecast, run.valueColumn)
    downloadTextFile(`forecast_${run.fileName.replace(/\.csv$/i, '')}.csv`, csv)
  }

  const cards = [
    {
      lbl: 'Rata-rata prediksi/hari',
      val: formatNumber(metrics.avgPerDay),
      sub: `${changeUp ? '↑' : '↓'} ${Math.abs(metrics.changePct)}% vs periode lalu`,
      subClass: changeUp ? 'text-green-600' : 'text-red-600',
    },
    {
      lbl: 'Prediksi tertinggi',
      val: formatNumber(metrics.highest.value),
      sub: metrics.highest.label,
      subClass: 'text-secondary',
    },
    {
      lbl: 'Prediksi terendah',
      val: formatNumber(metrics.lowest.value),
      sub: metrics.lowest.label,
      subClass: 'text-secondary',
    },
    {
      lbl: 'Akurasi model (MAPE)',
      val: `${metrics.mape}%`,
      sub: metrics.mape < 10 ? 'Sangat baik' : metrics.mape < 20 ? 'Baik' : 'Cukup',
      subClass: metrics.mape < 20 ? 'text-green-600' : 'text-secondary',
    },
  ]

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xl font-medium text-foreground">Hasil forecast</div>
          <div className="mt-0.5 text-[13px] text-secondary">
            {fileName} · {horizon} hari ke depan
          </div>
          <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-brand-tint px-2.5 py-1 text-xs font-medium text-brand">
            <Cpu className="size-3" />
            {method} · dipilih otomatis · pola {run.selection.demandPattern}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleDownloadCsv}>
            <Download className="size-4" />
            Download CSV
          </Button>
          <Button onClick={() => window.print()}>
            <FileText className="size-4" />
            Export PDF
          </Button>
        </div>
      </div>

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 px-[18px] py-3.5">
        <Sparkles className="mt-px size-[18px] flex-shrink-0 text-green-600" />
        <div className="text-[13px] leading-relaxed text-green-900">
          <RichText text={run.explanation} />
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.lbl} className="rounded-xl border border-line bg-surface p-3.5">
            <div className="mb-1 text-[11px] text-secondary">{c.lbl}</div>
            <div className="text-xl font-medium text-foreground">{c.val}</div>
            <div className={cn('mt-0.5 text-[11px]', c.subClass)}>{c.sub}</div>
          </div>
        ))}
      </div>

      <div className="mb-4 rounded-xl border border-line bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-medium text-foreground">
            Data historis & prediksi {horizon} hari
          </div>
          <div className="flex gap-4">
            <LegendItem color="#4f46e5" label="Historis" />
            <LegendItem color="#818cf8" label="Prediksi" />
            <LegendItem color="#c7d2fe" label="Confidence interval" bar />
          </div>
        </div>
        <ForecastChart historical={run.historical} forecast={run.forecast} />
      </div>

      <div className="rounded-xl border border-line bg-surface p-5">
        <div className="mb-3.5 flex items-center gap-1.5 text-[13px] font-medium text-foreground">
          <List className="size-[15px] text-secondary" />
          Detail prediksi
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>
                {['Tanggal', 'Prediksi', 'Batas bawah', 'Batas atas', 'Confidence interval'].map(
                  (h) => (
                    <th
                      key={h}
                      className="border-b border-line px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wide text-secondary"
                    >
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {run.forecast.slice(0, 8).map((f, i) => {
                const span = f.upper - f.lower
                const pos = span > 0 ? ((f.value - f.lower) / span) * 100 : 50
                const ciPct = f.value > 0 ? Math.round((span / 2 / f.value) * 100) : 0
                return (
                  <tr key={i} className="hover:bg-muted">
                    <td className="border-b border-line px-3 py-2 text-foreground">{f.label}</td>
                    <td className="border-b border-line px-3 py-2 font-medium text-foreground">
                      {formatNumber(f.value)}
                    </td>
                    <td className="border-b border-line px-3 py-2 text-secondary">
                      {formatNumber(f.lower)}
                    </td>
                    <td className="border-b border-line px-3 py-2 text-secondary">
                      {formatNumber(f.upper)}
                    </td>
                    <td className="border-b border-line px-3 py-2">
                      <div className="flex items-center gap-1.5 text-[11px] text-secondary">
                        <div className="relative h-1 w-16 rounded-full bg-brand-200">
                          <div
                            className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand"
                            style={{ left: `${Math.min(100, Math.max(0, pos))}%` }}
                          />
                        </div>
                        ±{ciPct}%
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

function EmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface px-8 py-16 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-brand-tint">
        <BarChart3 className="size-6 text-brand" />
      </div>
      <div className="mb-1 text-sm font-medium text-foreground">Belum ada hasil forecast</div>
      <div className="mb-5 max-w-xs text-[13px] text-secondary">
        Buat forecast baru atau pilih salah satu dari history.
      </div>
      <Button onClick={onNew}>New forecast</Button>
    </div>
  )
}

function LegendItem({ color, label, bar }: { color: string; label: string; bar?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] text-secondary">
      <span
        className={cn('flex-shrink-0', bar ? 'h-1.5 w-3.5 rounded-sm' : 'size-2 rounded-full')}
        style={{ background: color }}
      />
      {label}
    </div>
  )
}
