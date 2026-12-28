import type { NextRequestWithAuth } from 'next-auth/middleware'
import type { NextRequest } from 'next/server'

import NextAuthMiddleware from 'next-auth/middleware'
import { NextResponse } from 'next/server'

import { report } from './app/_utils/errorReporting/report'

const SESSION_COOKIE_PATTERN = /^(__Secure-)?next-auth\.session-token(\.\d+)?$/

const hasSessionCookie = (request: NextRequest) =>
  request.cookies.getAll().some(({ name }) => SESSION_COOKIE_PATTERN.test(name))

export default function proxy(request: NextRequestWithAuth) {
  const publicPaths = ['/robots.txt', '/favicon.ico', '/status/health']

  if (publicPaths.includes(request.nextUrl.pathname)) {
    return NextResponse.next()
  }

  return NextAuthMiddleware(request, {
    callbacks: {
      authorized: ({ req, token }) => {
        // NextAuth treats a session cookie it cannot read as signed out, without logging it.
        // This usually means NEXTAUTH_SECRET changed, or the cookie was tampered with.
        if (!token && hasSessionCookie(req)) {
          report({ message: 'Session cookie present but unreadable', severity: 'WARN' })
        }

        return Boolean(token)
      },
    },
  })
}

export const config = {
  matcher: [
    // Exclude the attachment upload route from the proxy (and so from NextAuth's middleware).
    // When the proxy runs, Next.js buffers the request body (capped by `proxyClientMaxBodySize`),
    // which breaks streaming and truncates large uploads. The route handler checks the session itself.
    '/((?!api/melding/[^/]+/attachment$).*)',
  ],
}
