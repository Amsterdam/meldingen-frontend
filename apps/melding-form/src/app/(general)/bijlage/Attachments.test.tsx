import type { Mock } from 'vitest'

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { useActionState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import type { Props } from './Attachments'

import { Attachments, MAX_ATTACHMENT_SIZE_BYTES } from './Attachments'
import { textAreaComponent } from '~/mocks/data'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'

import styles from './Attachments.module.css'

const defaultProps: Props = {
  files: [],
  formData: [{ ...textAreaComponent, description: 'Test description' }],
  meldingId: 1,
  token: 'mock-token',
}

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...(typeof actual === 'object' ? actual : {}),
    useActionState: vi.fn().mockReturnValue([{}, vi.fn(), false]),
  }
})

window.crypto.randomUUID = vi.fn(() => 'test-id') as unknown as typeof window.crypto.randomUUID

global.URL.createObjectURL = vi.fn()
global.URL.revokeObjectURL = vi.fn()

const mockFile = new File(['dummy content'], 'example.png', { type: 'image/png' })
const existingFile = {
  blob: new Blob(['dummy content'], { type: 'image/png' }),
  fileName: 'existing.png',
  serverId: 1,
}
const duplicateFile = new File(['dummy content'], 'existing.png', { type: 'image/png' })

const changeFileInputWithoutRestoringFocus = (fileInput: HTMLElement, files: File[]) => {
  // userEvent.upload restores focus to the file input after the change handler, masking alert focus.
  fireEvent.change(fileInput, { target: { files } })
}

