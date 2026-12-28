import type { NextRequest } from 'next/server'

import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import { client } from '@meldingen/api-client'

import { redirectWhenMeldingExpired } from '../_utils/redirectWhenMeldingExpired'
import { resolveClassificationRedirect } from '../_utils/resolveClassificationRedirect'
import { COOKIES, SESSION_COOKIE_OPTIONS } from '~/constants'
import { serverEnv } from '~/env/server'

// Configure the API client here, because a route handler does not pass layout.tsx.
// All server requests that pass through layout.tsx are configured in layout.tsx itself.
// Client requests are configured in ApiClientInitializer.
client.setConfig({
  baseUrl: serverEnv.NEXT_INTERNAL_BACKEND_BASE_URL,
})

client.interceptors.error.use(redirectWhenMeldingExpired)

export const GET = async (request: NextRequest) => {
  const { searchParams } = request.nextUrl
  const classification_id = searchParams.get('classification_id') ?? undefined
  const id = searchParams.get('id')
  const token = searchParams.get('token')

  // request.nextUrl.origin returns the internal server address, not the public URL, so we use an env var instead.
  const origin = serverEnv.MELDING_FORM_BASE_URL

  // If id or token is missing, redirect to the home page
  if (!id || !token) {
    return NextResponse.redirect(new URL('/', origin))
  }

  // Set session variables in cookies
  const cookieStore = await cookies()

  // The address belongs to the previous melding, so don't use it for another one.
  if (cookieStore.get(COOKIES.ID)?.value !== id) cookieStore.delete(COOKIES.ADDRESS)

  cookieStore.set(COOKIES.ID, id, SESSION_COOKIE_OPTIONS)
  cookieStore.set(COOKIES.TOKEN, token, SESSION_COOKIE_OPTIONS)
  cookieStore.set(COOKIES.SOURCE, 'back-office', SESSION_COOKIE_OPTIONS)

  // The LAST_PANEL_PATH cookie might be populated by earlier additional questions.
  // Delete it here in case a reclassification occurs.
  cookieStore.delete(COOKIES.LAST_PANEL_PATH)

  const result = await resolveClassificationRedirect(
    parseInt(id, 10),
    token,
    classification_id ? parseInt(classification_id, 10) : undefined,
  )

  if (result.type === 'error') {
    // TODO: Log the error to an error reporting service
    // eslint-disable-next-line no-console
    console.error(result.error)

    return NextResponse.redirect(new URL('/', origin))
  }

  return NextResponse.redirect(new URL(result.url, origin))
}
