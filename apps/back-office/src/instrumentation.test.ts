import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { registerOTel } from '@vercel/otel'

import { reportError } from './app/_utils/errorReporting/report'
import { onRequestError, register } from './instrumentation'

vi.mock('@vercel/otel', () => ({
  registerOTel: vi.fn(),
}))

const { maskingLogRecordProcessor, maskingSpanProcessor } = vi.hoisted(() => ({
  maskingLogRecordProcessor: { name: 'masking logs' },
  maskingSpanProcessor: { name: 'masking spans' },
}))

vi.mock('@meldingen/telemetry', () => ({
  createMaskingLogRecordProcessor: () => maskingLogRecordProcessor,
  createMaskingSpanProcessor: () => maskingSpanProcessor,
}))

vi.mock('./app/_utils/errorReporting/report', () => ({
  reportError: vi.fn(),
}))

vi.mock('./env/validate', () => ({
  validateAuthEnv: vi.fn(),
  validateClientEnv: vi.fn(),
  validateServerEnv: vi.fn(),
}))

describe('register', () => {
  it('registers OTel with the masking processors before the exporting ones', async () => {
    await register()

    expect(registerOTel).toHaveBeenCalledWith(
      expect.objectContaining({
        logRecordProcessors: [maskingLogRecordProcessor, expect.any(BatchLogRecordProcessor)],
        serviceName: 'melding-back-office',
        spanProcessors: [maskingSpanProcessor, 'auto'],
      }),
    )
  })
})

describe('onRequestError', () => {
  const request = { headers: { cookie: 'secret' }, method: 'GET', path: '/melding/1?token=secret' }

  it('reports the error with the Next.js route context', () => {
    const error = Object.assign(new Error('Render failed'), { digest: '2338101015' })

    onRequestError(error, request, {
      renderSource: 'react-server-components',
      revalidateReason: undefined,
      routePath: '/melding/[meldingId]',
      routerKind: 'App Router',
      routeType: 'render',
    })

    expect(reportError).toHaveBeenCalledWith(error, {
      attributes: {
        'http.request.method': 'GET',
        'next.error.digest': '2338101015',
        'next.render_source': 'react-server-components',
        'next.route_path': '/melding/[meldingId]',
        'next.route_type': 'render',
      },
      message: 'Uncaught error on the server',
    })
  })

  it('reports an error without a digest or render source', () => {
    onRequestError('Something failed', request, {
      revalidateReason: undefined,
      routePath: '/api/upload',
      routerKind: 'App Router',
      routeType: 'route',
    })

    expect(reportError).toHaveBeenCalledWith('Something failed', {
      attributes: expect.objectContaining({
        'next.error.digest': undefined,
        'next.render_source': undefined,
        'next.route_type': 'route',
      }),
      message: 'Uncaught error on the server',
    })
  })
})
