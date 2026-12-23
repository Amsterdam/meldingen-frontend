import { unstable_cache } from 'next/cache'

import { getStaticForm } from '@meldingen/api-client'

import { ONE_HOUR_IN_SECONDS } from '~/constants'

export const getCachedStaticForms = unstable_cache(
  async () => {
    const { data, error } = await getStaticForm()

    if (error) throw new Error('Failed to fetch static forms.', { cause: error })

    return data
  },
  ['static-forms'],
  { revalidate: ONE_HOUR_IN_SECONDS },
)
