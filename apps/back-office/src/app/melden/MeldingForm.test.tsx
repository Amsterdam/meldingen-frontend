import type { Mock } from 'vitest'

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useActionState } from 'react'

import type { StaticFormTextAreaComponentOutput } from '@meldingen/api-client'

import { MeldingForm } from './MeldingForm'
import Page from './page'
import { classifications, textAreaComponent } from '~/mocks/data'

const getClassificationInput = () => screen.getByLabelText('label', { selector: 'input' })
const getSourceSelect = () => screen.getByLabelText('label', { selector: 'select' })

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...(typeof actual === 'object' ? actual : {}),
    useActionState: vi.fn().mockReturnValue([{}, vi.fn(), false]),
  }
})

const defaultProps = {
  classifications,
  labels: [
    { created_at: '2024-01-01', id: 1, name: 'Label 1', updated_at: '2024-01-01' },
    { created_at: '2024-01-02', id: 2, name: 'Label 2', updated_at: '2024-01-02' },
  ],
  primaryTextArea: { description: 'Some description', label: 'Some label' } as StaticFormTextAreaComponentOutput,
  sources: [
    { created_at: '2024-01-01', id: 1, name: 'Source 1', updated_at: '2024-01-01' },
    { created_at: '2024-01-02', id: 2, name: 'Source 2', updated_at: '2024-01-02' },
  ],
}

