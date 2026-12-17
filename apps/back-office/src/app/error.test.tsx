import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import AppError from './error'

const { reportClientError } = vi.hoisted(() => ({ reportClientError: vi.fn() }))

vi.mock('./_utils/errorReporting/reportClientError', () => ({ reportClientError }))

describe('Error', () => {
  const error = new Error('Something went wrong')

  it('renders the error page and sets the document title', () => {
    render(<AppError error={error} retry={vi.fn()} />)

    expect(screen.getByRole('heading', { level: 1, name: 'title' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'retry-button' })).toBeInTheDocument()
    expect(document.title).toBe('metadata.title')
  })

  it('reports an error from the browser', async () => {
    render(<AppError error={error} retry={vi.fn()} />)

    await waitFor(() => {
      expect(reportClientError).toHaveBeenCalledWith(error, {
        message: 'Uncaught error in error boundary',
        source: 'error-boundary',
      })
    })
  })

  it('does not report an error from the server, which onRequestError already reported', () => {
    const serverError = Object.assign(new Error('Server error'), { digest: '12345' })

    render(<AppError error={serverError} retry={vi.fn()} />)

    expect(reportClientError).not.toHaveBeenCalled()
  })

  it('calls retry when the retry button is clicked', async () => {
    const user = userEvent.setup()
    const retry = vi.fn()

    render(<AppError error={error} retry={retry} />)

    await user.click(screen.getByRole('button', { name: 'retry-button' }))

    expect(retry).toHaveBeenCalledTimes(1)
  })
})
