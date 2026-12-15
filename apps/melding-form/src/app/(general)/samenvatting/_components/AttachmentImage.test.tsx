import { fireEvent, render, screen } from '@testing-library/react'

import { AttachmentImage } from './AttachmentImage'

const previewUrl = '/bijlage/42/thumbnail'

describe('AttachmentImage', () => {
  it('renders the filename and an independently loaded thumbnail', () => {
    render(<AttachmentImage fileName="IMG_0815.jpg" previewUrl={previewUrl} />)

    const image = screen.getByRole('presentation')

    expect(image).toHaveAttribute('src', previewUrl)
    expect(screen.getByText('IMG_0815.jpg')).toBeInTheDocument()
  })

  it('keeps the filename visible and logs a preview failure', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(<AttachmentImage fileName="IMG_0815.jpg" previewUrl={previewUrl} />)

    fireEvent.error(screen.getByRole('presentation'))

    expect(screen.queryByRole('presentation')).not.toBeInTheDocument()
    expect(screen.getByText('IMG_0815.jpg')).toBeInTheDocument()
    expect(consoleSpy).toHaveBeenCalledWith('Failed to load attachment preview.')
    consoleSpy.mockRestore()
  })
})
