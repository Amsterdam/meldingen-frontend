import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'

import { FileUpload } from './FileUpload'

// TODO: Anything to do with DataTransfer is not currently tested, because DataTransfer is not mocked in jsdom.

describe('FileUpload', () => {
  it('renders button and texts', () => {
    render(<FileUpload button={{ text: 'Button text' }} dropAreaText="Drop area text" onChange={vi.fn()} />)

    const button = screen.getByRole('button', { name: 'Button textDrop area text' })

    expect(button).toBeInTheDocument()
  })

  it('prevents default on drop', () => {
    const onChange = vi.fn()

    render(<FileUpload onChange={onChange} />)

    const button = screen.getByRole('button')

    // fireEvent.drop does not call onChange, so we must call the handler directly
    const event = new Event('drop', { bubbles: true, cancelable: true })
    event.preventDefault = vi.fn()
    button.dispatchEvent(event)

    expect(event.preventDefault).toHaveBeenCalled()
  })

  it('prevents default on drag over', () => {
    const onChange = vi.fn()

    render(<FileUpload onChange={onChange} />)

    const button = screen.getByRole('button')

    const event = new Event('dragover', { bubbles: true, cancelable: true })
    event.preventDefault = vi.fn()
    button.dispatchEvent(event)

    expect(event.preventDefault).toHaveBeenCalled()
  })

  it('calls click on file input when button is clicked', async () => {
    const user = userEvent.setup()

    const onChange = vi.fn()

    render(<FileUpload onChange={onChange} />)

    const input = screen.getByLabelText('File input')
    const button = screen.getByRole('button')

    // Spy on the input's click method
    const clickSpy = vi.spyOn(input, 'click')

    await user.click(button)

    expect(clickSpy).toHaveBeenCalled()
  })

  it('disables the button and the file input', () => {
    render(<FileUpload disabled onChange={vi.fn()} />)

    expect(screen.getByRole('button')).toBeDisabled()
    expect(screen.getByLabelText('File input')).toBeDisabled()
  })

  it('ignores dropped files when disabled', () => {
    const onChange = vi.fn()

    render(<FileUpload disabled onChange={onChange} />)

    // jsdom does not have DataTransfer, so we pass the properties that the drop handler uses
    const { files } = screen.getByLabelText<HTMLInputElement>('File input')

    fireEvent.drop(screen.getByRole('button'), { dataTransfer: { files, types: ['Files'] } })

    expect(onChange).not.toHaveBeenCalled()
  })

  it('supports ref in React', () => {
    const ref = createRef<HTMLInputElement>()

    render(<FileUpload ref={ref} />)

    const input = screen.getByLabelText('File input')

    expect(ref.current).toBe(input)
  })
})
