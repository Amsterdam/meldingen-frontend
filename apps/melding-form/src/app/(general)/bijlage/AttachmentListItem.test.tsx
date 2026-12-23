import { render } from '@testing-library/react'

import { getMeldingByMeldingIdAttachmentByAttachmentIdDownload } from '@meldingen/api-client'

import { AttachmentListItem } from './AttachmentListItem'

vi.mock('@meldingen/api-client', () => ({ getMeldingByMeldingIdAttachmentByAttachmentIdDownload: vi.fn() }))

const defaultProps = {
  deleteButtonId: 'file-1',
  file: new File(['image'], 'new.png', { type: 'image/png' }),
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
  it('shows the file without fetching a thumbnail when the file is already available', () => {
    const { container } = render(<AttachmentListItem {...defaultProps} />)

    expect(container.querySelector('img')).toHaveAttribute('src', 'blob:thumbnail')
    expect(getMeldingByMeldingIdAttachmentByAttachmentIdDownload).not.toHaveBeenCalled()
  })
})
