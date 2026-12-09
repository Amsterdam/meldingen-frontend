import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import { AttachmentSection } from './AttachmentSection'
import { attachmentImage } from '~/mocks/data'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'

vi.mock('./AttachmentPreview', () => ({
  AttachmentPreview: ({ fileName }: { fileName: string }) => <div data-testid="attachment-preview">{fileName}</div>,
}))

const defaultProps = {
  meldingId: 123,
}

describe('AttachmentSection', () => {
  it('renders the component after fetching attachments and their files', async () => {
    render(await AttachmentSection(defaultProps))

    expect(screen.getByText('attachments.title')).toBeInTheDocument()
    expect(screen.getByTestId('attachment-preview')).toHaveTextContent('IMG_0815.jpg')
    expect(screen.getAllByText('IMG_0815.jpg')).toHaveLength(1)
    expect(screen.getByText('attachments.melding-form-user')).toBeInTheDocument()
  })

  it('renders the component with attachments and user email', async () => {
    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ATTACHMENTS, () =>
        HttpResponse.json([{ ...attachmentImage, user: { email: 'test@example.com', id: 1, username: 'testuser' } }]),
      ),
    )

    render(await AttachmentSection(defaultProps))

    expect(screen.getByText('test@example.com')).toBeInTheDocument()
  })

  it('renders the component without attachments with no-data message', async () => {
    server.use(http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ATTACHMENTS, () => HttpResponse.json([])))

    render(await AttachmentSection(defaultProps))

    expect(screen.getByText('attachments.title')).toBeInTheDocument()
    expect(screen.getByText('attachments.no-data')).toBeInTheDocument()
  })

  it('renders the add attachment link correctly', async () => {
    render(await AttachmentSection(defaultProps))

    const addAttachmentLink = screen.getByRole('link', { name: 'attachments.add-link' })

    expect(addAttachmentLink).toBeInTheDocument()

    expect(addAttachmentLink).toHaveAttribute('href', `/melding/${defaultProps.meldingId}/bestand-toevoegen`)
  })

  it('propagates attachment fetch errors', async () => {
    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ATTACHMENTS, () =>
        HttpResponse.json({ detail: 'Error message' }, { status: 500 }),
      ),
    )

    await expect(AttachmentSection(defaultProps)).rejects.toThrow('Failed to fetch melding attachments.')
  })
})
