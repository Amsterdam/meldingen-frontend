import type { NextRequest } from 'next/server'

import { getServerSession } from 'next-auth'
import { NextResponse } from 'next/server'
import * as z from 'zod'

import { authOptions } from '~/app/_authentication/authOptions'
import { CLIENT_ERROR_SEVERITIES, CLIENT_ERROR_SOURCES } from '~/app/_utils/errorReporting/clientErrorReport'
import { report } from '~/app/_utils/errorReporting/report'
import { isSameOriginRequest } from '~/app/_utils/isSameOriginRequest'

// The browser's limit for keepalive requests
const MAX_BODY_BYTES = 64 * 1024

// Unknown fields are rejected, so the browser can only write the fields listed here
const clientErrorReportSchema = z.strictObject({
  errorMessage: z.string().optional(),
  errorType: z.string().optional(),
  message: z.string().min(1),
  pathname: z.string().startsWith('/'),
  severity: z.enum(CLIENT_ERROR_SEVERITIES),
  source: z.enum(CLIENT_ERROR_SOURCES),
  stack: z.string().optional(),
})

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

export const POST = async (request: NextRequest) => {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ detail: 'Invalid origin' }, { status: 403 })
  }

  // proxy.ts already requires a session for this route. This check keeps the route safe if that changes.
  const session = await getServerSession(authOptions)

  if (!session) {
    return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 })
  }

  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ detail: 'Expected application/json' }, { status: 415 })
  }

  const body = await request.text()

  if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) {
    return NextResponse.json({ detail: 'Report too large' }, { status: 413 })
  }

  const result = clientErrorReportSchema.safeParse(parseJson(body))

  if (!result.success) {
    return NextResponse.json({ detail: 'Invalid report' }, { status: 400 })
  }

  const { errorMessage, errorType, message, pathname, severity, source, stack } = result.data

  report({
    attributes: {
      'exception.message': errorMessage,
      'exception.stacktrace': stack,
      'exception.type': errorType,
      'report.origin': 'browser',
      'report.source': source,
      'url.path': pathname,
    },
    message,
    severity,
  })

  return new NextResponse(null, { status: 204 })
}
