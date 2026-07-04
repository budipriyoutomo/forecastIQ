// ─────────────────────────────────────────────────────────────────────────────
// MOCK forecasting engine.
//
// This is a stand-in for the real Python backend (AGENT.md Section 5:
// forecast_service.py + Registry/Factory engines + MASE backtesting). It runs a
// single robust trend + additive-weekly-seasonality model in the browser and
// derives an "auto model selection" label from lightweight demand classification
// (ADI / CV² → Syntetos-Boylan quadrant). When the FastAPI service exists this
// whole file is deleted and the api client points at NEXT_PUBLIC_API_URL instead.
// ─────────────────────────────────────────────────────────────────────────────

import type {
  DatasetSummary,
  DemandPattern,
  ForecastMethod,
  ForecastMetrics,
  ForecastPoint,
  Frequency,
  HistoricalPoint,
  SelectionSummary,
  TrendDirection,
} from '@/types/Forecast'

const DAY_MS = 24 * 60 * 60 * 1000

// ── CSV parsing ──────────────────────────────────────────────────────────────

function splitCsvLine(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        cur += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',' || ch === ';' || ch === '\t') {
      out.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur.trim())
  return out
}

export function parseDate(raw: string): Date | null {
  const s = raw.trim()
  if (!s) return null
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
    return isNaN(d.getTime()) ? null : d
  }
  const parts = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(s)
  if (parts) {
    const a = Number(parts[1])
    const b = Number(parts[2])
    let y = Number(parts[3])
    if (y < 100) y += 2000
    let day = a
    let month = b
    if (a <= 12 && b > 12) {
      month = a
      day = b
    }
    const d = new Date(y, month - 1, day)
    return isNaN(d.getTime()) ? null : d
  }
  return null
}

export function parseNumeric(raw: string): number | null {
  const s = raw.trim()
  if (!s) return null
  let cleaned = s.replace(/[^\d.,-]/g, '')
  const lastComma = cleaned.lastIndexOf(',')
  const lastDot = cleaned.lastIndexOf('.')
  if (lastComma > lastDot) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.')
  } else {
    cleaned = cleaned.replace(/,/g, '')
  }
  const n = Number(cleaned)
  return isNaN(n) ? null : n
}

function median(nums: number[]): number {
  if (!nums.length) return 0
  const sorted = [...nums].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function frequencyFromGapDays(gapDays: number): Frequency {
  if (gapDays <= 0) return 'Tidak beraturan'
  if (gapDays <= 1.5) return 'Harian'
  if (gapDays <= 10) return 'Mingguan'
  if (gapDays <= 45) return 'Bulanan'
  return 'Tidak beraturan'
}

interface ParsedCsv {
  columns: string[]
  rows: Record<string, string>[]
}

function parseCsvRaw(content: string): ParsedCsv {
  const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (lines.length < 2) return { columns: [], rows: [] }
  const columns = splitCsvLine(lines[0])
  const rows = lines.slice(1).map((line) => {
    const cells = splitCsvLine(line)
    const row: Record<string, string> = {}
    columns.forEach((col, i) => {
      row[col] = cells[i] ?? ''
    })
    return row
  })
  return { columns, rows }
}

/** Validate + summarise an uploaded CSV. Throws 'INVALID_CSV' / 'INSUFFICIENT' sentinels. */
export function summariseCsv(content: string): DatasetSummary {
  const { columns, rows } = parseCsvRaw(content)
  if (columns.length < 2 || rows.length === 0) {
    throw new Error('INVALID_CSV')
  }

  const sample = rows.slice(0, Math.min(rows.length, 50))
  const dateCandidates: string[] = []
  const valueCandidates: string[] = []
  for (const col of columns) {
    let dateHits = 0
    let numHits = 0
    let nonEmpty = 0
    for (const r of sample) {
      const v = r[col]
      if (!v || !v.trim()) continue
      nonEmpty++
      if (parseDate(v)) dateHits++
      if (parseNumeric(v) !== null) numHits++
    }
    if (nonEmpty === 0) continue
    if (dateHits / nonEmpty >= 0.7) dateCandidates.push(col)
    else if (numHits / nonEmpty >= 0.7) valueCandidates.push(col)
  }

  const suggestedDateColumn =
    dateCandidates.find((c) => /tanggal|date|tgl|waktu|time|day/i.test(c)) ??
    dateCandidates[0] ??
    columns[0]
  const suggestedValueColumn =
    valueCandidates.find((c) =>
      /jual|sales|revenue|nilai|value|jumlah|qty|amount|total|stok|traffic|pengunjung/i.test(
        c
      )
    ) ??
    valueCandidates[0] ??
    columns[1]

  let missingValues = 0
  for (const r of rows) {
    const v = r[suggestedValueColumn]
    if (!v || !v.trim() || parseNumeric(v) === null) missingValues++
  }

  const dates = rows
    .map((r) => parseDate(r[suggestedDateColumn]))
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime())
  const gaps: number[] = []
  for (let i = 1; i < dates.length; i++) {
    gaps.push((dates[i].getTime() - dates[i - 1].getTime()) / DAY_MS)
  }

  return {
    columns,
    totalRows: rows.length,
    missingValues,
    frequency: frequencyFromGapDays(median(gaps)),
    suggestedDateColumn,
    suggestedValueColumn,
  }
}

