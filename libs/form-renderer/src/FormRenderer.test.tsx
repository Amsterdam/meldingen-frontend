import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import type { Props } from './FormRenderer'

import { FormRenderer } from './FormRenderer'
import { form } from './mocks/data'
import * as utils from './utils'

const defaultProps: Props = {
  action: vi.fn(),
  formComponents: form.components[0].components,
  panelTitle: form.components[0].title,
  previousAnswersByKey: {},
  submitButton: {
    isLoading: false,
    label: 'Submit',
    loadingLabel: 'Submitting...',
  },
}

const components = [
  { index: 0, name: 'TextInput', role: 'textbox' },
  { index: 1, name: 'TextArea', role: 'textbox' },
  { index: 2, name: 'CheckboxGroup', role: 'group' },
  { index: 3, name: 'Select', role: 'combobox' },
  { index: 4, name: 'RadioGroup', role: 'radiogroup' },
  { index: 5, name: 'TimeInputGroup', role: 'group' },
]

describe('FormRenderer', () => {
  it.each([false, true])(
    'does not reevaluate fields when typing an answer not used by conditions (conditional field: %s)',
    async (withConditionalField) => {
      const user = userEvent.setup()
      const shouldRender = vi.spyOn(utils, 'shouldRender')
      const action = vi.fn()
      const textArea = form.components[0].components[1]
      const dependent = {
        ...form.components[0].components[0],
        conditional: { eq: 'yes', show: true, when: 'previous-answer' },
      }

      render(
        <FormRenderer
          {...defaultProps}
          action={action}
          formComponents={withConditionalField ? [textArea, dependent] : [textArea]}
          previousAnswersByKey={{ 'previous-answer': 'yes' }}
        />,
      )
      shouldRender.mockClear()

      await user.type(screen.getByRole('textbox', { name: textArea.label }), 'A report')

      expect(shouldRender).not.toHaveBeenCalled()
      expect(screen.getByRole('status')).toHaveTextContent('8 van 100 tekens')

      await user.click(screen.getByRole('button', { name: 'Submit' }))

      expect(action).toHaveBeenCalledOnce()
      expect(action.mock.calls[0][0].get(textArea.key)).toBe('A report')
      shouldRender.mockRestore()
    },
  )

  it('removes hidden controller answers from chained conditions', async () => {
    const user = userEvent.setup()
    const textInput = form.components[0].components[0]
    const controller = { ...textInput, defaultValue: 'yes', key: 'controller', label: 'Controller' }
    const middle = {
      ...textInput,
      conditional: { eq: 'yes', show: true, when: 'controller' },
      defaultValue: 'yes',
      key: 'middle',
      label: 'Middle',
    }
    const dependent = {
      ...textInput,
      conditional: { eq: 'yes', show: true, when: 'middle' },
      key: 'dependent',
      label: 'Dependent',
    }

    render(
      <FormRenderer
        {...defaultProps}
        formComponents={[controller, middle, dependent]}
        previousAnswersByKey={{ middle: 'yes' }}
      />,
    )

    expect(screen.getByRole('textbox', { name: 'Dependent' })).toBeInTheDocument()

    await user.clear(screen.getByRole('textbox', { name: 'Controller' }))

    expect(screen.queryByRole('textbox', { name: 'Middle' })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Dependent' })).not.toBeInTheDocument()
  })

  it('renders a heading if there is more than one form component', () => {
    render(<FormRenderer {...defaultProps} />)

    const heading = screen.getByRole('heading', { name: form.components[0].title })

    expect(heading).toBeInTheDocument()
  })

  it('renders a form', () => {
    const { container } = render(<FormRenderer {...defaultProps} />)

    const formElement = container.querySelector('form')

    expect(formElement).toBeInTheDocument()
  })

  components.map(({ index, name, role }) => {
    it(`renders a ${name}`, () => {
      render(<FormRenderer {...defaultProps} />)

      const component = screen.getByRole(role, { name: form.components[0].components[index].label })

      expect(component).toBeInTheDocument()
    })
  })

  it('renders nothing if an unsupported component is passed', () => {
    const props: Props = {
      ...defaultProps,
      formComponents: [
        {
          ...form.components[0].components[0],
          type: 'unsupported',
        },
      ],
    }

    const { container } = render(<FormRenderer {...props} />)

    const component = container.querySelector('input, textarea')

    expect(component).not.toBeInTheDocument()
  })

  it('renders a submit button', () => {
    render(<FormRenderer {...defaultProps} />)

    const submitButton = screen.getByRole('button', { name: 'Submit' })

    expect(submitButton).toBeInTheDocument()
  })

  components.map(({ index, name }) => {
    it(`renders a ${name} with a heading if there is only 1 ${name}`, () => {
      const props: Props = {
        ...defaultProps,
        formComponents: [form.components[0].components[index]],
      }

      render(<FormRenderer {...props} />)

      const heading = screen.getByRole('heading', { name: form.components[0].components[index].label })

      expect(heading).toBeInTheDocument()
    })
  })

  components.map(({ index, name, role }) => {
    if (name === 'CheckboxGroup') {
      // Because of an NVDA bug, we need to add the description and error to the label of a Checkbox group
      it(`renders a CheckboxGroup with an error when there is one`, () => {
        render(
          <FormRenderer
            {...defaultProps}
            validationErrors={[{ key: form.components[0].components[index].key, message: 'Test error message' }]}
          />,
        )

        const component = screen.getByRole(role, {
          name: `${form.components[0].components[index].label} Invoerfout:Test error message`,
        })

        expect(component).toBeInTheDocument()
      })
    } else {
      it(`renders a ${name} with an error when there is one`, () => {
        render(
          <FormRenderer
            {...defaultProps}
            validationErrors={[{ key: form.components[0].components[index].key, message: 'Test error message' }]}
          />,
        )

        const component = screen.getByRole(role, {
          description: 'Invoerfout:Test error message',
          name: form.components[0].components[index].label,
        })

        expect(component).toBeInTheDocument()
      })
    }
  })

  it('returns an empty string when the Checkbox in a TimeInput is clicked', async () => {
    const user = userEvent.setup()

    const timeInput = {
      ...form.components[0].components[5],
      defaultValue: '10:00',
      key: 'time-input',
      label: 'Time Input',
    }

    render(<FormRenderer {...defaultProps} formComponents={[timeInput]} />)

    const input = screen.getByDisplayValue('10:00')

    await user.click(screen.getByRole('checkbox', { name: 'Weet ik niet' }))

    expect(input).toHaveValue('')
  })

  it('does not render a component when shouldRender returns false, and renders it after onChange updates values (string)', async () => {
    const user = userEvent.setup()

    const controller = {
      ...form.components[0].components[0],
      key: 'controller',
      label: 'Controller',
    }

    const dependent = {
      ...form.components[0].components[0],
      conditional: {
        eq: 'yes',
        show: true,
        when: 'controller',
      },
      key: 'dependent',
      label: 'Dependent',
    }

    render(<FormRenderer {...defaultProps} formComponents={[controller, dependent]} />)

    expect(screen.queryByRole('textbox', { name: 'Dependent' })).not.toBeInTheDocument()

    const controllerInput = screen.getByRole('textbox', { name: 'Controller' })

    await user.type(controllerInput, 'yes')

    expect(screen.getByRole('textbox', { name: 'Dependent' })).toBeInTheDocument()
  })

  it('renders a conditional component after onChange updates values for a checkbox group (string[])', async () => {
    const user = userEvent.setup()

    const checkboxGroup = {
      ...form.components[0].components[2],
      key: 'checkboxGroup',
      label: 'Checkbox Group',
    }

    const dependent = {
      ...form.components[0].components[0],
      conditional: {
        eq: 'one',
        show: true,
        when: 'checkboxGroup',
      },
      key: 'dependent',
      label: 'Dependent',
    }

    render(<FormRenderer {...defaultProps} formComponents={[checkboxGroup, dependent]} />)

    expect(screen.queryByRole('textbox', { name: 'Dependent' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: 'One' }))

    expect(screen.getByRole('textbox', { name: 'Dependent' })).toBeInTheDocument()
  })

  it('does not render a component when previousAnswersByKey does not meet the condition', () => {
    const dependent = {
      ...form.components[0].components[0],
      conditional: {
        eq: 'yes',
        show: true,
        when: 'previous-answer',
      },
      key: 'dependent-prev',
      label: 'Dependent Previous',
    }

    render(
      <FormRenderer
        {...defaultProps}
        formComponents={[dependent]}
        previousAnswersByKey={{ 'previous-answer': 'no' }}
      />,
    )

    expect(screen.queryByRole('textbox', { name: 'Dependent Previous' })).not.toBeInTheDocument()
  })

  it('renders a component when previousAnswersByKey meets the condition', () => {
    const dependent = {
      ...form.components[0].components[0],
      conditional: {
        eq: 'yes',
        show: true,
        when: 'previous-answer',
      },
      key: 'dependent-prev',
      label: 'Dependent Previous',
    }

    render(
      <FormRenderer
        {...defaultProps}
        formComponents={[dependent]}
        previousAnswersByKey={{ 'previous-answer': 'yes' }}
      />,
    )

    expect(screen.getByRole('textbox', { name: 'Dependent Previous' })).toBeInTheDocument()
  })
})
