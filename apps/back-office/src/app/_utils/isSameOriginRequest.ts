import type { NextRequest } from 'next/server'

/**
 * Route Handlers get none of the CSRF protection Next.js builds into Server Actions
 * (an Origin/Host check on every request). Route Handlers that accept a POST call this
 * to reject requests sent from other sites, for example with a plain <form> or XHR.
 */
export const isSameOriginRequest = (request: NextRequest) => {
  const origin = request.headers.get('origin')

  if (!origin || !URL.canParse(origin)) return false

  // `request.nextUrl.origin` reflects the app's internal bind address, not the URL users
  // reach through a proxy. So we compare the Origin host with `x-forwarded-host`
  // (or `host`), like Next.js does for Server Actions.
  const host = request.headers.get('x-forwarded-host')?.split(',')[0].trim() || request.headers.get('host')

  return new URL(origin).host === host
}
