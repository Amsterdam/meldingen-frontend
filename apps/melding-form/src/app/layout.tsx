import type { Metadata } from 'next'
import type { PropsWithChildren } from 'react'

import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getTranslations } from 'next-intl/server'

import { client } from '@meldingen/api-client'

import { redirectWhenMeldingExpired } from './_utils/redirectWhenMeldingExpired'
import { ApiClientInitializer } from './ApiClientInitializer'
import { serverEnv } from '~/env/server'

import './global.css'

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('metadata')

  return {
    description: t('description'),
  }
}

// Configure the API client for server requests that pass layout.tsx.
// Server requests that pass through route.ts are configured in the route handlers themselves.
// Client requests are configured in ApiClientInitializer.
client.setConfig({
  baseUrl: serverEnv.NEXT_INTERNAL_BACKEND_BASE_URL,
})

client.interceptors.error.use(redirectWhenMeldingExpired)

const RootLayout = async ({ children }: PropsWithChildren) => {
  const locale = await getLocale()

  return (
    <html dir="ltr" lang={locale}>
      <ApiClientInitializer />
      <NextIntlClientProvider>
        <body className="ams-theme">{children}</body>
      </NextIntlClientProvider>
    </html>
  )
}

export default RootLayout
