'use client'

import { Heading, Paragraph } from '@amsterdam/design-system-react'
import { useTranslations } from 'next-intl'
import Form from 'next/form'
import NextLink from 'next/link'
import { useActionState, useEffect } from 'react'

import { Link, ResponsiveSubmitButton, SummaryList, UnorderedList } from '@meldingen/ui'

import type { AssetItem } from '../_utils/formatAssetItem'
import type { FormState } from '~/types'

import { AssetElement } from '../_components/AssetElement/AssetElement'
import { useDocumentTitleOnError } from '../_utils'
import { AttachmentImage } from './_components/AttachmentImage'
import { ApiErrorAlert, BackLink } from '~/app/_components'
import { TOP_ANCHOR_ID } from '~/constants'

type GenericSummaryData = {
  description: string
  key: string
  term: string
}

type File = {
  fileName: string
  previewUrl: string
}

type Asset = {
  data: AssetItem[]
  name?: string
  term?: string
}

type Props = {
  action: (_: unknown, formData: FormData) => Promise<FormState>
  additionalQuestions: (GenericSummaryData & { link: string })[]
  assets: Asset
  attachments: Omit<GenericSummaryData, 'description'> & { files: File[] }
  contact?: Omit<GenericSummaryData, 'description'> & { description: string[] }
  location: GenericSummaryData
  primaryForm: GenericSummaryData
  primaryFormLink: string
}

const initialState: Pick<FormState, 'apiError'> = {}

const getLocationLinkCopy = (t: ReturnType<typeof useTranslations>, hasAssets: boolean, assetName?: string) => {
  if (hasAssets && assetName) {
    return t('change-links.assets', { assetName: assetName.toLocaleLowerCase() })
  }

  return t('change-links.location')
}

export const Summary = ({
  action,
  additionalQuestions,
  assets,
  attachments,
  contact,
  location,
  primaryForm,
  primaryFormLink,
}: Props) => {
  const [{ apiError }, formAction, isPending] = useActionState(action, initialState)

  const t = useTranslations('summary')
  const tShared = useTranslations('shared')

  // Update document title when there is an API error
  const baseDocumentTitle = `${t('main-title')} - ${tShared('organisation-name')}`
  const documentTitle = useDocumentTitleOnError({
    baseDocumentTitle,
    hasApiError: Boolean(apiError),
  })

  useEffect(() => {
    if (apiError) {
      // TODO: Log the error to an error reporting service
      // eslint-disable-next-line no-console
      console.error(apiError)
    }
  }, [apiError])

  const hasAssets = assets.data && assets.data.length > 0
  const locationTermCopy = hasAssets ? (assets.term ?? location.term) : location.term

  return (
    <>
      <title>{documentTitle}</title>
      <BackLink className="ams-mb-m" href={`/contact#${TOP_ANCHOR_ID}`}>
        {t('back-link')}
      </BackLink>
      <main>
        {Boolean(apiError) && <ApiErrorAlert focusKey={!isPending} />}
        <Heading className="ams-mb-s" level={1} size="level-3">
          {t('main-title')}
        </Heading>
        <Paragraph className="ams-mb-m">{t('description')}</Paragraph>
        <SummaryList className="ams-mb-l">
          <SummaryList.Item>
            <SummaryList.Term>{primaryForm.term}</SummaryList.Term>
            <SummaryList.Description>{primaryForm.description}</SummaryList.Description>
            <SummaryList.Description>
              <Link href={primaryFormLink} linkComponent={NextLink}>
                {t('change-links.primary')}
              </Link>
            </SummaryList.Description>
          </SummaryList.Item>

          {additionalQuestions.length > 0 &&
            additionalQuestions.map(({ description, key, link, term }) => (
              <SummaryList.Item key={key}>
                <SummaryList.Term>{term}</SummaryList.Term>
                <SummaryList.Description>{description}</SummaryList.Description>
                <SummaryList.Description>
                  <Link href={link} linkComponent={NextLink}>
                    {t('change-links.additional')}
                  </Link>
                </SummaryList.Description>
              </SummaryList.Item>
            ))}

          <SummaryList.Item>
            <SummaryList.Term>{locationTermCopy}</SummaryList.Term>
            <SummaryList.Description>{location.description}</SummaryList.Description>

            {hasAssets && (
              <SummaryList.Description>
                <UnorderedList markers={false}>
                  {assets.data.map((asset) => (
                    <UnorderedList.Item key={asset.id}>
                      <AssetElement asset={asset} />
                    </UnorderedList.Item>
                  ))}
                </UnorderedList>
              </SummaryList.Description>
            )}

            <SummaryList.Description>
              <Link href={`/locatie#${TOP_ANCHOR_ID}`} linkComponent={NextLink}>
                {getLocationLinkCopy(t, hasAssets, assets.name)}
              </Link>
            </SummaryList.Description>
          </SummaryList.Item>

          {attachments.files.length > 0 && (
            <SummaryList.Item>
              <SummaryList.Term>{attachments.term}</SummaryList.Term>
              <SummaryList.Description>
                <UnorderedList className="ams-gap-m" markers={false}>
                  {attachments.files.map(({ fileName, previewUrl }) => (
                    <UnorderedList.Item key={previewUrl}>
                      <AttachmentImage fileName={fileName} previewUrl={previewUrl} />
                    </UnorderedList.Item>
                  ))}
                </UnorderedList>
              </SummaryList.Description>
              <SummaryList.Description>
                <Link href={`/bijlage#${TOP_ANCHOR_ID}`} linkComponent={NextLink}>
                  {t('change-links.attachments')}
                </Link>
              </SummaryList.Description>
            </SummaryList.Item>
          )}

          {contact && (
            <SummaryList.Item>
              <SummaryList.Term>{contact.term}</SummaryList.Term>
              {contact.description.map((item) => (
                <SummaryList.Description key={item}>{item}</SummaryList.Description>
              ))}
              <SummaryList.Description>
                <Link href={`/contact#${TOP_ANCHOR_ID}`} linkComponent={NextLink}>
                  {t('change-links.contact')}
                </Link>
              </SummaryList.Description>
            </SummaryList.Item>
          )}
        </SummaryList>

        <Form action={formAction} noValidate>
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
