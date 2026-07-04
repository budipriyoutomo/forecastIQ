// ─────────────────────────────────────────────────────────────────────────────
// MOCK backend. Implements the endpoints the real FastAPI service (AGENT.md) will
// expose, returning the standard { success, data } / { success, error } envelope.
// State is in-memory (module singleton). Swapped out entirely once the backend
// exists — the api client just stops routing here.
// ─────────────────────────────────────────────────────────────────────────────

import type { ApiResponse, ApiErrorCode } from '@/types/ApiResponse'
import type { AuthResult } from '@/types/Auth'
import type {
  ForecastRun,
  ForecastStatus,
  ForecastMethod,
  UploadRequest,
  UploadSession,
  GenerateForecastRequest,
} from '@/types/Forecast'
import { runEngine, summariseCsv } from '@/lib/mock/forecastEngine'

let idSeq = 0
const nextId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${++idSeq}`

const sessions = new Map<string, UploadSession & { content: string }>()
const runs = new Map<string, ForecastRun>()

function ok<T>(data: T, message?: string): ApiResponse<T> {
  return { success: true, data, message }
}
function fail(code: ApiErrorCode, message: string): ApiResponse<never> {
  return { success: false, error: { code, message } }
}

// ── Seed history ─────────────────────────────────────────────────────────────

function pseudoRandom(seed: number): () => number {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function buildSampleCsv(o: {
  days: number
  base: number
  trendPerDay: number
  weekendLift: number
  noise: number
  seed: number
  endDate: Date
}): string {
  const rnd = pseudoRandom(o.seed)
  const rows = ['tanggal,nilai']
  for (let i = o.days - 1; i >= 0; i--) {
    const d = new Date(o.endDate.getTime() - i * 86400000)
    const dow = d.getDay()
    const weekend = dow === 0 || dow === 6 ? o.weekendLift : 0
    const value =
      o.base + o.trendPerDay * (o.days - 1 - i) + weekend + (rnd() - 0.5) * 2 * o.noise
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`
    rows.push(`${iso},${Math.max(0, Math.round(value))}`)
  }
  return rows.join('\n')
}

function buildSeed(o: {
  id: string
  fileName: string
  createdAt: string
  method: ForecastMethod
  horizon: number
  status: ForecastStatus
  csv: Parameters<typeof buildSampleCsv>[0]
}): ForecastRun {
  const content = buildSampleCsv(o.csv)
  const summary = summariseCsv(content)
  const out = runEngine({
    content,
    dateColumn: summary.suggestedDateColumn,
    valueColumn: summary.suggestedValueColumn,
    horizon: o.horizon,
    frequency: summary.frequency,
  })
  return {
    ...out,
    id: o.id,
    fileName: o.fileName,
    createdAt: o.createdAt,
    horizon: o.horizon,
    dateColumn: summary.suggestedDateColumn,
    valueColumn: summary.suggestedValueColumn,
    method: o.method,
    selection: { ...out.selection, chosenMethod: o.method },
    status: o.status,
  }
}

function seed() {
  if (runs.size) return
  const seeds = [
    buildSeed({
      id: 'seed-penjualan',
      fileName: 'penjualan_2024.csv',
      createdAt: '2026-06-23T09:00:00.000Z',
      method: 'Prophet',
      horizon: 30,
      status: 'Selesai',
      csv: { days: 180, base: 1500, trendPerDay: 1.6, weekendLift: 320, noise: 90, seed: 7, endDate: new Date('2026-06-22') },
    }),
    buildSeed({
      id: 'seed-stok',
      fileName: 'stok_barang_q2.csv',
      createdAt: '2026-06-20T09:00:00.000Z',
      method: 'ARIMA',
      horizon: 90,
      status: 'Selesai',
      csv: { days: 240, base: 820, trendPerDay: -0.4, weekendLift: 0, noise: 70, seed: 21, endDate: new Date('2026-06-19') },
    }),
    buildSeed({
      id: 'seed-traffic',
      fileName: 'traffic_website.csv',
      createdAt: '2026-06-18T09:00:00.000Z',
      method: 'ETS',
      horizon: 7,
      status: 'Proses',
      csv: { days: 120, base: 4200, trendPerDay: 6, weekendLift: -600, noise: 200, seed: 42, endDate: new Date('2026-06-17') },
    }),
    buildSeed({
      id: 'seed-revenue',
      fileName: 'revenue_toko.csv',
      createdAt: '2026-06-15T09:00:00.000Z',
      method: 'Prophet',
      horizon: 30,
      status: 'Selesai',
      csv: { days: 200, base: 9800, trendPerDay: 12, weekendLift: 1800, noise: 400, seed: 99, endDate: new Date('2026-06-14') },
    }),
  ]
  for (const s of seeds) runs.set(s.id, s)
}
seed()

