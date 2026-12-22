import { unstable_cache } from 'next/cache'

import { getStaticForm } from '@meldingen/api-client'

const ONE_HOUR_IN_SECONDS = 3600

export const getCachedStaticForms = unstable_cache(
  async () => {
    const { data, error } = await getStaticForm()

    if (error) throw new Error('Failed to fetch static forms.', { cause: error })

    return data
  },
  ['static-forms'],
  { revalidate: ONE_HOUR_IN_SECONDS },
)
