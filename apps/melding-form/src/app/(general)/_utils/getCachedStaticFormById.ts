import { cacheLife } from 'next/cache'

import { getStaticFormByStaticFormId } from '@meldingen/api-client'

export const getCachedStaticFormById = async (id: number) => {
  'use cache'

  cacheLife('hours')

  const { data, error } = await getStaticFormByStaticFormId({
    path: { static_form_id: id },
  })

  if (error) throw new Error('Failed to fetch static form data.', { cause: error })

  return data
}