describe('MeldingForm', () => {
  it('renders', () => {
    render(<MeldingForm {...defaultProps} />)

    const heading = screen.getByRole('heading', { name: 'visually-hidden-title' })
    const input = screen.getByRole('textbox', { name: 'Some label' })
    const description = screen.getByText('Some description')
    const submitButton = screen.getByRole('button', { name: 'submit-button' })

    expect(heading).toBeInTheDocument()
    expect(input).toBeInTheDocument()
    expect(description).toBeInTheDocument()
    expect(submitButton).toBeInTheDocument()
    expect(document.title).toBe('metadata.title')
  })

  it('renders an API error alert with the correct document title when there is an API error', () => {
    ;(useActionState as Mock).mockReturnValueOnce([{ apiError: 'Test error message' }, vi.fn(), false])

    const { container } = render(<MeldingForm {...defaultProps} />)

    const alert = container.querySelector('.ams-alert')

    expect(alert).toBeInTheDocument()
    expect(document.title).toBe('api-error-alert.heading - metadata.title')
  })

  it('renders an Invalid Form Alert with the correct document title when there are validation errors', () => {
    ;(useActionState as Mock).mockReturnValueOnce([
      { validationErrors: [{ key: 'key1', message: 'Test error message' }] },
      vi.fn(),
      false,
    ])

    render(<MeldingForm {...defaultProps} />)

    const link = screen.getByRole('link', { name: 'Test error message' })

    expect(link).toBeInTheDocument()
    expect(link).toHaveAttribute('href', '#key1')
    expect(document.title).toBe('document-title-error-count-prefix metadata.title')
  })

  it('restores the base document title when an API error is resolved', () => {
    vi.mocked(useActionState).mockReturnValueOnce([{ apiError: 'Test error message' }, vi.fn(), false])

    const { rerender } = render(<MeldingForm {...defaultProps} />)

    expect(document.title).toBe('api-error-alert.heading - metadata.title')

    rerender(<MeldingForm {...defaultProps} />)

    expect(document.title).toBe('metadata.title')
  })

  it('renders an error message connected to the primary text area when there is a validation error for the primary field', () => {
    ;(useActionState as Mock).mockReturnValueOnce([
      { validationErrors: [{ key: 'primary', message: 'Primary field error' }] },
      vi.fn(),
      false,
    ])

    render(<MeldingForm {...defaultProps} />)

    const input = screen.getByRole('textbox', { name: 'Some label' })

    expect(input).toHaveAccessibleDescription('Some description Invoerfout:Primary field error')
  })

  it('prefills the text area from formData when the action returns formData', () => {
    const formData = new FormData()

    formData.set('primary', 'Prefilled text')
    ;(useActionState as Mock).mockReturnValueOnce([{ formData }, vi.fn(), false])

    render(<MeldingForm {...defaultProps} />)

    const input = screen.getByRole('textbox', { name: 'Some label' })

    expect(input).toHaveValue('Prefilled text')
  })

  it('prefills the text area from defaultValues when provided and there is no formData', () => {
    render(<MeldingForm {...defaultProps} defaultValues={{ primary: 'Default value' }} />)

    const input = screen.getByRole('textbox', { name: 'Some label' })

    expect(input).toHaveValue('Default value')
  })

  it('does not retain the previous report when navigating to a new report form', async () => {
    const { container, rerender } = render(
      await Page({ searchParams: Promise.resolve({ id: '123', token: 'test-token' }) }),
    )

    expect(container.querySelector('input[name="prefetchedMelding"]')).toBeInTheDocument()

    rerender(await Page({ searchParams: Promise.resolve({}) }))

    expect(screen.getByRole('textbox', { name: textAreaComponent.label })).toHaveValue('')
    expect(container.querySelector('input[name="prefetchedMelding"]')).not.toBeInTheDocument()
  })

  it('falls back to an empty text area when there is no formData and no defaultValues', () => {
    render(<MeldingForm {...defaultProps} />)

    const input = screen.getByRole('textbox', { name: 'Some label' })

    expect(input).toHaveValue('')
  })

  it('renders an error message connected to the classification input when there is a classification validation error', () => {
    ;(useActionState as Mock).mockReturnValueOnce([
      { validationErrors: [{ key: 'classificationQuery', message: 'Classification error' }] },
      vi.fn(),
      false,
    ])

    render(<MeldingForm {...defaultProps} />)

    const input = getClassificationInput()

    expect(input).toHaveAccessibleDescription('Invoerfout:Classification error')
  })

  it('links the classification validation error in the invalid form alert to the classification input', () => {
    ;(useActionState as Mock).mockReturnValueOnce([
      { validationErrors: [{ key: 'classificationQuery', message: 'Classification error' }] },
      vi.fn(),
      false,
    ])

    render(<MeldingForm {...defaultProps} />)

    const link = screen.getByRole('link', { name: 'Classification error' })
    const input = getClassificationInput()

    expect(link).toHaveAttribute('href', `#${input.id}`)
    expect(input).toHaveAccessibleDescription('Invoerfout:Classification error')
  })

  it('prefills the classification input from formData when the action returns formData', () => {
    const formData = new FormData()

    formData.set('classificationQuery', 'Category 2')
    ;(useActionState as Mock).mockReturnValueOnce([{ formData }, vi.fn(), false])

    render(<MeldingForm {...defaultProps} />)

    expect(getClassificationInput()).toHaveValue('Category 2')
  })

  it('prefills the classification input from defaultValues when provided and there is no formData', () => {
    render(<MeldingForm {...defaultProps} defaultValues={{ classificationQuery: 'Category 1' }} />)

    expect(getClassificationInput()).toHaveValue('Category 1')
  })

  it('falls back to the prefetched classification when there is no formData and no classification default value', () => {
    render(
      <MeldingForm
        {...defaultProps}
        existingMelding={{
          classificationId: 2,
          classificationName: 'Category 2',
          createdAt: '2024-01-01',
          id: 1,
          publicId: 'ABC-123',
          token: 'token',
        }}
      />,
    )

    expect(getClassificationInput()).toHaveValue('Category 2')
  })

  it('falls back to an empty classification input when there is no formData, defaultValues, or prefetched classification', () => {
    render(<MeldingForm {...defaultProps} />)

    expect(getClassificationInput()).toHaveValue('')
  })

  it('renders an error message connected to the source select input when there is a validation error for the source field', () => {
    ;(useActionState as Mock).mockReturnValueOnce([
      { validationErrors: [{ key: 'source', message: 'Source field error' }] },
      vi.fn(),
      false,
    ])

    render(<MeldingForm {...defaultProps} />)

    const input = getSourceSelect()

    expect(input).toHaveAccessibleDescription('Invoerfout:Source field error')
  })

  it('prefills the source select input from formData when the action returns formData', () => {
    const formData = new FormData()

    formData.set('source', '2')
    ;(useActionState as Mock).mockReturnValueOnce([{ formData }, vi.fn(), false])

    render(<MeldingForm {...defaultProps} />)

    expect(getSourceSelect()).toHaveValue('2')
  })

  it('prefills the source select input from defaultValues when provided and there is no formData', () => {
    render(<MeldingForm {...defaultProps} defaultValues={{ source: '1' }} />)

    expect(getSourceSelect()).toHaveValue('1')
  })

  it('falls back to an empty source select input when there is no formData and no defaultValues', () => {
    render(<MeldingForm {...defaultProps} />)

    expect(getSourceSelect()).toHaveValue('')
  })

  it('prefills urgency from formData when the action returns formData', () => {
    const formData = new FormData()

    formData.set('urgency', '1')
    ;(useActionState as Mock).mockReturnValueOnce([{ formData }, vi.fn(), false])

    render(<MeldingForm {...defaultProps} />)

    expect(screen.getByRole('radio', { name: 'urgency.1' })).toBeChecked()
  })

  it('prefills urgency from defaultValues when provided and there is no formData', () => {
    render(<MeldingForm {...defaultProps} defaultValues={{ urgency: -1 }} />)

    expect(screen.getByRole('radio', { name: 'urgency.-1' })).toBeChecked()
  })

  it('falls back to "medium" urgency when there is no formData and no defaultValues', () => {
    render(<MeldingForm {...defaultProps} />)

    expect(screen.getByRole('radio', { name: 'urgency.0' })).toBeChecked()
  })

  it('prefills labels from formData when the action returns formData', () => {
    const formData = new FormData()

    formData.append('labels', '1')
    formData.append('labels', '2')
    ;(useActionState as Mock).mockReturnValueOnce([{ formData }, vi.fn(), false])

    render(<MeldingForm {...defaultProps} />)

    const option1 = screen.getByRole('checkbox', { name: 'Label 1' })
    const option2 = screen.getByRole('checkbox', { name: 'Label 2' })

    expect(option1).toBeChecked()
    expect(option2).toBeChecked()
  })

  it('prefills labels from defaultValues when provided and there is no formData', () => {
    render(<MeldingForm {...defaultProps} defaultValues={{ labels: [1] }} />)

    expect(screen.getByRole('checkbox', { name: 'Label 1' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Label 2' })).not.toBeChecked()
  })

  it('prefills note from formData when the action returns formData', async () => {
    const formData = new FormData()

    formData.set('addNote', 'Prefilled note')
    ;(useActionState as Mock).mockReturnValueOnce([{ formData }, vi.fn(), false])

    render(<MeldingForm {...defaultProps} />)

    expect(await screen.findByRole('toolbar')).toBeInTheDocument()

    const noteInput = screen.getByRole('textbox', { name: 'label (niet verplicht)' })

    expect(noteInput).toHaveTextContent('Prefilled note')
  })

  it('prefills note from defaultValues when provided and there is no formData', async () => {
    render(<MeldingForm {...defaultProps} defaultValues={{ note: 'Existing note' }} />)

    expect(await screen.findByRole('toolbar')).toBeInTheDocument()

    const noteInput = screen.getByRole('textbox', { name: 'label (niet verplicht)' })

    expect(noteInput).toHaveTextContent('Existing note')
  })

  it('renders an error message connected to the note text area when there is a validation error for the note field', async () => {
    ;(useActionState as Mock).mockReturnValueOnce([
      { validationErrors: [{ key: 'addNote', message: 'Note error' }] },
      vi.fn(),
      false,
    ])

    render(<MeldingForm {...defaultProps} />)

    expect(await screen.findByRole('toolbar')).toBeInTheDocument()

    const input = screen.getByRole('textbox', { name: 'label (niet verplicht)' })

    expect(input).toHaveAccessibleDescription('Invoerfout:Note error')
  })

  it('submits the form when the submit button is clicked', async () => {
    const user = userEvent.setup()
    const mockFormAction = vi.fn()

    ;(useActionState as Mock).mockReturnValueOnce([{}, mockFormAction, false])

    render(<MeldingForm {...defaultProps} />)

    await user.click(screen.getByRole('button', { name: 'submit-button' }))

    expect(mockFormAction).toHaveBeenCalled()
  })
})
