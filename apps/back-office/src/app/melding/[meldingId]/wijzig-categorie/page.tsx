import { getTranslations } from 'next-intl/server'
import { notFound, redirect } from 'next/navigation'

import { isReclassificationAllowed } from '../_utils/server'
import { ChangeCategory } from './ChangeCategory'
import { getClassification, getMeldingByMeldingId } from '~/app/_api-client/proxy'

type Props = Pick<PageProps<'/melding/[meldingId]/wijzig-categorie'>, 'params'>

export const generateMetadata = async () => {
  const t = await getTranslations('change-category')

  return { title: t('metadata.title') }
}

export default async ({ params }: Props) => {
  const { meldingId: meldingIdParams } = await params
  const meldingId = Number(meldingIdParams)

  const [{ data: melding, error: meldingError, response }, { data: classifications, error: classificationsError }] =
    await Promise.all([
      getMeldingByMeldingId({ path: { melding_id: meldingId } }),
      getClassification({ query: { limit: 0 } }),
    ])

  if (response?.status === 404) notFound()

  if (meldingError) throw new Error('Failed to fetch melding data.', { cause: meldingError })

  if (classificationsError) throw new Error('Failed to fetch classifications.')

  const isStateAllowed = isReclassificationAllowed(melding.state)

  if (!isStateAllowed) {
    redirect(`/melding/${meldingId}`)
  }

  return (
    <ChangeCategory
      classifications={classifications}
      key={JSON.stringify([meldingId, melding.classification?.id, melding.classification?.name])}
      meldingClassification={melding.classification}
      meldingId={meldingId}
      publicId={melding.public_id}
    />
  )
}
