import { cookies } from 'next/headers'

import type { ExistingFile } from '@meldingen/file-upload'

import {
  getMeldingByMeldingIdAttachmentByAttachmentIdDownload,
  getMeldingByMeldingIdAttachmentsMelder,
  getStaticForm,
  getStaticFormByStaticFormId,
} from '@meldingen/api-client'

import { Attachments } from './Attachments'
import { isTypeTextAreaComponent } from '~/app/_utils/isTypeTextAreaComponent'
import { COOKIES } from '~/constants'

export default async () => {
  const [cookieStore, { data: staticFormsData, error: staticFormsError }] = await Promise.all([
    cookies(),
    getStaticForm(),
  ])
  // We check for the existence of these cookies in our proxy, so non-null assertion is safe here.
  const meldingId = cookieStore.get(COOKIES.ID)!.value
  const token = cookieStore.get(COOKIES.TOKEN)!.value

  if (staticFormsError) throw new Error('Failed to fetch static forms.')

  const attachmentsFormId = staticFormsData.find((form) => form.type === 'attachments')?.id

  if (!attachmentsFormId) throw new Error('Attachments form id not found.')

  const [{ data: staticForm, error: staticFormError }, { data: attachmentData, error: attachmentError }] =
    await Promise.all([
      getStaticFormByStaticFormId({
        path: { static_form_id: attachmentsFormId },
      }),
      getMeldingByMeldingIdAttachmentsMelder({
        path: { melding_id: parseInt(meldingId, 10) },
        query: { token },
      }),
    ])

  if (staticFormError) throw new Error('Failed to fetch attachments form data.')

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

  // TODO: we're fetching the attachments on the server here, which means we have to wait for all downloads to finish before we can render the page.
  // We should probably implement a different approach where we fetch the attachments on the client after the page has loaded.
  const attachments = attachmentData
    ? await Promise.all(
        attachmentData.map(async ({ id, original_filename }): Promise<ExistingFile> => {
          const { data, error } = await getMeldingByMeldingIdAttachmentByAttachmentIdDownload({
            path: { attachment_id: id, melding_id: parseInt(meldingId, 10) },
            query: { token, type: 'thumbnail' },
          })

          // The call returns an error if the download is not ready yet.
          // We should not throw an error in that case, but just show the file name without the image.
          if (error) {
            // TODO: Log the error to an error reporting service
            // eslint-disable-next-line no-console
            console.error(error)
          }

          // Returning blob instead of File since the File api is not available in Node.js
          return {
            blob: data,
            fileName: original_filename,
            serverId: id,
          }
        }),
      )
    : []

  return (
    <Attachments
      files={attachments}
      formData={filteredAttachmentsForm}
      meldingId={parseInt(meldingId, 10)}
      token={token}
    />
  )
}
