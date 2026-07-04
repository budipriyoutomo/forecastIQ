// ─────────────────────────────────────────────────────────────────────────────
// ForecastIQ frontend domain types.
//
// These mirror the shapes the backend (per AGENT.md) will return. Today they are
// served by the local mock backend (src/lib/mock), but nothing in the UI knows
// that — it only talks to the api client / forecastService.
// ─────────────────────────────────────────────────────────────────────────────

export type Frequency = 'Harian' | 'Mingguan' | 'Bulanan' | 'Tidak beraturan'

export type ForecastMethod = 'Prophet' | 'ARIMA' | 'ETS' | 'LightGBM'

export type ForecastStatus = 'Selesai' | 'Proses' | 'Gagal'

export type TrendDirection = 'naik' | 'turun' | 'stabil'

/** Syntetos-Boylan demand quadrant (AGENT.md Section 5). */
export type DemandPattern = 'smooth' | 'erratic' | 'intermittent' | 'lumpy'

/** Summary the backend returns after validating an uploaded CSV. */
export interface DatasetSummary {
  columns: string[]
  totalRows: number
  missingValues: number
  frequency: Frequency
  suggestedDateColumn: string
  suggestedValueColumn: string
}

/** An upload session — created when a CSV is validated, before a forecast runs. */
export interface UploadSession {
  id: string
  fileName: string
  fileSize: number
  rowCount: number
  columnCount: number
  dataset: DatasetSummary
  createdAt: string
}

export interface HistoricalPoint {
  date: string
  label: string
  value: number
}

export interface ForecastPoint {
  date: string
  label: string
  value: number
  lower: number
  upper: number
}

export interface ForecastMetrics {
  avgPerDay: number
  changePct: number
  highest: { value: number; label: string }
  lowest: { value: number; label: string }
  mape: number
}

/** How the auto-selection engine scored the winning method (AGENT.md Section 5). */
export interface SelectionSummary {
  demandPattern: DemandPattern
  chosenMethod: ForecastMethod
  score: number
}

/** A completed forecast run. */
export interface ForecastRun {
  id: string
  fileName: string
  createdAt: string
  method: ForecastMethod
  horizon: number
  status: ForecastStatus
  dateColumn: string
  valueColumn: string
  frequency: Frequency
  seasonality: boolean
  trendDirection: TrendDirection
  selection: SelectionSummary
  historical: HistoricalPoint[]
  forecast: ForecastPoint[]
  metrics: ForecastMetrics
  explanation: string
}

// ── Request payloads ─────────────────────────────────────────────────────────

export interface UploadRequest {
  fileName: string
  fileSize: number
  content: string
}

export interface GenerateForecastRequest {
  sessionId: string
  dateColumn: string
  valueColumn: string
  horizon: number
}
