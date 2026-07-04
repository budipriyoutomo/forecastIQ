'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  FileText,
  FileSpreadsheet,
  Check,
  Activity,
  TriangleAlert,
  Zap,
  UploadCloud,
  Loader,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { useGenerateForecast, useSession } from '@/hooks/useForecast'
import { useSessionStore } from '@/lib/sessionStore'
import { HORIZON_PRESETS } from '@/lib/constants'
import { formatBytes, formatNumber, cn } from '@/lib/utils'
import { ApiRequestError } from '@/types/ApiResponse'

export function ConfigForm() {
  const router = useRouter()
  const sessionId = useSessionStore((s) => s.currentSessionId)
  const setRun = useSessionStore((s) => s.setRun)
  const { data: session, isLoading, isError } = useSession(sessionId)
  const generate = useGenerateForecast()

  const [dateColumn, setDateColumn] = useState('')
  const [valueColumn, setValueColumn] = useState('')
  const [horizon, setHorizon] = useState(30)
  const [customMode, setCustomMode] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Seed the form from the session's suggested columns once it loads.
  useEffect(() => {
    if (session) {
      setDateColumn(session.dataset.suggestedDateColumn)
      setValueColumn(session.dataset.suggestedValueColumn)
    }
  }, [session])

  if (!sessionId || isError) {
    return <EmptyState onUpload={() => router.push('/upload')} />
  }

  if (isLoading || !session) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-5 py-8 text-sm text-secondary">
        <Loader className="size-4 animate-spin" /> Memuat data…
      </div>
    )
  }

  const { dataset } = session

  function handleGenerate() {
    setError(null)
    generate.mutate(
      { sessionId: sessionId as string, dateColumn, valueColumn, horizon },
      {
        onSuccess: (run) => {
          setRun(run.id)
          router.push('/results')
        },
        onError: (err) => {
          setError(
            err instanceof ApiRequestError ? err.message : 'Gagal menghasilkan forecast.'
          )
        },
      }
    )
  }

  const stats = [
    { val: formatNumber(dataset.totalRows), lbl: 'Total baris' },
    { val: formatNumber(dataset.missingValues), lbl: 'Missing values' },
    { val: dataset.frequency, lbl: 'Frekuensi' },
  ]

  return (
    <>
      <div className="mb-4 rounded-xl border border-line bg-surface p-[18px]">
        <div className="mb-3 flex items-center gap-1.5 text-[13px] font-medium text-foreground">
          <FileText className="size-4 text-secondary" />
          File yang diupload
        </div>
        <div className="flex items-center gap-2.5 rounded-md bg-muted px-3.5 py-2.5">
          <div className="flex size-8 flex-shrink-0 items-center justify-center rounded-md bg-brand-tint">
            <FileSpreadsheet className="size-4 text-brand" />
          </div>
          <div className="flex-1">
            <div className="text-[13px] font-medium text-foreground">{session.fileName}</div>
            <div className="text-[11px] text-secondary">
              {formatNumber(session.rowCount)} baris · {session.columnCount} kolom ·{' '}
              {formatBytes(session.fileSize)}
            </div>
          </div>
          <Badge variant="success">
            <Check className="size-3" />
            Valid
          </Badge>
        </div>

        <div className="mt-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-foreground">
            <Activity className="size-4 text-secondary" />
            Ringkasan data
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {stats.map((s) => (
              <div key={s.lbl} className="rounded-md bg-muted p-3 text-center">
                <div className="text-lg font-medium text-foreground">{s.val}</div>
                <div className="mt-0.5 text-[11px] text-secondary">{s.lbl}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-[18px]">
          <FieldLabel>Kolom tanggal</FieldLabel>
          <Select value={dateColumn} onChange={setDateColumn} options={dataset.columns} />
        </div>
        <div className="rounded-xl border border-line bg-surface p-[18px]">
          <FieldLabel>Kolom nilai</FieldLabel>
          <Select value={valueColumn} onChange={setValueColumn} options={dataset.columns} />
        </div>
        <div className="rounded-xl border border-line bg-surface p-[18px] md:col-span-2">
          <FieldLabel>Horizon prediksi</FieldLabel>
          <div className="grid grid-cols-4 gap-2">
            {HORIZON_PRESETS.map((h) => (
              <HorizonOpt
                key={h}
                selected={!customMode && horizon === h}
                onClick={() => {
                  setCustomMode(false)
                  setHorizon(h)
                }}
              >
                {h} hari
              </HorizonOpt>
            ))}
            <HorizonOpt selected={customMode} onClick={() => setCustomMode(true)}>
              Custom
            </HorizonOpt>
          </div>
          {customMode && (
            <div className="mt-3 flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={365}
                value={horizon}
                onChange={(e) => setHorizon(Math.max(1, Number(e.target.value) || 1))}
                className="w-28 rounded-md border border-line-strong bg-muted px-3 py-2 text-[13px] text-foreground outline-none focus:border-brand"
              />
              <span className="text-[13px] text-secondary">hari ke depan</span>
            </div>
          )}
        </div>
      </div>

      {dataset.missingValues > 0 && (
        <div className="mb-5 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2.5">
          <TriangleAlert className="mt-px size-[15px] flex-shrink-0 text-amber-600" />
          <div className="text-xs leading-relaxed text-amber-800">
            Ditemukan {dataset.missingValues} missing values pada kolom{' '}
            <strong>{valueColumn}</strong>. Sistem akan mengisi otomatis menggunakan
            interpolasi linear.
          </div>
        </div>
      )}

      {error && <div className="mb-4 text-xs font-medium text-red-600">{error}</div>}

      <div className="flex items-center gap-2.5">
        <Button
          onClick={handleGenerate}
          disabled={!dateColumn || !valueColumn || generate.isPending}
        >
          {generate.isPending ? (
            <Loader className="size-4 animate-spin" />
          ) : (
            <Zap className="size-4" />
          )}
          {generate.isPending ? 'Menganalisis…' : 'Generate forecast'}
        </Button>
        <Button variant="outline" onClick={() => router.push('/upload')}>
          Kembali
        </Button>
      </div>
    </>
  )
}

function EmptyState({ onUpload }: { onUpload: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface px-8 py-16 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-brand-tint">
        <UploadCloud className="size-6 text-brand" />
      </div>
      <div className="mb-1 text-sm font-medium text-foreground">
        Belum ada file yang diupload
      </div>
      <div className="mb-5 max-w-xs text-[13px] text-secondary">
        Upload data historis terlebih dahulu untuk mengonfigurasi forecast.
      </div>
      <Button onClick={onUpload}>Upload data</Button>
    </div>
  )
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-secondary">
      {children}
    </div>
  )
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string
  onChange: (v: string) => void
  options: string[]
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-md border border-line-strong bg-muted px-2.5 py-2 text-[13px] text-foreground outline-none focus:border-brand"
    >
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  )
}

function HorizonOpt({
  children,
  selected,
  onClick,
}: {
  children: React.ReactNode
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'rounded-md border px-2 py-2 text-center text-[13px] transition-colors',
        selected
          ? 'border-brand bg-brand-tint font-medium text-brand'
          : 'border-line-strong text-secondary hover:border-brand'
      )}
    >
      {children}
    </button>
  )
}
