import { cookies } from 'next/headers'

import type { ExistingFile } from '@meldingen/file-upload'

import { getMeldingByMeldingIdAttachmentsMelder } from '@meldingen/api-client'

import { getStaticFormByType } from '../_utils/getStaticFormByType'
import { Attachments } from './Attachments'
import { isTypeTextAreaComponent } from '~/app/_utils/isTypeTextAreaComponent'
import { COOKIES } from '~/constants'

export default async () => {
  const cookieStore = await cookies()
  // We check for the existence of these cookies in our proxy, so non-null assertion is safe here.
  const meldingId = cookieStore.get(COOKIES.ID)!.value
  const token = cookieStore.get(COOKIES.TOKEN)!.value

  const [staticForm, { data: attachmentData, error: attachmentError }] = await Promise.all([
    getStaticFormByType('attachments'),
    getMeldingByMeldingIdAttachmentsMelder({
      path: { melding_id: parseInt(meldingId, 10) },
      query: { token },
    }),
  ])

  const attachmentsForm = staticForm.components

  // A attachments form is always an array with 1 text area component, but TypeScript doesn't know that
  // We use a type guard here to make sure we're always working with the right type
  const filteredAttachmentsForm = attachmentsForm.filter(isTypeTextAreaComponent)

  if (!filteredAttachmentsForm[0].label) throw new Error('Attachments form label not found.')

  if (attachmentError) {
    // TODO: Log the error to an error reporting service
    // eslint-disable-next-line no-console
    console.error(attachmentError)
  }

  const attachments: ExistingFile[] =
    attachmentData?.map(({ id, original_filename }) => ({
      fileName: original_filename,
      serverId: id,
    })) ?? []

  // The upload hook initializes from files only once, so refreshed metadata must remount it.
  return (
    <Attachments
      files={attachments}
      formData={filteredAttachmentsForm}
      key={`${meldingId}:${attachments.map(({ serverId }) => serverId).join(',')}`}
      meldingId={parseInt(meldingId, 10)}
      token={token}
    />
  )
}
