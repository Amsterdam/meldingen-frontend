import { reportClientError } from './app/_utils/errorReporting/reportClientError'
// Registers the listeners
import './instrumentation-client'

vi.mock('./app/_utils/errorReporting/reportClientError', () => ({ reportClientError: vi.fn() }))

// jsdom has no PromiseRejectionEvent
const dispatchRejection = (reason: unknown) => {
  const event = new Event('unhandledrejection')

  Object.assign(event, { reason })
  window.dispatchEvent(event)
}

describe('instrumentation-client', () => {
  it('reports an uncaught error', () => {
    const error = new Error('Test error')

    window.dispatchEvent(new ErrorEvent('error', { error }))

    expect(reportClientError).toHaveBeenCalledWith(error, {
      message: 'Uncaught error in the browser',
      source: 'global-handler',
    })
  })

  it('does not report an error event without an error object', () => {
    window.dispatchEvent(new ErrorEvent('error', { message: 'Script error.' }))

    expect(reportClientError).not.toHaveBeenCalled()
  })

  it('reports an unhandled promise rejection', () => {
    dispatchRejection('Test reason')

    expect(reportClientError).toHaveBeenCalledWith('Test reason', {
      message: 'Unhandled promise rejection in the browser',
      source: 'global-handler',
    })
  })

  it('does not report an error from the server', () => {
    dispatchRejection(Object.assign(new Error('Server error'), { digest: '123' }))

    expect(reportClientError).not.toHaveBeenCalled()
  })
})
