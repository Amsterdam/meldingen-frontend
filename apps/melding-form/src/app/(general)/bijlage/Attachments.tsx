'use client'

import { Paragraph } from '@amsterdam/design-system-react'
import { clsx } from 'clsx'
import { useTranslations } from 'next-intl'
import Form from 'next/form'
import { useActionState, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'

import type { StaticFormTextAreaComponentOutput } from '@meldingen/api-client'
import type { ErroredFileUpload, ExistingFile, FileUploadState } from '@meldingen/file-upload'

import { deleteMeldingByMeldingIdAttachmentByAttachmentId } from '@meldingen/api-client'
import { FileList, FileUpload, useFileUploads } from '@meldingen/file-upload'
import { getAriaDescribedBy } from '@meldingen/form-renderer'
import { MarkdownToHtml } from '@meldingen/markdown-to-html'
import { Alert, Column, FocusableAlert, Heading, ResponsiveSubmitButton } from '@meldingen/ui'

import type { FormState } from '~/types'

import { useDocumentTitleOnError } from '../_utils'
import { AttachmentListItem } from './_components/AttachmentListItem/AttachmentListItem'
import { submitAttachmentsForm } from './actions'
import { ApiErrorAlert, BackLink, InvalidFormAlert } from '~/app/_components'
import { TOP_ANCHOR_ID } from '~/constants'
import { clientEnv } from '~/env/client'

import styles from './Attachments.module.css'

const MAX_SUCCESSFUL_UPLOADS = 3
const MAX_UPLOAD_ATTEMPTS = 10

export const MAX_ATTACHMENT_SIZE_BYTES = 20 * 1024 * 1024

export type Props = {
  files: ExistingFile[]
  formData: StaticFormTextAreaComponentOutput[]
  meldingId: number
  token: string
}

const deleteAttachment = async (meldingId: number, token: string, serverId: number) => {
  const { error } = await deleteMeldingByMeldingIdAttachmentByAttachmentId({
    path: {
      attachment_id: serverId,
      melding_id: meldingId,
    },
    query: { token },
  })

  if (error) {
    // TODO: Log the error to an error reporting service
    // eslint-disable-next-line no-console
    console.error(error)
  }

  return { error }
}

// Returns false on the server and during hydration, and true as soon as React handles events.
const useIsHydrated = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )

const initialState: Pick<FormState, 'apiError'> = {}

const isErroredFileUpload = (upload: FileUploadState): upload is ErroredFileUpload => upload.status === 'error'

