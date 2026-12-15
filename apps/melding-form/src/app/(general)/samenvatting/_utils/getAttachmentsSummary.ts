import { getMeldingByMeldingIdAttachmentsMelder } from '@meldingen/api-client'

export const getAttachmentsSummary = async (label: string, meldingId: string, token: string) => {
  const { data, error } = await getMeldingByMeldingIdAttachmentsMelder({
    path: { melding_id: parseInt(meldingId, 10) },
    query: { token },
  })

  if (error) throw new Error('Failed to fetch attachments data.')

  const attachments = data.map(({ id, original_filename }) => ({
    fileName: original_filename,
    previewUrl: `/bijlage/${id}/thumbnail`,
  }))

  return { files: attachments, key: 'attachments', term: label }
}
