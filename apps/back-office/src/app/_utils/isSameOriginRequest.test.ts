import { NextRequest } from 'next/server'

import { isSameOriginRequest } from './isSameOriginRequest'

const PUBLIC_HOST = 'backoffice.example.nl'
// What request.nextUrl.origin resolves to inside the Docker container, behind the reverse proxy
const INTERNAL_URL = 'http://0.0.0.0:3002/api/error-report'

const createRequest = (headers: Record<string, string>) => new NextRequest(INTERNAL_URL, { headers, method: 'POST' })

describe('isSameOriginRequest', () => {
  it('returns false when the Origin header is missing', () => {
    expect(isSameOriginRequest(createRequest({ host: PUBLIC_HOST }))).toBe(false)
  })

  it('returns false when the Origin header is malformed', () => {
    expect(isSameOriginRequest(createRequest({ host: PUBLIC_HOST, origin: 'not a url' }))).toBe(false)
  })

  it('returns false when the Origin host does not match the Host header', () => {
    expect(isSameOriginRequest(createRequest({ host: PUBLIC_HOST, origin: 'https://evil.example' }))).toBe(false)
  })

  it('returns false when the Origin host does not match X-Forwarded-Host, even if Host matches', () => {
    const request = createRequest({
      host: PUBLIC_HOST,
      origin: `https://${PUBLIC_HOST}`,
      'x-forwarded-host': 'evil.example',
    })

    expect(isSameOriginRequest(request)).toBe(false)
  })

  it('returns true when the Origin host matches the Host header', () => {
    expect(isSameOriginRequest(createRequest({ host: PUBLIC_HOST, origin: `https://${PUBLIC_HOST}` }))).toBe(true)
  })

  it('returns true when the Origin host matches the first X-Forwarded-Host and Host is internal', () => {
    const request = createRequest({
      host: '0.0.0.0:3002',
      origin: `https://${PUBLIC_HOST}`,
      'x-forwarded-host': `${PUBLIC_HOST}, internal.proxy`,
    })

    expect(isSameOriginRequest(request)).toBe(true)
  })
})
