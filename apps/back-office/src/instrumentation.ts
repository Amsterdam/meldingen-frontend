import { registerOTel } from '@vercel/otel'

import { createTokenRedactingSpanProcessor } from '@meldingen/utils'

export const register = async () => {
  const { validateAuthEnv, validateClientEnv, validateServerEnv } = await import('./env/validate')

  validateServerEnv()
  validateAuthEnv()
  validateClientEnv()

  registerOTel({
    serviceName: 'melding-back-office',
    spanProcessors: [createTokenRedactingSpanProcessor(), 'auto'],
  })
}
