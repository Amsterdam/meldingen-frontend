import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-proto'
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { registerOTel } from '@vercel/otel'

import { createTokenRedactingSpanProcessor } from '@meldingen/utils'

export const register = async () => {
  const { validateAuthEnv, validateClientEnv, validateServerEnv } = await import('./env/validate')

  validateServerEnv()
  validateAuthEnv()
  validateClientEnv()

  registerOTel({
    logRecordProcessors: [new BatchLogRecordProcessor({ exporter: new OTLPLogExporter() })],
    serviceName: 'melding-back-office',
    spanProcessors: [createTokenRedactingSpanProcessor(), 'auto'],
  })
}
