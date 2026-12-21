import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { UpdateNote } from './UpdateNote'
import { getMeldingByMeldingIdNoteByNoteId } from '~/app/_api-client/proxy'

type Props = Pick<PageProps<'/melding/[meldingId]/notities/[noteId]/wijzigen'>, 'params'>

export const generateMetadata = async () => {
  const t = await getTranslations('update-note')

  return { title: t('metadata.title') }
}

export default async ({ params }: Props) => {
  const { meldingId: meldingIdParams, noteId: noteIdParams } = await params
  const meldingId = Number(meldingIdParams)
  const noteId = Number(noteIdParams)

  const { data, error, response } = await getMeldingByMeldingIdNoteByNoteId({
    path: { melding_id: meldingId, note_id: noteId },
  })

  if (response?.status === 404) notFound()

  if (error) throw new Error('Failed to fetch note.', { cause: error })

  return <UpdateNote key={JSON.stringify([meldingId, noteId, data.text])} meldingId={meldingId} note={data} />
}