describe('Attachments', () => {
  it('renders the component with the correct document title', () => {
    render(<Attachments {...defaultProps} />)

    expect(document.title).toBe('First question - organisation-name')
  })

  it('renders correctly', () => {
    const { container } = render(<Attachments {...defaultProps} />)

    const backLink = screen.getByRole('link', { name: 'back-link' })
    const heading = screen.getByRole('heading', { name: 'First question hint-text' })
    const description = screen.getByText('Test description')
    const fileUpload = screen.getByRole('button', {
      name: 'First question hint-text file-upload.buttonfile-upload.drop-area',
    })

    expect(backLink).toBeInTheDocument()
    expect(heading).toBeInTheDocument()
    expect(description).toBeInTheDocument()
    expect(fileUpload).toBeInTheDocument()
    expect(container.querySelector('noscript')).toBeEmptyDOMElement()
    expect(screen.queryByRole('heading', { name: 'no-js-alert-title' })).not.toBeInTheDocument()
  })

  it('includes the JavaScript-unavailable message in the server-rendered noscript fallback', () => {
    const markup = renderToStaticMarkup(<Attachments {...defaultProps} />)

    expect(markup).toMatch(/<noscript>[\s\S]*no-js-alert-title[\s\S]*no-js-alert-description[\s\S]*<\/noscript>/)
  })

  it('renders existing filenames, controls and preview URLs without blobs', () => {
    render(<Attachments {...defaultProps} files={[{ fileName: 'existing.png', serverId: 42 }]} />)

    expect(screen.getAllByText('existing.png')[0]).toBeInTheDocument()
    expect(screen.getByRole('presentation')).toHaveAttribute('src', '/bijlage/42/thumbnail')
    expect(screen.getByRole('button', { name: 'file-upload.action-button-delete existing.png' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'submit-button' })).toBeEnabled()
  })

  it('server-renders existing previews outside the hydration gate, with only upload and delete controls gated', () => {
    const markup = renderToStaticMarkup(
      <Attachments {...defaultProps} files={[{ fileName: 'existing.png', serverId: 42 }]} />,
    )
    const container = document.createElement('div')

    container.innerHTML = markup

    const item = container.querySelector('li')
    const image = item?.querySelector('img')
    const deleteButton = item?.querySelector('button')
    const uploadInput = container.querySelector('input[type="file"]')
    const status = container.querySelector('[role="status"]')
    const gatedSelector = `.${styles.needsJavaScript}`

    expect(item).toHaveTextContent('existing.png')
    expect(image).toHaveAttribute('src', '/bijlage/42/thumbnail')
    expect(markup.indexOf('<noscript>')).toBeLessThan(markup.indexOf('<img'))
    expect(item?.closest(gatedSelector)).toBeNull()
    expect(image?.closest(gatedSelector)).toBeNull()
    expect(status?.closest(gatedSelector)).toBeNull()
    expect(deleteButton).toHaveClass(styles.needsJavaScript)
    expect(uploadInput?.closest(gatedSelector)).not.toBeNull()
  })

  it('shows file names when a file is uploaded', async () => {
    // This is more or less an integration test, to make sure the useFileUploads hook is wired up correctly.
    const user = userEvent.setup()

    render(<Attachments {...defaultProps} />)

    const fileInput = screen.getByLabelText('File input')

    const file = mockFile
    const file2 = new File(['dummy content two'], 'hoi.png', { type: 'image/png' })

    await user.upload(fileInput, [file, file2])

    const fileName1 = screen.getAllByText(mockFile.name)[0]
    const fileName2 = screen.getAllByText('hoi.png')[0]

    expect(fileName1).toBeInTheDocument()
    expect(fileName2).toBeInTheDocument()
  })

  it('renders an API error Alert, focuses it and updates the document title when there is an API error', () => {
    ;(useActionState as Mock).mockReturnValueOnce([{ apiError: 'Test error message' }, vi.fn(), false])

    const { container } = render(<Attachments {...defaultProps} />)

    const alert = container.querySelector('.ams-alert')

    expect(alert).toHaveTextContent('heading')
    expect(alert).toHaveFocus()

    expect(document.title).toBe(`api-error-alert.heading - ${textAreaComponent.label} - organisation-name`)
  })

  it('renders an Invalid Form Alert, focuses it and updates the document title when there are validation errors', async () => {
    server.use(
      http.post(ENDPOINTS.POST_MELDING_BY_MELDING_ID_ATTACHMENT_MELDER, () =>
        HttpResponse.json({ detail: 'Allowed content size exceeded' }, { status: 422 }),
      ),
    )

    const { container } = render(<Attachments {...defaultProps} />)

    const fileInput = screen.getByLabelText('File input')

    changeFileInputWithoutRestoringFocus(fileInput, [mockFile])

    const link = await screen.findByRole('link', { name: 'validation-errors.file-too-large' })
    const alert = container.querySelector('.ams-alert')

    expect(link).toBeInTheDocument()
    expect(link).toHaveAttribute('href', '#file-upload.id-prefix-1')
    await waitFor(() => expect(alert).toHaveFocus())

    expect(document.title).toBe(`document-title-error-count-prefix ${textAreaComponent.label} - organisation-name`)
  })

  it('shows a validation error without uploading when the file is too large', async () => {
    const uploadHandler = vi.fn(() => HttpResponse.json({ id: 42 }))

    server.use(http.post(ENDPOINTS.POST_MELDING_BY_MELDING_ID_ATTACHMENT_MELDER, uploadHandler))

    const user = userEvent.setup()

    render(<Attachments {...defaultProps} />)

    const largeFile = new File(['x'], 'large.png', { type: 'image/png' })

    Object.defineProperty(largeFile, 'size', { value: MAX_ATTACHMENT_SIZE_BYTES + 1 })

    await user.upload(screen.getByLabelText('File input'), [largeFile])

    expect(await screen.findByRole('link', { name: 'validation-errors.file-too-large' })).toBeInTheDocument()
    expect(uploadHandler).not.toHaveBeenCalled()
  })

  it('refocuses the Invalid Form Alert when another upload fails with the same error', () => {
    const { container } = render(<Attachments {...defaultProps} files={[existingFile]} />)

    const fileInput = screen.getByLabelText('File input')

    changeFileInputWithoutRestoringFocus(fileInput, [duplicateFile])

    expect(container.querySelector('.ams-alert')).toHaveFocus()

    fileInput.focus()

    expect(fileInput).toHaveFocus()

    changeFileInputWithoutRestoringFocus(fileInput, [duplicateFile])

    expect(container.querySelector('.ams-alert')).toHaveFocus()
  })

  it('does not move focus to the Invalid Form Alert when a failed upload is deleted', () => {
    const { container } = render(<Attachments {...defaultProps} files={[existingFile]} />)

    const fileInput = screen.getByLabelText('File input')
    const uploadButton = screen.getByRole('button', {
      name: 'First question hint-text file-upload.buttonfile-upload.drop-area',
    })

    changeFileInputWithoutRestoringFocus(fileInput, [duplicateFile])

    changeFileInputWithoutRestoringFocus(fileInput, [duplicateFile])

    fileInput.focus()

    // The first button belongs to the existing file, the other two to the failed uploads
    const deleteButtons = screen.getAllByRole('button', { name: 'file-upload.action-button-delete existing.png' })

    fireEvent.click(deleteButtons[2])

    const alert = container.querySelector('.ams-alert')

    expect(screen.getAllByRole('button', { name: 'file-upload.action-button-delete existing.png' })).toHaveLength(2)
    expect(alert).toBeInTheDocument()
    expect(alert).not.toHaveFocus()
    expect(uploadButton).toHaveFocus()
  })

  it('renders a generic error Alert, focuses it and updates the document title when there is a generic error', () => {
    const { container } = render(<Attachments {...defaultProps} />)

    const fileInput = screen.getByLabelText('File input')

    const file2 = new File(['dummy content two'], 'example2.png', { type: 'image/png' })
    const file3 = new File(['dummy content three'], 'example3.png', { type: 'image/png' })
    const file4 = new File(['dummy content four'], 'example4.png', { type: 'image/png' })

    changeFileInputWithoutRestoringFocus(fileInput, [mockFile, file2, file3, file4])

    const alert = container.querySelector('.ams-alert')

    expect(alert).toHaveTextContent('errors.too-many-files.title')
    expect(alert).toHaveFocus()

    expect(document.title).toBe(`api-error-alert.heading - ${textAreaComponent.label} - organisation-name`)
  })

  it('announces a deleted file in a live region that is already present before the deletion', async () => {
    const user = userEvent.setup()

    const { container } = render(<Attachments {...defaultProps} />)

    // Screen readers only reliably announce changes to live regions that already exist in the DOM
    const liveRegionsBeforeDelete = Array.from(container.querySelectorAll('[aria-live]'))

    expect(screen.queryByText('delete-notification')).not.toBeInTheDocument()

    const fileInput = screen.getByLabelText('File input')

    await user.upload(fileInput, [mockFile])

    const deleteButton = await screen.findByRole('button', {
      name: `file-upload.action-button-delete ${mockFile.name}`,
    })

    await user.click(deleteButton)

    const notification = await screen.findByText('delete-notification')

    expect(notification).toHaveAttribute('aria-live', 'polite')
    expect(liveRegionsBeforeDelete).toContain(notification)
  })

  it('moves focus to the upload button when an existing file is deleted', async () => {
    const user = userEvent.setup()

    render(<Attachments {...defaultProps} files={[existingFile]} />)

    const uploadButton = screen.getByRole('button', {
      name: 'First question hint-text file-upload.buttonfile-upload.drop-area',
    })
    const deleteButton = screen.getByRole('button', {
      name: `file-upload.action-button-delete ${existingFile.fileName}`,
    })

    await user.click(deleteButton)

    expect(uploadButton).toHaveFocus()
  })

  it('cancels an in-progress upload and removes it from the file list with the cancel button', async () => {
    // This is more or less an integration test, to make sure the XHR reference from fileUploads is passed back to handleDelete correctly
    server.use(
      http.post(ENDPOINTS.POST_MELDING_BY_MELDING_ID_ATTACHMENT_MELDER, async () => {
        await delay('infinite')

        return HttpResponse.json({ id: 123 })
      }),
    )

    const abortSpy = vi.spyOn(XMLHttpRequest.prototype, 'abort')
    const user = userEvent.setup()

    render(<Attachments {...defaultProps} />)

    const fileInput = screen.getByLabelText('File input')

    await user.upload(fileInput, [mockFile])

    const cancelButton = await screen.findByRole('button', {
      name: `file-upload.action-button-cancel ${mockFile.name}`,
    })

    await user.click(cancelButton)

    const fileName = screen.queryByText(mockFile.name)

    expect(fileName).not.toBeInTheDocument()
    expect(abortSpy).toHaveBeenCalled()

    abortSpy.mockRestore()
  })

  it('shows a generic error Alert and logs the error to the console when delete request fails', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    server.use(
      http.delete(
        ENDPOINTS.DELETE_MELDING_BY_MELDING_ID_ATTACHMENT_BY_ATTACHMENT_ID,
        () => new HttpResponse('API error', { status: 404 }),
      ),
    )

    const user = userEvent.setup()

    const { container } = render(<Attachments {...defaultProps} />)

    const fileInput = screen.getByLabelText('File input')

    await user.upload(fileInput, [mockFile])

    const deleteButton = await screen.findByRole('button', {
      name: `file-upload.action-button-delete ${mockFile.name}`,
    })

    await user.click(deleteButton)

    const alert = container.querySelector('.ams-alert')

    await waitFor(() => expect(alert).toHaveTextContent('errors.delete-failed.title'))

    expect(consoleErrorSpy).toHaveBeenCalledWith('API error')

    consoleErrorSpy.mockRestore()
  })

  it('shows a generic error Alert when trying to navigate to the next page while an upload is in progress', async () => {
    server.use(
      http.post(ENDPOINTS.POST_MELDING_BY_MELDING_ID_ATTACHMENT_MELDER, async () => {
        await delay('infinite')

        return HttpResponse.json({ id: 123 })
      }),
    )

    const user = userEvent.setup()

    const { container } = render(<Attachments {...defaultProps} />)

    const fileInput = screen.getByLabelText('File input')

    await user.upload(fileInput, [mockFile])

    await screen.findByRole('button', { name: `file-upload.action-button-cancel ${mockFile.name}` })

    const submitButton = screen.getByRole('button', { name: 'submit-button' })

    await user.click(submitButton)

    const alert = container.querySelector('.ams-alert')

    expect(alert).toHaveTextContent('errors.upload-in-progress.title')
    expect(alert).toHaveTextContent('errors.upload-in-progress.description')
  })
})
