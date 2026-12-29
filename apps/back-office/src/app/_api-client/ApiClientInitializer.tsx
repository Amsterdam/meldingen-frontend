'use client'

import { client } from '@meldingen/api-client'

import { clientEnv } from '~/env/client'

export const ApiClientInitializer = () => {
  // Configure the API client for client requests.
  // Server requests are configured in apiClientProxy.ts.
  client.setConfig({
    baseUrl: clientEnv.NEXT_PUBLIC_BACKEND_BASE_URL,
  })

  return null
}
