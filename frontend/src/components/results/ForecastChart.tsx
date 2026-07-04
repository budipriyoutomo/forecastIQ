'use client'

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ForecastPoint, HistoricalPoint } from '@/types/Forecast'
import { formatNumber } from '@/lib/utils'

interface ForecastChartProps {
  historical: HistoricalPoint[]
  forecast: ForecastPoint[]
}

interface Row {
  label: string
  hist: number | null
  pred: number | null
  band: [number, number] | null
}

export function ForecastChart({ historical, forecast }: ForecastChartProps) {
  const rows: Row[] = historical.map((h) => ({
    label: h.label,
    hist: h.value,
    pred: null,
    band: null,
  }))

  // Connect the dashed prediction line + band to the last historical point.
  const last = historical[historical.length - 1]
  if (last && rows.length) {
    rows[rows.length - 1].pred = last.value
    rows[rows.length - 1].band = [last.value, last.value]
  }

  for (const f of forecast) {
    rows.push({ label: f.label, hist: null, pred: f.value, band: [f.lower, f.upper] })
  }

  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 6, right: 6, left: -10, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="rgba(0,0,0,0.05)" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={28}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            tickLine={false}
            axisLine={false}
            width={48}
            tickFormatter={(v: number) => formatNumber(v)}
          />
          <Tooltip
            formatter={(value: number | number[]) =>
              Array.isArray(value)
                ? `${formatNumber(value[0])} – ${formatNumber(value[1])}`
                : formatNumber(value)
            }
            contentStyle={{
              borderRadius: 8,
              border: '1px solid #e5e7eb',
              fontSize: 12,
              boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
            }}
          />
          <Area
            dataKey="band"
            stroke="none"
            fill="#c7d2fe"
            fillOpacity={0.35}
            isAnimationActive={false}
            connectNulls
            name="Confidence interval"
          />
          <Line
            dataKey="hist"
            stroke="#4f46e5"
            strokeWidth={2}
            dot={false}
            connectNulls
            isAnimationActive={false}
            name="Historis"
          />
          <Line
            dataKey="pred"
            stroke="#818cf8"
            strokeWidth={2}
            strokeDasharray="5 4"
            dot={false}
            connectNulls
            isAnimationActive={false}
            name="Prediksi"
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
