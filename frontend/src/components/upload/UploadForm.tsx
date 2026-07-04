'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  CloudUpload,
  FileUp,
  Calendar,
  Hash,
  Info,
  Table,
  Download,
  Loader,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useUploadCsv } from '@/hooks/useForecast'
import { useSessionStore } from '@/lib/sessionStore'
import { downloadTextFile, cn } from '@/lib/utils'
import { EXAMPLE_CSV } from '@/lib/constants'
import { ApiRequestError } from '@/types/ApiResponse'

const formatCards = [
  { icon: Calendar, title: 'Kolom tanggal', body: 'YYYY-MM-DD, DD/MM/YYYY, atau MM/DD/YYYY' },
  { icon: Hash, title: 'Kolom nilai', body: 'Angka numerik: penjualan, stok, pengunjung, dll' },
  { icon: Info, title: 'Jumlah data', body: 'Minimal 10 baris, disarankan 30+ untuk akurasi optimal' },
]

const exampleRows = [
  ['2024-01-01', '1500', 'Hari biasa'],
  ['2024-01-02', '1750', 'Promo'],
  ['2024-01-03', '1320', 'Hari biasa'],
]

export function UploadForm() {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const upload = useUploadCsv()
  const setSession = useSessionStore((s) => s.setSession)
  const setRun = useSessionStore((s) => s.setRun)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFile(file: File | undefined | null) {
    if (!file) return
    setError(null)
    if (!/\.csv$/i.test(file.name)) {
      setError('Format tidak didukung. Gunakan file .csv')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File terlalu besar. Maksimal 10 MB')
      return
    }
    const content = await file.text()
    upload.mutate(
      { fileName: file.name, fileSize: file.size, content },
      {
        onSuccess: (session) => {
          setSession(session.id)
          setRun(null)
          router.push('/configure')
        },
        onError: (err) => {
          setError(
            err instanceof ApiRequestError
              ? err.message
              : 'Gagal memproses file. Coba lagi.'
          )
        },
      }
    )
  }

  const busy = upload.isPending

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      <div
        onClick={() => !busy && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (!busy) handleFile(e.dataTransfer.files?.[0])
        }}
        className={cn(
          'mb-5 cursor-pointer rounded-xl border-[1.5px] border-dashed bg-surface px-8 py-12 text-center transition-colors',
          dragging ? 'border-brand bg-brand-tint/40' : 'border-line-strong hover:border-brand',
          busy && 'pointer-events-none opacity-70'
        )}
      >
        <div className="mx-auto mb-4 flex size-[52px] items-center justify-center rounded-xl bg-brand-tint">
          {busy ? (
            <Loader className="size-6 animate-spin text-brand" />
          ) : (
            <CloudUpload className="size-6 text-brand" />
          )}
        </div>
        <div className="mb-1.5 text-[15px] font-medium text-foreground">
          {busy ? 'Memproses file…' : 'Drag & drop file CSV kamu di sini'}
        </div>
        <div className="mb-[18px] text-[13px] text-secondary">
          atau klik tombol di bawah untuk memilih file
        </div>
        <Button
          disabled={busy}
          onClick={(e) => {
            e.stopPropagation()
            inputRef.current?.click()
          }}
        >
          <FileUp className="size-4" />
          Pilih file
        </Button>
        <div className="mt-3.5 text-xs text-tertiary">Mendukung .csv · Maksimal 10 MB</div>
        {error && <div className="mt-3 text-xs font-medium text-red-600">{error}</div>}
      </div>

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {formatCards.map((c) => {
          const Icon = c.icon
          return (
            <div key={c.title} className="rounded-xl border border-line bg-surface p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-foreground">
                <Icon className="size-3.5 text-brand" />
                {c.title}
              </div>
              <div className="text-xs leading-relaxed text-secondary">{c.body}</div>
            </div>
          )
        })}
      </div>

      <div className="rounded-xl border border-line bg-surface p-[18px]">
        <div className="mb-3 flex items-center gap-1.5 text-[13px] font-medium text-foreground">
          <Table className="size-[15px] text-secondary" />
          Contoh format CSV
        </div>
        <div className="overflow-hidden rounded-md bg-muted">
          <div className="grid grid-cols-3 bg-brand-tint font-mono text-xs font-medium text-brand">
            {['tanggal', 'penjualan', 'keterangan'].map((h) => (
              <div key={h} className="border-b border-r border-line px-3 py-[7px] last:border-r-0">
                {h}
              </div>
            ))}
          </div>
          {exampleRows.map((row, i) => (
            <div key={i} className="grid grid-cols-3 font-mono text-xs text-foreground">
              {row.map((cell, j) => (
                <div key={j} className="border-b border-r border-line px-3 py-[7px] last:border-r-0">
                  {cell}
                </div>
              ))}
            </div>
          ))}
        </div>
        <button
          onClick={() => downloadTextFile('contoh_forecastiq.csv', EXAMPLE_CSV)}
          className="mt-3 inline-flex items-center gap-1.5 text-xs text-brand hover:underline"
        >
          <Download className="size-3.5" />
          Download contoh file CSV
        </button>
      </div>
    </>
  )
}
