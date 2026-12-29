import type { LogRecordProcessor } from '@opentelemetry/sdk-logs'

import { maskAttributes, maskUrlQueries, REDACTED } from './maskTelemetry'

/** Masks every log record with the telemetry allowlist. Register it before the processors that export records. */
export const createMaskingLogRecordProcessor = (): LogRecordProcessor => ({
  forceFlush: async () => {},
  onEmit: (logRecord) => {
    logRecord.setBody(typeof logRecord.body === 'string' ? maskUrlQueries(logRecord.body) : REDACTED)
    logRecord.setAttributes(maskAttributes(logRecord.attributes))
  },
  shutdown: async () => {},
})
