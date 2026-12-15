import type { HttpResponseResolver } from 'msw'

import { http, HttpResponse } from 'msw'
import { NextRequest } from 'next/server'

import { GET } from './route'
import { COOKIES } from '~/constants'
import { server } from '~/mocks/node'

const downloadEndpoint = 'http://localhost:8000/melding/:meldingId/attachment/:attachmentId/download'
const context = { params: Promise.resolve({ attachmentId: '42' }) }

const createRequest = (meldingId = '123', token = 'test-token') => {
  const request = new NextRequest('http://localhost:3000/bijlage/42/thumbnail')

  request.cookies.set(COOKIES.ID, meldingId)
  request.cookies.set(COOKIES.TOKEN, token)

  return request
}

describe('GET thumbnail', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('streams the thumbnail using the report credentials from cookies', async () => {
    const download = vi.fn<HttpResponseResolver>(({ params, request }) => {
      expect(params).toMatchObject({ attachmentId: '42', meldingId: '123' })
      expect(new URL(request.url).searchParams.get('token')).toBe('test-token')
      expect(new URL(request.url).searchParams.get('type')).toBe('thumbnail')
      expect(request.cache).toBe('no-store')

      return new HttpResponse('thumbnail bytes', { headers: { 'Content-Type': 'image/webp' } })
    })

    server.use(http.get(downloadEndpoint, download))

    const response = await GET(createRequest(), context)

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('image/webp')
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(await response.text()).toBe('thumbnail bytes')
    expect(download).toHaveBeenCalledOnce()
  })

  it.each([COOKIES.ID, COOKIES.TOKEN])('rejects a missing %s cookie without contacting the backend', async (cookie) => {
    const download = vi.fn()

    server.use(http.get(downloadEndpoint, download))
    const request = createRequest()

    request.cookies.delete(cookie)

    const response = await GET(request, context)

    expect(response.status).toBe(401)
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    expect(download).not.toHaveBeenCalled()
  })

  it.each(['0', '-1', 'invalid', '1.5', '9007199254740992'])(
    'rejects invalid attachment ID %s',
    async (attachmentId) => {
      const response = await GET(createRequest(), { params: Promise.resolve({ attachmentId }) })

      expect(response.status).toBe(400)
    },
  )

  it('rejects an invalid report ID', async () => {
    const response = await GET(createRequest('invalid'), context)

    expect(response.status).toBe(400)
  })

  it.each([401, 403, 404, 409, 500])('preserves backend status %s without exposing its error body', async (status) => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    server.use(http.get(downloadEndpoint, () => HttpResponse.json({ detail: 'Download failed' }, { status })))

    const response = await GET(createRequest(), context)

    expect(response.status).toBe(status)
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    expect(await response.text()).toBe('')
    expect(consoleSpy).toHaveBeenCalled()
  })

  it('returns 502 for a network failure', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    server.use(http.get(downloadEndpoint, () => HttpResponse.error()))

    const response = await GET(createRequest(), context)

    expect(response.status).toBe(502)
    expect(consoleSpy).toHaveBeenCalled()
  })

  it.each(['text/html', 'image/svg+xml'])('rejects an unexpected content type %s', async (contentType) => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    server.use(
      http.get(
        downloadEndpoint,
        () => new HttpResponse('not a thumbnail', { headers: { 'Content-Type': contentType } }),
      ),
    )

    const response = await GET(createRequest(), context)

    expect(response.status).toBe(502)
    expect(consoleSpy).toHaveBeenCalled()
  })
})
