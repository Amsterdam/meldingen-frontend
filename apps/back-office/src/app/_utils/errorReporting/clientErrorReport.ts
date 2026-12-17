/**
 * The shape of an error report the browser sends to `/api/error-report`.
 * Shared by `reportClientError` (browser) and the Route Handler (server), without importing zod,
 * so the browser bundle stays small.
 */

export const CLIENT_ERROR_REPORT_PATH = '/api/error-report'

export const CLIENT_ERROR_SOURCES = ['call-site', 'error-boundary', 'global-error', 'global-handler'] as const

export type ClientErrorSource = (typeof CLIENT_ERROR_SOURCES)[number]

export const CLIENT_ERROR_SEVERITIES = ['ERROR', 'WARN'] as const

export type ClientErrorSeverity = (typeof CLIENT_ERROR_SEVERITIES)[number]

export type ClientErrorReport = {
  digest?: string
  errorMessage?: string
  errorType?: string
  message: string
  pathname: string
  severity: ClientErrorSeverity
  source: ClientErrorSource
  stack?: string
}
