import { getTranslations } from 'next-intl/server'
import { cookies } from 'next/headers'
import NextLink from 'next/link'

import { Heading, Paragraph, StandaloneLink } from '@meldingen/ui'

import { COOKIES, TOP_ANCHOR_ID } from '~/constants'
import { clientEnv } from '~/env/client'

export const generateMetadata = async () => {
  const t = await getTranslations('cookie-storing')

  return {
    title: t('metadata.title'),
  }
}

export default async () => {
  const t = await getTranslations('cookie-storing')
  const cookieStore = await cookies()
  const isBackOffice = cookieStore.get(COOKIES.SOURCE)?.value === 'back-office'

  const restartLink = isBackOffice ? `${clientEnv.NEXT_PUBLIC_BACK_OFFICE_BASE_URL}/melden` : `/#${TOP_ANCHOR_ID}`

  return (
    <main>
      <Heading className="ams-mb-m" level={1}>
        {t('title')}
      </Heading>
      <StandaloneLink className="ams-mb-m" href={restartLink} linkComponent={NextLink}>
        {t('link')}
      </StandaloneLink>
      <Paragraph>{t('description')}</Paragraph>
    </main>
  )
}