// ── Series building + fitting ────────────────────────────────────────────────

interface Series {
  dates: Date[]
  values: number[]
  gapDays: number
}

function buildSeries(
  content: string,
  dateColumn: string,
  valueColumn: string
): Series {
  const { rows } = parseCsvRaw(content)
  const pairs: { date: Date; value: number | null }[] = []
  for (const r of rows) {
    const d = parseDate(r[dateColumn])
    if (!d) continue
    pairs.push({ date: d, value: parseNumeric(r[valueColumn]) })
  }
  pairs.sort((a, b) => a.date.getTime() - b.date.getTime())

  const values = pairs.map((p) => p.value)
  for (let i = 0; i < values.length; i++) {
    if (values[i] === null) {
      let prev = i - 1
      while (prev >= 0 && values[prev] === null) prev--
      let next = i + 1
      while (next < values.length && values[next] === null) next++
      const prevVal = prev >= 0 ? (values[prev] as number) : null
      const nextVal = next < values.length ? (values[next] as number) : null
      if (prevVal !== null && nextVal !== null) {
        values[i] = prevVal + ((nextVal - prevVal) * (i - prev)) / (next - prev)
      } else {
        values[i] = prevVal ?? nextVal ?? 0
      }
    }
  }

  const dates = pairs.map((p) => p.date)
  const gaps: number[] = []
  for (let i = 1; i < dates.length; i++) {
    gaps.push((dates[i].getTime() - dates[i - 1].getTime()) / DAY_MS)
  }
  const gapDays = Math.max(1, Math.round(median(gaps)) || 1)
  return { dates, values: values as number[], gapDays }
}

function linearFit(y: number[]): { slope: number; intercept: number } {
  const n = y.length
  if (n === 0) return { slope: 0, intercept: 0 }
  let sx = 0
  let sy = 0
  let sxx = 0
  let sxy = 0
  for (let i = 0; i < n; i++) {
    sx += i
    sy += y[i]
    sxx += i * i
    sxy += i * y[i]
  }
  const denom = n * sxx - sx * sx
  const slope = denom === 0 ? 0 : (n * sxy - sx * sy) / denom
  const intercept = (sy - slope * sx) / n
  return { slope, intercept }
}

function std(nums: number[]): number {
  if (nums.length < 2) return 0
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length
  const variance =
    nums.reduce((a, b) => a + (b - mean) * (b - mean), 0) / nums.length
  return Math.sqrt(variance)
}

