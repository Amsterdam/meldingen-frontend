// v8 ignore file
import { registerOTel } from '@vercel/otel'

import { createTokenRedactingSpanProcessor } from '@meldingen/utils'

export const register = async () => {
  const { validateClientEnv, validateServerEnv } = await import('./env/validate')

  validateServerEnv()
  validateClientEnv()

  registerOTel({
    serviceName: 'melding-form',
    spanProcessors: [createTokenRedactingSpanProcessor(), 'auto'],
  })
}
