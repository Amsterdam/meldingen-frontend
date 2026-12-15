import { cacheLife } from 'next/cache'

import { getFormClassificationByClassificationId } from '@meldingen/api-client'

export const getCachedFormByClassificationId = async (classificationId: number) => {
  'use cache'

  cacheLife('hours')

  const { data, error } = await getFormClassificationByClassificationId({
    path: { classification_id: classificationId },
  })

  if (error) throw new Error('Failed to fetch form by classification.', { cause: error })

  return data
}