/** ADI + CV² → Syntetos-Boylan quadrant (AGENT.md Section 5, step 1). */
function classifyDemand(values: number[]): DemandPattern {
  const nonZeroGaps: number[] = []
  let gap = 0
  let nonZeroCount = 0
  for (const v of values) {
    gap++
    if (v > 0) {
      nonZeroGaps.push(gap)
      gap = 0
      nonZeroCount++
    }
  }
  const adi = nonZeroGaps.length
    ? nonZeroGaps.reduce((a, b) => a + b, 0) / nonZeroGaps.length
    : values.length
  const nonZeroValues = values.filter((v) => v > 0)
  const mean = nonZeroValues.length
    ? nonZeroValues.reduce((a, b) => a + b, 0) / nonZeroValues.length
    : 0
  const cv = mean > 0 ? std(nonZeroValues) / mean : 0
  const cv2 = cv * cv

  const intermittent = adi >= 1.32
  const erratic = cv2 >= 0.49
  if (!intermittent && !erratic) return 'smooth'
  if (!intermittent && erratic) return 'erratic'
  if (intermittent && !erratic) return 'intermittent'
  return 'lumpy'
}

function methodForPattern(
  pattern: DemandPattern,
  seasonalStrength: number,
  isDaily: boolean
): ForecastMethod {
  if (isDaily && seasonalStrength > 0.12) return 'Prophet'
  if (pattern === 'smooth') return 'ETS'
  if (pattern === 'erratic') return 'ARIMA'
  return 'LightGBM' // intermittent / lumpy
}

function methodReason(method: ForecastMethod): string {
  switch (method) {
    case 'Prophet':
      return 'karena sangat efektif untuk data dengan pola musiman (seasonality) yang jelas'
    case 'ETS':
      return 'karena optimal untuk data yang halus (smooth) dengan tren stabil'
    case 'ARIMA':
      return 'karena andal untuk data yang fluktuatif dengan autokorelasi antar periode'
    case 'LightGBM':
      return 'karena tangguh menghadapi permintaan yang intermiten dan pola non-linear'
  }
}

const idFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })
const idFmtDow = new Intl.DateTimeFormat('id-ID', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`
}

export interface EngineOutput {
  method: ForecastMethod
  selection: SelectionSummary
  frequency: Frequency
  seasonality: boolean
  trendDirection: TrendDirection
  historical: HistoricalPoint[]
  forecast: ForecastPoint[]
  metrics: ForecastMetrics
  explanation: string
}

export interface EngineInput {
  content: string
  dateColumn: string
  valueColumn: string
  horizon: number
  frequency: Frequency
}

/** Run the full pipeline and return everything a ForecastRun needs. */
export function runEngine(input: EngineInput): EngineOutput {
  const { content, dateColumn, valueColumn, horizon, frequency } = input
  const series = buildSeries(content, dateColumn, valueColumn)
  const y = series.values
  const n = y.length
  if (n < 5) throw new Error('INSUFFICIENT')
  const isDaily = series.gapDays === 1

  const { slope, intercept } = linearFit(y)
  const yMean = y.reduce((a, b) => a + b, 0) / n

  const period = 7
  const seasonal = new Array(period).fill(0)
  if (isDaily && n >= period * 2) {
    const buckets: number[][] = Array.from({ length: period }, () => [])
    for (let i = 0; i < n; i++) {
      buckets[i % period].push(y[i] - (slope * i + intercept))
    }
    for (let p = 0; p < period; p++) {
      const b = buckets[p]
      seasonal[p] = b.length ? b.reduce((a, c) => a + c, 0) / b.length : 0
    }
    const avg = seasonal.reduce((a, b) => a + b, 0) / period
    for (let p = 0; p < period; p++) seasonal[p] -= avg
  }

  const residuals: number[] = []
  let apeSum = 0
  let apeCount = 0
  for (let i = 0; i < n; i++) {
    const fit = slope * i + intercept + (isDaily ? seasonal[i % period] : 0)
    residuals.push(y[i] - fit)
    if (Math.abs(y[i]) > 1e-9) {
      apeSum += Math.abs((y[i] - fit) / y[i])
      apeCount++
    }
  }
  const sigma = std(residuals)
  const mape = apeCount ? (apeSum / apeCount) * 100 : 0

  const seasonalStrength = yMean ? std(seasonal) / Math.abs(yMean) : 0
  const pattern = classifyDemand(y)
  const method = methodForPattern(pattern, seasonalStrength, isDaily)
  // A simple composite "confidence" score, higher = better fit (mirrors weighted scoring output).
  const score = Number(Math.max(0, Math.min(1, 1 - mape / 100)).toFixed(2))

  const lastDate = series.dates[n - 1] ?? new Date()
  const z = 1.28
  const forecast: ForecastPoint[] = []
  for (let h = 1; h <= horizon; h++) {
    const idx = n - 1 + h
    let yhat = slope * idx + intercept + (isDaily ? seasonal[idx % period] : 0)
    if (yhat < 0) yhat = 0
    const d = new Date(lastDate.getTime() + h * series.gapDays * DAY_MS)
    const margin = z * sigma
    forecast.push({
      date: isoDate(d),
      label: idFmtDow.format(d),
      value: Math.round(yhat),
      lower: Math.max(0, Math.round(yhat - margin)),
      upper: Math.round(yhat + margin),
    })
  }

  const histWindow = Math.min(n, Math.max(20, horizon))
  const historical: HistoricalPoint[] = []
  for (let i = n - histWindow; i < n; i++) {
    if (i < 0) continue
    const d = series.dates[i]
    historical.push({ date: isoDate(d), label: idFmt.format(d), value: Math.round(y[i]) })
  }

  const fvals = forecast.map((f) => f.value)
  const avgPerDay = fvals.reduce((a, b) => a + b, 0) / fvals.length
  const lastPeriod = y.slice(Math.max(0, n - horizon))
  const lastPeriodAvg = lastPeriod.reduce((a, b) => a + b, 0) / lastPeriod.length
  const changePct =
    lastPeriodAvg > 0 ? ((avgPerDay - lastPeriodAvg) / lastPeriodAvg) * 100 : 0

  let hi = forecast[0]
  let lo = forecast[0]
  for (const f of forecast) {
    if (f.value > hi.value) hi = f
    if (f.value < lo.value) lo = f
  }

  const metrics: ForecastMetrics = {
    avgPerDay: Math.round(avgPerDay),
    changePct: Number(changePct.toFixed(1)),
    highest: { value: hi.value, label: hi.label },
    lowest: { value: lo.value, label: lo.label },
    mape: Number(mape.toFixed(1)),
  }

  const trendDirection: TrendDirection =
    changePct > 2 ? 'naik' : changePct < -2 ? 'turun' : 'stabil'
  const seasonality = seasonalStrength > 0.08 && isDaily

  return {
    method,
    selection: { demandPattern: pattern, chosenMethod: method, score },
    frequency,
    seasonality,
    trendDirection,
    historical,
    forecast,
    metrics,
    explanation: buildExplanation({
      seasonality,
      trendDirection,
      changePct: metrics.changePct,
      method,
      horizon,
    }),
  }
}

function buildExplanation(args: {
  seasonality: boolean
  trendDirection: TrendDirection
  changePct: number
  method: ForecastMethod
  horizon: number
}): string {
  const { seasonality, trendDirection, changePct, method, horizon } = args
  const parts: string[] = []
  parts.push(
    seasonality
      ? 'Data kamu memiliki **pola musiman mingguan yang jelas** — nilai cenderung berulang mengikuti hari dalam seminggu.'
      : 'Data kamu tidak menunjukkan pola musiman yang kuat, sehingga prediksi lebih mengikuti tren keseluruhan.'
  )
  parts.push(`Sistem memilih metode **${method}** ${methodReason(method)}.`)
  const absPct = Math.abs(changePct)
  if (trendDirection === 'naik') {
    parts.push(
      `Prediksi menunjukkan tren **naik sekitar ${absPct}%** dalam ${horizon} periode ke depan.`
    )
  } else if (trendDirection === 'turun') {
    parts.push(
      `Prediksi menunjukkan tren **turun sekitar ${absPct}%** dalam ${horizon} periode ke depan.`
    )
  } else {
    parts.push(
      `Prediksi menunjukkan nilai yang **relatif stabil** dalam ${horizon} periode ke depan.`
    )
  }
  return parts.join(' ')
}

/** Build a downloadable CSV from forecast points. */
export function forecastToCsv(points: ForecastPoint[], valueColumn: string): string {
  const header = ['tanggal', `${valueColumn}_prediksi`, 'batas_bawah', 'batas_atas']
  const lines = [header.join(',')]
  for (const p of points) lines.push([p.date, p.value, p.lower, p.upper].join(','))
  return lines.join('\n')
}