export const Attachments = ({ files, formData, meldingId, token }: Props) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const fileUploadId = useId()

  // The upload and delete buttons do not work until React has started, so we disable them until then.
  const isHydrated = useIsHydrated()

  const t = useTranslations('attachments')
  const tShared = useTranslations('shared')

  const [{ apiError }, formAction, isPending] = useActionState(submitAttachmentsForm, initialState)
  const [invalidFormAlertFocusKey, setInvalidFormAlertFocusKey] = useState<string[]>([])

  const { deletedFileName, fileUploads, genericError, handleDelete, handleSubmit, handleUpload } = useFileUploads({
    deleteAttachment: (serverId: number) => deleteAttachment(meldingId, token, serverId),
    existingFiles: files,
    idPrefix: t('file-upload.id-prefix'),
    inputRef,
    maxFileSizeBytes: MAX_ATTACHMENT_SIZE_BYTES,
    maxSuccessfulUploads: MAX_SUCCESSFUL_UPLOADS,
    maxUploadAttempts: MAX_UPLOAD_ATTEMPTS,
    uploadUrl: `${clientEnv.NEXT_PUBLIC_BACKEND_BASE_URL}/melding/${meldingId}/attachment/melder?token=${encodeURIComponent(token)}`,
  })

  const handleOnDelete = (id: string, name: string, xhr?: XMLHttpRequest, serverId?: number) => {
    // Move focus to a surviving control before deletion removes the active button.
    const uploadButton = document.getElementById(fileUploadId)

    if (uploadButton instanceof HTMLButtonElement) {
      uploadButton.focus()
    }

    handleDelete(id, name, xhr, serverId)
  }

  const erroredFileUploads = fileUploads.filter(isErroredFileUpload)
  const erroredFileUploadIds = erroredFileUploads.map(({ id }) => id)

  // Only update when a new upload fails, so deleting a failed upload does not refocus the alert
  if (erroredFileUploadIds.some((id) => !invalidFormAlertFocusKey.includes(id))) {
    setInvalidFormAlertFocusKey(erroredFileUploadIds)
  }

  const validationErrors = erroredFileUploads.map(({ errorMessage, id }) => ({
    key: id,
    message: t(errorMessage),
  }))

  const { description, label } = formData[0]

  // Update document title when there are API, validation or generic errors
  const baseDocumentTitle = `${label} - ${tShared('organisation-name')}`
  const documentTitle = useDocumentTitleOnError({
    baseDocumentTitle,
    hasApiError: Boolean(apiError) || Boolean(genericError),
    validationErrorCount: validationErrors.length,
  })

  useEffect(() => {
    // TODO: Log the error to an error reporting service
    // eslint-disable-next-line no-console
    if (apiError) console.error(apiError)
  }, [apiError])

  return (
    <>
      <title>{documentTitle}</title>
      <BackLink className="ams-mb-m" href={`/locatie#${TOP_ANCHOR_ID}`}>
        {t('back-link')}
      </BackLink>
      <main>
        {Boolean(apiError) && <ApiErrorAlert focusKey={!isPending} />}
        <InvalidFormAlert
          errors={validationErrors}
          focusKey={invalidFormAlertFocusKey}
          heading={t('validation-errors.alert-title', { count: validationErrors.length })}
        />
        {genericError && (
          <FocusableAlert
            className={clsx(styles.genericErrorAlert, 'ams-mb-m')}
            // useFileUploads sets a new object for every error, so repeated errors refocus the alert too
            focusKey={genericError}
            heading={t(genericError.title, genericError.options)}
          >
            {genericError.description && <Paragraph>{t(genericError.description)}</Paragraph>}
          </FocusableAlert>
        )}
        <Column className="ams-mb-l">
          <Column gap="small">
            <Heading id="file-upload-label" level={1} size="level-3">
              {label} <span className={styles.hint}>{t('hint-text')}</span>
            </Heading>
            {description && (
              <MarkdownToHtml id="file-upload-description" type="description">
                {description}
              </MarkdownToHtml>
            )}
          </Column>

          <div className={styles.needsJavaScript}>
            <Paragraph aria-live="polite" className="ams-mb-m" role="status">
              {t('status', {
                fileCount: fileUploads.filter((upload) => upload.status === 'success').length,
                maxFiles: MAX_SUCCESSFUL_UPLOADS,
              })}
            </Paragraph>

            <FileUpload
              accept="image/jpeg,image/jpg,image/png,android/force-camera-workaround,image/webp"
              aria-describedby={getAriaDescribedBy('file-upload', description)}
              aria-labelledby={`file-upload-label ${fileUploadId}`}
              button={{
                text: t('file-upload.button'),
                variant: 'secondary',
              }}
              disabled={!isHydrated}
              dropAreaText={t('file-upload.drop-area')}
              id={fileUploadId}
              multiple
              onChange={handleUpload}
              ref={inputRef}
            />

            {fileUploads.length > 0 && (
              <FileList>
                {fileUploads.map(({ errorMessage, file, id, progress, serverId, status, xhr }) => (
                  <AttachmentListItem
                    deleteButtonId={id}
                    errorMessage={errorMessage ? t(errorMessage) : undefined}
                    file={file}
                    key={id}
                    labels={{
                      actionButtonCancelLabel: t('file-upload.action-button-cancel'),
                      actionButtonDeleteLabel: t('file-upload.action-button-delete'),
                      progressFinishedLabel: t('file-upload.progress-finished'),
                      progressLoadingLabel: t('file-upload.progress-loading', { percentage: Math.round(progress) }),
                    }}
                    meldingId={meldingId}
                    onDelete={isHydrated ? () => handleOnDelete(id, file.name, xhr, serverId) : undefined}
                    serverId={serverId}
                    status={status}
                    token={token}
                  />
                ))}
              </FileList>
            )}

            <div aria-live="polite" className="ams-visually-hidden" role="status">
              {deletedFileName ? t('delete-notification', { fileName: deletedFileName }) : ''}
            </div>
          </div>

          <div className={styles.noJavaScript}>
            <Alert heading={t('no-js-alert-title')} headingLevel={2}>
              <Paragraph>{t('no-js-alert-description')}</Paragraph>
            </Alert>
          </div>
        </Column>
        <Form action={formAction} onSubmit={handleSubmit}>
          <ResponsiveSubmitButton
            isLoading={isPending}
            label={t('submit-button')}
            loadingLabel={tShared('submit-button-loading-label')}
          />
        </Form>
      </main>
    </>
  )
}
