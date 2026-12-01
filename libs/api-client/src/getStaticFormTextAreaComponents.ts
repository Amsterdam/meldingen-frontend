import type { StaticFormOutput, StaticFormTextAreaComponentOutput } from './generated'

const errorMessages = {
  attachments: 'Attachments form must contain exactly one textarea component.',
  contact:
    'Contact form must contain exactly two textarea components with keys "email-input" and "tel-input", in that order.',
  primary: 'Primary form must contain exactly one textarea component with key "primary".',
}

export const getStaticFormTextAreaComponents = (
  components: StaticFormOutput['components'],
  formType: keyof typeof errorMessages,
): StaticFormTextAreaComponentOutput[] => {
  const expectedCount = formType === 'contact' ? 2 : 1

  if (
    components.length !== expectedCount ||
    !components.every((component): component is StaticFormTextAreaComponentOutput => component.type === 'textarea')
  ) {
    throw new Error(errorMessages[formType])
  }

  if (
    (formType === 'primary' && components[0].key !== 'primary') ||
    (formType === 'contact' && (components[0].key !== 'email-input' || components[1].key !== 'tel-input'))
  ) {
    throw new Error(errorMessages[formType])
  }

  return components
}
