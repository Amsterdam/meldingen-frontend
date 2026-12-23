import { render, screen, waitFor } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'

import { AttachmentListItem } from './AttachmentListItem'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'

const defaultProps = {
  deleteButtonId: 'file-1',
  file: { name: 'existing.png' },
  labels: {
    actionButtonDeleteLabel: 'Delete',
    progressFinishedLabel: 'Finished',
    progressLoadingLabel: 'Loading',
  },
  meldingId: 123,
  onDelete: vi.fn(),
  serverId: 42,
  status: 'success' as const,
  token: 'test-token',
}

global.URL.createObjectURL = vi.fn(() => 'blob:thumbnail')
global.URL.revokeObjectURL = vi.fn()

describe('AttachmentListItem', () => {
  it('shows the file name and an enabled delete button while the thumbnail is loading', () => {
    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ATTACHMENT_BY_ATTACHMENT_ID_DOWNLOAD, () => delay('infinite')),
    )

    const { container } = render(<AttachmentListItem {...defaultProps} />)

    expect(screen.getAllByText('existing.png')[0]).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete existing.png' })).toBeEnabled()
    expect(container.querySelector('img')).not.toBeInTheDocument()
  })

  it('fetches and shows the thumbnail without moving focus from the delete button', async () => {
    let requestUrl: URL | undefined

    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ATTACHMENT_BY_ATTACHMENT_ID_DOWNLOAD, ({ request }) => {
        requestUrl = new URL(request.url)

        return new HttpResponse('image', { headers: { 'content-type': 'image/webp' } })
      }),
    )

    const { container } = render(<AttachmentListItem {...defaultProps} />)

    const deleteButton = screen.getByRole('button', { name: 'Delete existing.png' })

    deleteButton.focus()

    await waitFor(() => expect(container.querySelector('img')).toHaveAttribute('src', 'blob:thumbnail'))

    expect(deleteButton).toHaveFocus()
    expect(requestUrl?.pathname).toBe('/melding/123/attachment/42/download')
    expect(requestUrl?.searchParams.get('type')).toBe('thumbnail')
    expect(requestUrl?.searchParams.get('token')).toBe('test-token')
  })

  it('keeps showing the file name and logs the error when the thumbnail cannot be fetched', async () => {
    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ATTACHMENT_BY_ATTACHMENT_ID_DOWNLOAD, () =>
        HttpResponse.json('Test error', { status: 404 }),
      ),
    )

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const { container } = render(<AttachmentListItem {...defaultProps} />)

    await waitFor(() => expect(consoleSpy).toHaveBeenCalledWith('Test error'))

    expect(screen.getAllByText('existing.png')[0]).toBeInTheDocument()
    expect(container.querySelector('img')).not.toBeInTheDocument()

    consoleSpy.mockRestore()
  })

  it('does not log an error when the item is removed before the request fails', async () => {
    let failRequest = () => {}
    const pendingRequest = new Promise<void>((resolve) => {
      failRequest = resolve
    })
    const downloadHandler = vi.fn(async () => {
      await pendingRequest

      return HttpResponse.json('Test error', { status: 404 })
    })

    server.use(http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ATTACHMENT_BY_ATTACHMENT_ID_DOWNLOAD, downloadHandler))

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const { unmount } = render(<AttachmentListItem {...defaultProps} />)

    await waitFor(() => expect(downloadHandler).toHaveBeenCalled())

    unmount()
    failRequest()
    await delay(50)

    expect(consoleSpy).not.toHaveBeenCalled()

    consoleSpy.mockRestore()
  })

  it('does not fetch a thumbnail when the file is already available', async () => {
    const downloadHandler = vi.fn(() => new HttpResponse())

    server.use(http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ATTACHMENT_BY_ATTACHMENT_ID_DOWNLOAD, downloadHandler))

    const file = new File(['image'], 'new.png', { type: 'image/png' })

    const { container } = render(<AttachmentListItem {...defaultProps} file={file} />)

    await waitFor(() => expect(container.querySelector('img')).toBeInTheDocument())

    expect(downloadHandler).not.toHaveBeenCalled()
  })
})
