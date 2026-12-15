import { fireEvent, render, screen } from '@testing-library/react'

import { FileListMedia } from './FileListMedia'

const createObjectURLMock = vi.fn().mockImplementation(() => 'test-url')

global.URL.createObjectURL = createObjectURLMock
global.URL.revokeObjectURL = vi.fn()

const testFile = new File(['test-file'], 'test.jpg', { type: 'image/jpeg' })
const testPDFFile = new File(['test-pdf-file'], 'test.pdf', { type: 'application/pdf' })

describe('FileListMedia', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders an image when an image is provided', async () => {
    render(<FileListMedia file={testFile} />)

    expect(createObjectURLMock).toHaveBeenCalled()

    const image = screen.getByRole('presentation')

    expect(image).toHaveAttribute('src', 'test-url')
  })

  it('renders a PDF placeholder when a PDF is provided', async () => {
    const { container } = render(<FileListMedia file={testPDFFile} />)

    expect(createObjectURLMock).toHaveBeenCalled()

    const pdfPlaceholder = container.querySelector('[class*="_pdf"]')

    expect(pdfPlaceholder).toBeInTheDocument()
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument()
  })

  it('revokes the object URL on unmount', () => {
    const { unmount } = render(<FileListMedia file={testFile} />)

    unmount()

    expect(global.URL.revokeObjectURL).toHaveBeenCalledWith('test-url')
  })

  it('shows a placeholder when only passing the file name instead of a File instance', () => {
    const { container } = render(<FileListMedia file={{ name: 'test' }} />)

    const placeholder = container.querySelector('[class*="_placeholder"]')

    expect(placeholder).toBeInTheDocument()
  })

  it('loads a remote preview when only the filename is available', () => {
    render(<FileListMedia file={{ name: 'existing.jpg' }} previewUrl="/bijlage/42/thumbnail" />)

    expect(screen.getByRole('presentation')).toHaveAttribute('src', '/bijlage/42/thumbnail')
    expect(createObjectURLMock).not.toHaveBeenCalled()
  })

  it('preserves the local preview for a newly uploaded file', () => {
    render(<FileListMedia file={testFile} previewUrl="/bijlage/42/thumbnail" />)

    expect(screen.getByRole('presentation')).toHaveAttribute('src', 'test-url')
  })

  it('logs failed previews and shows a placeholder', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = render(<FileListMedia file={{ name: 'existing.jpg' }} previewUrl="/bijlage/42/thumbnail" />)

    fireEvent.error(screen.getByRole('presentation'))

    expect(screen.queryByRole('presentation')).not.toBeInTheDocument()
    expect(container.querySelector('[class*="_placeholder"]')).toBeInTheDocument()
    expect(consoleSpy).toHaveBeenCalledWith('Failed to load attachment preview.')
    consoleSpy.mockRestore()
  })

  it.each([
    { complete: false, name: 'still loading', naturalWidth: 0 },
    { complete: true, name: 'already loaded', naturalWidth: 256 },
  ])('keeps a preview that is $name when mounted', ({ complete, naturalWidth }) => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(complete)
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(naturalWidth)
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(<FileListMedia file={{ name: 'existing.jpg' }} previewUrl="/bijlage/42/thumbnail" />)

    expect(screen.getByRole('presentation')).toHaveAttribute('src', '/bijlage/42/thumbnail')
    expect(consoleSpy).not.toHaveBeenCalled()
  })

  it('handles a preview that failed before mounting and retries when the URL changes', () => {
    const completeSpy = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true)

    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0)
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { rerender } = render(<FileListMedia file={{ name: 'existing.jpg' }} previewUrl="/bijlage/42/thumbnail" />)

    expect(screen.queryByRole('presentation')).not.toBeInTheDocument()
    expect(consoleSpy).toHaveBeenCalledExactlyOnceWith('Failed to load attachment preview.')

    completeSpy.mockReturnValue(false)
    rerender(<FileListMedia file={{ name: 'existing.jpg' }} previewUrl="/bijlage/43/thumbnail" />)

    expect(screen.getByRole('presentation')).toHaveAttribute('src', '/bijlage/43/thumbnail')
    expect(consoleSpy).toHaveBeenCalledTimes(1)
  })
})
