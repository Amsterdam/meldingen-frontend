import type { reportClientError as ReportClientError } from './reportClientError'

let reportClientError: typeof ReportClientError
let fetchSpy: ReturnType<typeof vi.spyOn>

const getSentBody = (callIndex = 0) => JSON.parse(String(vi.mocked(fetch).mock.calls[callIndex][1]?.body))

describe('reportClientError', () => {
  beforeEach(async () => {
    // The module keeps track of sent reports, so every test needs a fresh copy
    vi.resetModules()
    ;({ reportClientError } = await import('./reportClientError'))

    fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('sends the error to the error report endpoint', () => {
    const error = new TypeError('Cannot read properties of undefined')

    reportClientError(error, { message: 'Failed to render page', source: 'error-boundary' })

    expect(fetchSpy).toHaveBeenCalledWith('/api/error-report', {
      body: expect.any(String),
      headers: { 'content-type': 'application/json' },
      keepalive: true,
      method: 'POST',
    })
    expect(getSentBody()).toEqual({
      errorMessage: 'Cannot read properties of undefined',
      errorType: 'TypeError',
      message: 'Failed to render page',
      pathname: '/',
      severity: 'ERROR',
      source: 'error-boundary',
      stack: error.stack,
    })
  })

  it('sends the digest of an error that has one', () => {
    const error = Object.assign(new Error('Server error'), { digest: '12345' })

    reportClientError(error, { message: 'Failed to render page', source: 'error-boundary' })

    expect(getSentBody()).toEqual(expect.objectContaining({ digest: '12345' }))
  })

  it('sends a value that is not an Error as the error message', () => {
    reportClientError(
      { detail: 'Not found' },
      { message: 'Failed to prefetch melding', severity: 'WARN', source: 'call-site' },
    )

    expect(getSentBody()).toEqual({
      errorMessage: '[object Object]',
      message: 'Failed to prefetch melding',
      pathname: '/',
      severity: 'WARN',
      source: 'call-site',
    })
  })

  it('does not send the same error twice', () => {
    reportClientError(new Error('Same error'), { message: 'Failed to render page', source: 'error-boundary' })
    reportClientError(new Error('Same error'), { message: 'Failed to render page', source: 'error-boundary' })

    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('sends at most 20 reports per page load', () => {
    for (let index = 0; index < 30; index++) {
      reportClientError(new Error(`Error ${index}`), { message: 'Failed to render page', source: 'error-boundary' })
    }

    expect(fetchSpy).toHaveBeenCalledTimes(20)
  })

  it('does not throw when sending the report fails', async () => {
    fetchSpy.mockRejectedValue(new TypeError('Failed to fetch'))

    expect(() =>
      reportClientError(new Error('Error'), { message: 'Failed to render page', source: 'error-boundary' }),
    ).not.toThrow()

    // Lets the rejected fetch settle, so an unhandled rejection would fail the test
    await Promise.resolve()
  })
})
