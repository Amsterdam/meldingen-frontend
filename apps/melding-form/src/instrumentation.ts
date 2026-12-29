// v8 ignore file
import { registerOTel } from '@vercel/otel'

import { createMaskingSpanProcessor } from '@meldingen/telemetry'

export const register = async () => {
  const { validateClientEnv, validateServerEnv } = await import('./env/validate')

  validateServerEnv()
  validateClientEnv()

  registerOTel({
    serviceName: 'melding-form',
    spanProcessors: [createMaskingSpanProcessor(), 'auto'],
  })
}
