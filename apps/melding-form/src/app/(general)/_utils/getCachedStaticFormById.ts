import { unstable_cache } from 'next/cache'

import { getStaticFormByStaticFormId } from '@meldingen/api-client'

import { ONE_HOUR_IN_SECONDS } from '~/constants'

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
