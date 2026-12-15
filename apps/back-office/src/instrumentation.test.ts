import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { registerOTel } from '@vercel/otel'

import { register } from './instrumentation'

vi.mock('@vercel/otel', () => ({
  registerOTel: vi.fn(),
}))

vi.mock('./env/validate', () => ({
  validateAuthEnv: vi.fn(),
  validateClientEnv: vi.fn(),
  validateServerEnv: vi.fn(),
}))

describe('register', () => {
  it('registers OTel with a batch log record processor', async () => {
    await register()

    expect(registerOTel).toHaveBeenCalledWith(
      expect.objectContaining({
        logRecordProcessors: [expect.any(BatchLogRecordProcessor)],
        serviceName: 'melding-back-office',
      }),
    )
  })
})
