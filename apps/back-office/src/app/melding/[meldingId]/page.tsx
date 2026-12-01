import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { getMeldingTitle } from './_utils/getMeldingTitle'
import {
  getAdditionalQuestionsData,
  getAssetsData,
  getAttachmentsData,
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

  const { data, error, response } = await getMeldingByMeldingId({ path: { melding_id: meldingId } })

  if (response?.status === 404) notFound()

  if (error) {
    throw new Error('Failed to fetch melding.', { cause: error })
  }

  const [additionalQuestions, attachments, { assets, assetsTerm }, { data: notes, error: notesError }] =
    await Promise.all([
      getAdditionalQuestionsData(meldingId),
      getAttachmentsData(meldingId, 'thumbnail'),
      getAssetsData(data, meldingId),
      getMeldingByMeldingIdNote({
        path: { melding_id: meldingId },
        query: { sort: '["created_at","DESC"]' },
      }),
    ])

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
      attachments={attachments}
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
