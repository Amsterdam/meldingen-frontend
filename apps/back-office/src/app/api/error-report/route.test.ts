import { getServerSession } from 'next-auth'
import { NextRequest } from 'next/server'

import type { ClientErrorReport } from '~/app/_utils/errorReporting/clientErrorReport'

import { POST } from './route'

const { report } = vi.hoisted(() => ({ report: vi.fn() }))

vi.mock('~/app/_utils/errorReporting/report', () => ({ report }))

const PUBLIC_HOST = 'backoffice.example.nl'
const SAME_ORIGIN_HEADERS = { host: PUBLIC_HOST, origin: `https://${PUBLIC_HOST}` }
const INTERNAL_URL = 'http://0.0.0.0:3002/api/error-report'

const VALID_REPORT: ClientErrorReport = {
  digest: '12345',
  errorMessage: 'Cannot read properties of undefined',
  errorType: 'TypeError',
  message: 'Failed to render page',
  pathname: '/melding/1',
  severity: 'ERROR',
  source: 'error-boundary',
  stack: 'TypeError: Cannot read properties of undefined\n    at Page',
}

type PostReportOptions = {
  body?: string
  headers?: Record<string, string>
}

const postReport = ({ body = JSON.stringify(VALID_REPORT), headers }: PostReportOptions = {}) =>
  POST(
    new NextRequest(INTERNAL_URL, {
      body,
      headers: { 'content-type': 'application/json', ...SAME_ORIGIN_HEADERS, ...headers },
      method: 'POST',
    }),
  )

describe('POST /api/error-report', () => {
  it('returns 204 and reports the error with a browser origin', async () => {
    const response = await postReport()

    expect(response.status).toBe(204)
    expect(report).toHaveBeenCalledWith({
      attributes: {
        'exception.message': 'Cannot read properties of undefined',
        'exception.stacktrace': 'TypeError: Cannot read properties of undefined\n    at Page',
        'exception.type': 'TypeError',
        'next.error.digest': '12345',
        'report.origin': 'browser',
        'report.source': 'error-boundary',
        'url.path': '/melding/1',
      },
      message: 'Failed to render page',
      severity: 'ERROR',
    })
  })

  it('reports a minimal report with only the required fields', async () => {
    const body = JSON.stringify({
      message: 'Failed to prefetch melding',
      pathname: '/melden',
      severity: 'WARN',
      source: 'call-site',
    })

    const response = await postReport({ body })

    expect(response.status).toBe(204)
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Failed to prefetch melding', severity: 'WARN' }),
    )
  })

  it('returns 403 without reporting when the request comes from another origin', async () => {
    const response = await postReport({ headers: { origin: 'https://evil.example' } })

    expect(response.status).toBe(403)
    expect(report).not.toHaveBeenCalled()
  })

  it('returns 401 without reporting when there is no session', async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce(null)

    const response = await postReport()

    expect(response.status).toBe(401)
    expect(report).not.toHaveBeenCalled()
  })

  it('returns 415 without reporting when the body is not JSON', async () => {
    const response = await postReport({ headers: { 'content-type': 'text/plain' } })

    expect(response.status).toBe(415)
    expect(report).not.toHaveBeenCalled()
  })

  it('returns 413 without reporting when the body is too large', async () => {
    const response = await postReport({ body: JSON.stringify({ ...VALID_REPORT, stack: 'a'.repeat(64 * 1024) }) })

    expect(response.status).toBe(413)
    expect(report).not.toHaveBeenCalled()
  })

  it('returns 400 without reporting when the body is not valid JSON', async () => {
    const response = await postReport({ body: '{ not json' })

    expect(response.status).toBe(400)
    expect(report).not.toHaveBeenCalled()
  })

  it.each([
    ['an unknown field', { ...VALID_REPORT, userEmail: 'someone@example.com' }],
    ['a missing message', { ...VALID_REPORT, message: undefined }],
    ['an empty message', { ...VALID_REPORT, message: '' }],
    ['a pathname that is a full URL', { ...VALID_REPORT, pathname: 'https://evil.example/' }],
    ['an unknown severity', { ...VALID_REPORT, severity: 'FATAL' }],
    ['an unknown source', { ...VALID_REPORT, source: 'server' }],
  ])('returns 400 without reporting for %s', async (_, invalidReport) => {
    const response = await postReport({ body: JSON.stringify(invalidReport) })

    expect(response.status).toBe(400)
    expect(report).not.toHaveBeenCalled()
  })
})
