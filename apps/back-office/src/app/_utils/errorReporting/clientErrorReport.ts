// Shared by browser and server. Does not import zod, to keep the browser bundle small

export const CLIENT_ERROR_REPORT_PATH = '/api/error-report'

export const CLIENT_ERROR_SOURCES = ['call-site', 'error-boundary', 'global-handler'] as const

export type ClientErrorSource = (typeof CLIENT_ERROR_SOURCES)[number]

export const CLIENT_ERROR_SEVERITIES = ['ERROR', 'WARN'] as const

export type ClientErrorSeverity = (typeof CLIENT_ERROR_SEVERITIES)[number]

export type ClientErrorReport = {
  errorMessage?: string
  errorType?: string
  message: string
  pathname: string
  severity: ClientErrorSeverity
  source: ClientErrorSource
  stack?: string
}
