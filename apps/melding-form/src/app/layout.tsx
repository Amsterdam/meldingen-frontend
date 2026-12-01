import type { Metadata } from 'next'
import type { PropsWithChildren } from 'react'

import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getTranslations } from 'next-intl/server'

import { client } from '@meldingen/api-client'

import { ApiClientInitializer } from './ApiClientInitializer'
import { serverEnv } from '~/env/server'

import './global.css'

// Opt out of a validation insight or error telling you a route won't render instantly
// Remove it once all pages are aligned with Cache Components
export const instant = false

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
