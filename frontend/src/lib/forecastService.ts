// Service layer — typed wrappers over the api client for the forecast domain.
// Components/hooks call these, never `api` or fetch directly.

import { api } from '@/lib/api'
import type {
  ForecastRun,
  GenerateForecastRequest,
  UploadRequest,
  UploadSession,
} from '@/types/Forecast'

export const forecastService = {
  uploadCsv: (body: UploadRequest) =>
    api.post<UploadSession>('/sessions/upload', body),

  getSession: (sessionId: string) =>
    api.get<UploadSession>(`/sessions/${sessionId}`),

  generateForecast: (body: GenerateForecastRequest) =>
    api.post<ForecastRun>('/forecasts', body),

  listForecasts: () => api.get<ForecastRun[]>('/forecasts'),

  getForecast: (id: string) => api.get<ForecastRun>(`/forecasts/${id}`),
}
