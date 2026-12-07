import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { getMeldingTitle } from './_utils/getMeldingTitle'
import {
  getAdditionalQuestionsData,
  getAssetsData,
  getContactData,
  getLocationData,
  getMeldingData,
  getOverviewHref,
} from './_utils/server'
import { Detail } from './Detail'
import { getMeldingByMeldingId, getMeldingByMeldingIdNote } from '~/app/_api-client/proxy'

type Props = Pick<PageProps<'/melding/[meldingId]'>, 'params'>

export const generateMetadata = async ({ params }: Props) => {
  const { meldingId } = await params

  // absolute ignores the title template defined in the layout.tsx
  return { title: { absolute: await getMeldingTitle(meldingId) } }
}

export default async ({ params }: Props) => {
  const { meldingId: meldingParams } = await params
  const meldingId = Number(meldingParams)

  const t = await getTranslations()

  // Observe early failures while preserving the main report's 404/error handling.
  const additionalDataPromise = Promise.allSettled([
    getAdditionalQuestionsData(meldingId),
    getMeldingByMeldingIdNote({
      path: { melding_id: meldingId },
      query: { sort: '["created_at","DESC"]' },
    }),
  ])

  const { data, error, response } = await getMeldingByMeldingId({ path: { melding_id: meldingId } })

  if (response?.status === 404) notFound()

  if (error) {
    throw new Error('Failed to fetch melding.', { cause: error })
  }

  const [[additionalQuestionsResult, notesResult], { assets, assetsTerm }] = await Promise.all([
    additionalDataPromise,
    getAssetsData(data, meldingId),
  ])

  if (additionalQuestionsResult.status === 'rejected') throw additionalQuestionsResult.reason
  if (notesResult.status === 'rejected') throw notesResult.reason

  const additionalQuestions = additionalQuestionsResult.value
  const { data: notes, error: notesError } = notesResult.value

  if (notesError) throw new Error('Failed to fetch notes.')

  const additionalQuestionsWithMeldingText = [
    {
      description: data.text,
      key: 'text',
      term: t('detail.melding-text'),
    },
    ...additionalQuestions,
  ]

  const contact = getContactData(data, t)
  const location = getLocationData(data, t)
  const meldingData = getMeldingData(data, t)
  const overviewHref = await getOverviewHref()

  return (
    <Detail
      additionalQuestionsWithMeldingText={additionalQuestionsWithMeldingText}
      assets={assets}
      assetsTerm={assetsTerm}
      contact={contact}
      location={location}
      meldingData={meldingData}
      meldingId={meldingId}
      notesCount={notes?.length}
      overviewHref={overviewHref}
      publicId={data.public_id}
    />
  )
}
