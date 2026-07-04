'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { forecastService } from '@/lib/forecastService'
import type {
  GenerateForecastRequest,
  UploadRequest,
} from '@/types/Forecast'

export const forecastKeys = {
  all: ['forecasts'] as const,
  detail: (id: string) => ['forecasts', id] as const,
  session: (id: string) => ['sessions', id] as const,
}

/** Upload + validate a CSV → returns an UploadSession. */
export function useUploadCsv() {
  return useMutation({
    mutationFn: (body: UploadRequest) => forecastService.uploadCsv(body),
  })
}

/** Fetch a previously-created upload session. */
export function useSession(sessionId: string | null) {
  return useQuery({
    queryKey: forecastKeys.session(sessionId ?? 'none'),
    queryFn: () => forecastService.getSession(sessionId as string),
    enabled: !!sessionId,
  })
}

/** Run a forecast → returns a ForecastRun, and refresh the history list. */
export function useGenerateForecast() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: GenerateForecastRequest) =>
      forecastService.generateForecast(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: forecastKeys.all })
    },
  })
}

/** History list of all forecast runs. */
export function useForecasts() {
  return useQuery({
    queryKey: forecastKeys.all,
    queryFn: () => forecastService.listForecasts(),
  })
}

/** A single forecast run by id. */
export function useForecast(id: string | null) {
  return useQuery({
    queryKey: forecastKeys.detail(id ?? 'none'),
    queryFn: () => forecastService.getForecast(id as string),
    enabled: !!id,
  })
}
