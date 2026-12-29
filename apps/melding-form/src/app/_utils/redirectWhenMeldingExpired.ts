import { redirect } from 'next/navigation'

import type { client } from '@meldingen/api-client'

import { isMeldingExpired } from './isMeldingExpired'
import { TOP_ANCHOR_ID } from '~/constants'

type ErrorInterceptor = Parameters<typeof client.interceptors.error.use>[0]

// This has to be an error interceptor: the client catches errors thrown in a response interceptor,
// which would swallow the redirect.
export const redirectWhenMeldingExpired: ErrorInterceptor = (error, response, options) => {
  // The client passes `meta` on to interceptors, but its types leave it out
  const { meta, query } = options as typeof options & { meta?: Record<string, unknown> }
  const isMeldingRequest = Boolean(query?.token)

  if (isMeldingRequest && !meta?.allowExpiredMelding && isMeldingExpired(response?.status, error)) {
    redirect(`/cookie-storing#${TOP_ANCHOR_ID}`)
  }

  return error
}
