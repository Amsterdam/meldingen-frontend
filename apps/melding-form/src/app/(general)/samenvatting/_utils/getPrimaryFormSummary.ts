import { getStaticFormByType } from '../../_utils/getStaticFormByType'

export const getPrimaryFormSummary = async (description: string) => {
  const primaryFormData = await getStaticFormByType('primary')

  const primaryForm = primaryFormData.components[0]

  return {
    data: { description, key: 'primary', term: primaryForm.label },
  }
}
