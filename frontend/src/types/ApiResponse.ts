// Standard API envelope — mirrors AGENT.md Section 4.
// Every backend endpoint returns one of these shapes.

export interface ApiSuccess<T> {
  success: true
  data: T
  message?: string
}

export interface ApiError {
  success: false
  error: {
    code: ApiErrorCode
    message: string
  }
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError

/** Valid error codes (AGENT.md Section 4) — use the constant, not a free string. */
export type ApiErrorCode =
  | 'AUTH_INVALID_CREDENTIALS'
  | 'AUTH_EMAIL_NOT_VERIFIED'
  | 'AUTH_TOKEN_EXPIRED'
  | 'PROJECT_NOT_FOUND'
  | 'DATASET_NOT_FOUND'
  | 'SESSION_NOT_FOUND'
  | 'SESSION_EXPIRED'
  | 'INVALID_CSV_FORMAT'
  | 'INSUFFICIENT_DATA'
  | 'MODEL_SELECTION_FAILED'
  | 'FORECAST_GENERATION_FAILED'
  | 'BACKTEST_FAILED'
  | 'OVERRIDE_REASON_REQUIRED'
  | 'STORAGE_UPLOAD_FAILED'
  | 'RATE_LIMIT_EXCEEDED'

/** Thrown by the api client when a response has success:false. */
export class ApiRequestError extends Error {
  code: ApiErrorCode
  constructor(code: ApiErrorCode, message: string) {
    super(message)
    this.name = 'ApiRequestError'
    this.code = code
  }
}
