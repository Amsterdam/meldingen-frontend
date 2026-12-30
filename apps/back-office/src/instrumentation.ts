import type { Instrumentation } from 'next'

import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-proto'
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { registerOTel } from '@vercel/otel'

import { createMaskingLogRecordProcessor, createMaskingSpanProcessor } from '@meldingen/telemetry'

import { reportError } from './app/_utils/errorReporting/report'

export const register = async () => {
  const { validateAuthEnv, validateClientEnv, validateServerEnv } = await import('./env/validate')

  validateServerEnv()
  validateAuthEnv()
  validateClientEnv()

  registerOTel({
    // The masking processors come first, so nothing is exported unmasked
    logRecordProcessors: [
      createMaskingLogRecordProcessor(),
      new BatchLogRecordProcessor({ exporter: new OTLPLogExporter() }),
    ],
    serviceName: 'melding-back-office',
    spanProcessors: [createMaskingSpanProcessor(), 'auto'],
  })
}

// Next.js calls this for uncaught server errors in pages, Server Actions, Route Handlers and the proxy.
// It already skips redirects, notFound() and other control-flow errors before calling it.
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  const digest = error instanceof Error && 'digest' in error ? String(error.digest) : undefined

  reportError(error, {
    attributes: {
      'http.request.method': request.method,
      'next.error.digest': digest,
      'next.render_source': context.renderSource,
      'next.route_path': context.routePath,
      'next.route_type': context.routeType,
    },
    message: 'Uncaught error on the server',
  })
}
