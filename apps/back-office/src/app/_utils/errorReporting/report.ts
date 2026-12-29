import { logs, SeverityNumber } from '@opentelemetry/api-logs'

import type { AllowedAttribute } from '@meldingen/telemetry'

/**
 * Helpers to send a single OpenTelemetry log record to the OTel collector.
 *
 * Server-side only (server actions, route handlers, server components): the LoggerProvider
 * is registered in `src/instrumentation.ts`, which only runs on the server.
 * Without a registered provider the logger is a no-op, so calling these never throws.
 */

export type ReportSeverity = 'DEBUG' | 'ERROR' | 'FATAL' | 'INFO' | 'TRACE' | 'WARN'

const LOGGER_NAME = 'melding-back-office'

// Limited to the telemetry allowlist, because any other attribute is masked before it is sent
type ReportAttributes = Partial<Record<AllowedAttribute, boolean | number | string>>

type ReportOptions = {
  attributes?: ReportAttributes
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
const getExceptionAttributes = (error: unknown): ReportAttributes => {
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

export const reportError = (error: unknown, { attributes, message, severity }: ReportOptions) => {
  report({
    attributes: { ...attributes, ...getExceptionAttributes(error) },
    message,
    severity,
  })
}
