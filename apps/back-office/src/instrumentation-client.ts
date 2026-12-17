import { reportClientError } from './app/_utils/errorReporting/reportClientError'

// Already reported by onRequestError
const isServerError = (error: unknown) => error instanceof Error && 'digest' in error

window.addEventListener('error', (event) => {
  // Cross-origin "Script error." and ResizeObserver warnings have no error object
  if (!event.error || isServerError(event.error)) return

  reportClientError(event.error, { message: 'Uncaught error in the browser', source: 'global-handler' })
})

window.addEventListener('unhandledrejection', (event) => {
  if (isServerError(event.reason)) return

  reportClientError(event.reason, {
    message: 'Unhandled promise rejection in the browser',
    source: 'global-handler',
  })
})
