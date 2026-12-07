import { cacheLife } from 'next/cache'

import { getStaticForm } from '@meldingen/api-client'

export const getCachedStaticForms = async () => {
  'use cache'

  cacheLife('hours')

  const { data, error } = await getStaticForm()

  if (error) throw new Error('Failed to fetch static forms.', { cause: error })

  return data
}
