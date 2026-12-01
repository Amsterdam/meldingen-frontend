import type { StaticFormTextAreaComponentOutput } from './generated'

import { getStaticFormTextAreaComponents } from './getStaticFormTextAreaComponents'

const primary: StaticFormTextAreaComponentOutput = {
  autoExpand: false,
  description: '',
  input: true,
  key: 'primary',
  label: 'Description',
  maxCharCount: 0,
  position: 0,
  type: 'textarea',
}
const email = { ...primary, key: 'email-input' }
const phone = { ...primary, key: 'tel-input' }

describe('getStaticFormTextAreaComponents', () => {
  it('accepts a primary textarea', () => {
    expect(getStaticFormTextAreaComponents([primary], 'primary')).toEqual([primary])
  })

  it('accepts email and telephone textareas in order', () => {
    expect(getStaticFormTextAreaComponents([email, phone], 'contact')).toEqual([email, phone])
  })

  it('accepts an attachments textarea without restricting its key', () => {
    const attachment = { ...primary, key: 'attachments' }

    expect(getStaticFormTextAreaComponents([attachment], 'attachments')).toEqual([attachment])
  })

  it.each(['primary', 'contact', 'attachments'] as const)('rejects an empty %s form', (formType) => {
    expect(() => getStaticFormTextAreaComponents([], formType)).toThrow()
  })

  it.each(['primary', 'contact', 'attachments'] as const)(
    'rejects non-textarea components in a %s form',
    (formType) => {
      const components =
        formType === 'contact' ? [email, { ...phone, type: 'textfield' }] : [{ ...primary, type: 'textfield' }]

      expect(() => getStaticFormTextAreaComponents(components, formType)).toThrow()
    },
  )

  it('rejects a primary textarea with the wrong key', () => {
    expect(() => getStaticFormTextAreaComponents([email], 'primary')).toThrow('with key "primary"')
  })

  it.each([
    [phone, email],
    [email, email],
    [primary, phone],
  ])('rejects invalid contact keys or ordering (%j, %j)', (first, second) => {
    expect(() => getStaticFormTextAreaComponents([first, second], 'contact')).toThrow('in that order')
  })

  it('rejects extra attachments components instead of filtering them out', () => {
    expect(() => getStaticFormTextAreaComponents([primary, { ...primary, type: 'textfield' }], 'attachments')).toThrow(
      'exactly one textarea component',
    )
  })
})