// ── Endpoint handlers ────────────────────────────────────────────────────────

function login(body: { email?: string; password?: string }): ApiResponse<AuthResult> {
  if (!body.email || !body.password) {
    return fail('AUTH_INVALID_CREDENTIALS', 'Email dan password wajib diisi.')
  }
  const name = body.email.split('@')[0] || 'Budi'
  return ok({
    token: nextId('tok'),
    user: {
      id: 'u-1',
      email: body.email,
      name: name.charAt(0).toUpperCase() + name.slice(1),
      plan: 'Pro',
    },
  })
}

function uploadCsv(body: UploadRequest): ApiResponse<UploadSession> {
  let summary
  try {
    summary = summariseCsv(body.content)
  } catch {
    return fail('INVALID_CSV_FORMAT', 'Format CSV tidak valid. Pastikan ada kolom tanggal dan nilai.')
  }
  if (summary.totalRows < 10) {
    return fail('INSUFFICIENT_DATA', 'Data historis terlalu sedikit. Minimal 10 baris.')
  }
  const id = nextId('sess')
  const session: UploadSession & { content: string } = {
    id,
    fileName: body.fileName,
    fileSize: body.fileSize,
    rowCount: summary.totalRows,
    columnCount: summary.columns.length,
    dataset: summary,
    createdAt: new Date().toISOString(),
    content: body.content,
  }
  sessions.set(id, session)
  const { content, ...pub } = session
  void content
  return ok(pub)
}

function getSession(id: string): ApiResponse<UploadSession> {
  const s = sessions.get(id)
  if (!s) return fail('SESSION_NOT_FOUND', 'Sesi upload tidak ditemukan atau sudah kedaluwarsa.')
  const { content, ...pub } = s
  void content
  return ok(pub)
}

function generateForecast(body: GenerateForecastRequest): ApiResponse<ForecastRun> {
  const s = sessions.get(body.sessionId)
  if (!s) return fail('SESSION_NOT_FOUND', 'Sesi upload tidak ditemukan.')
  let out
  try {
    out = runEngine({
      content: s.content,
      dateColumn: body.dateColumn,
      valueColumn: body.valueColumn,
      horizon: body.horizon,
      frequency: s.dataset.frequency,
    })
  } catch (e) {
    if (e instanceof Error && e.message === 'INSUFFICIENT') {
      return fail('INSUFFICIENT_DATA', 'Data tidak cukup untuk menjalankan forecast.')
    }
    return fail('FORECAST_GENERATION_FAILED', 'Gagal menghasilkan forecast.')
  }
  const run: ForecastRun = {
    ...out,
    id: nextId('run'),
    fileName: s.fileName,
    createdAt: new Date().toISOString(),
    horizon: body.horizon,
    dateColumn: body.dateColumn,
    valueColumn: body.valueColumn,
    status: 'Selesai',
  }
  runs.set(run.id, run)
  return ok(run)
}

function listForecasts(): ApiResponse<ForecastRun[]> {
  const all = [...runs.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
  return ok(all)
}

function getForecast(id: string): ApiResponse<ForecastRun> {
  const r = runs.get(id)
  if (!r) return fail('DATASET_NOT_FOUND', 'Hasil forecast tidak ditemukan.')
  return ok(r)
}

// ── Router ───────────────────────────────────────────────────────────────────

export interface MockRequest {
  method: string
  path: string
  body?: unknown
}

/** Simulate a network round-trip against the in-memory backend. */
export async function handleMockRequest<T>(req: MockRequest): Promise<ApiResponse<T>> {
  // small artificial latency so loading states are visible
  await new Promise((r) => setTimeout(r, 350))
  const { method, path, body } = req

  if (method === 'POST' && path === '/auth/login') {
    return login(body as { email?: string; password?: string }) as ApiResponse<T>
  }
  if (method === 'POST' && path === '/auth/register') {
    return login(body as { email?: string; password?: string }) as ApiResponse<T>
  }
  if (method === 'POST' && path === '/sessions/upload') {
    return uploadCsv(body as UploadRequest) as ApiResponse<T>
  }
  const sessionMatch = /^\/sessions\/([^/]+)$/.exec(path)
  if (method === 'GET' && sessionMatch) {
    return getSession(sessionMatch[1]) as ApiResponse<T>
  }
  if (method === 'POST' && path === '/forecasts') {
    return generateForecast(body as GenerateForecastRequest) as ApiResponse<T>
  }
  if (method === 'GET' && path === '/forecasts') {
    return listForecasts() as ApiResponse<T>
  }
  const runMatch = /^\/forecasts\/([^/]+)$/.exec(path)
  if (method === 'GET' && runMatch) {
    return getForecast(runMatch[1]) as ApiResponse<T>
  }

  return fail('DATASET_NOT_FOUND', `No mock handler for ${method} ${path}`) as ApiResponse<T>
}
