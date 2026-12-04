import { getCachedStaticFormById } from './getCachedStaticFormById'
import { getCachedStaticForms } from './getCachedStaticForms'

export const getStaticFormByType = async (type: string) => {
  const forms = await getCachedStaticForms()
  const formId = forms.find((form) => form.type === type)?.id

  if (!formId) throw new Error(`${type.charAt(0).toUpperCase()}${type.slice(1)} form id not found.`)

  return getCachedStaticFormById(formId)
}
