import { unstable_cache } from 'next/cache'

import { getStaticFormByStaticFormId } from '@meldingen/api-client'

const ONE_HOUR_IN_SECONDS = 3600

// The id argument is automatically part of the cache key.
export const getCachedStaticFormById = unstable_cache(
  async (id: number) => {
    const { data, error } = await getStaticFormByStaticFormId({
      path: { static_form_id: id },
    })

    if (error) throw new Error('Failed to fetch static form data.', { cause: error })

    return data
  },
  ['static-form-by-id'],
  { revalidate: ONE_HOUR_IN_SECONDS },
)
