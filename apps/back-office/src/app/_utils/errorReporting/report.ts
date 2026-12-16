import type { LogAttributes } from '@opentelemetry/api-logs'

import { logs, SeverityNumber } from '@opentelemetry/api-logs'

/**
 * Helpers to send a single OpenTelemetry log record to the OTel collector.
 *
 * Server-side only (server actions, route handlers, server components): the LoggerProvider
 * is registered in `src/instrumentation.ts`, which only runs on the server.
 * Without a registered provider the logger is a no-op, so calling these never throws.
 */

export type ReportSeverity = 'DEBUG' | 'ERROR' | 'FATAL' | 'INFO' | 'TRACE' | 'WARN'

const LOGGER_NAME = 'melding-back-office'

type ReportOptions = {
  attributes?: LogAttributes
  message: string
  severity?: ReportSeverity
}

export const report = ({ attributes, message, severity = 'ERROR' }: ReportOptions) => {
  logs.getLogger(LOGGER_NAME).emit({
    attributes,
    body: message,
    severityNumber: SeverityNumber[severity],
    severityText: severity,
  })
}

// Attribute names follow the OpenTelemetry semantic conventions for exceptions
const getExceptionAttributes = (error: unknown): LogAttributes => {
  if (error instanceof Error) {
    return {
      'exception.message': error.message,
      'exception.stacktrace': error.stack,
      'exception.type': error.name,
    }
  }

  try {
    return { 'exception.message': String(error) }
  } catch {
    return { 'exception.message': 'Thrown value could not be converted to a string' }
  }
}

type ReportErrorOptions = Partial<ReportOptions>

export const reportError = (error: unknown, { attributes, message, severity }: ReportErrorOptions = {}) => {
  const exceptionAttributes = getExceptionAttributes(error)

  report({
    attributes: { ...attributes, ...exceptionAttributes },
    message: message ?? String(exceptionAttributes['exception.message']),
    severity,
  })
}
