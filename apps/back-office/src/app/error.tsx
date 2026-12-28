'use client'

import { useTranslations } from 'next-intl'
import { useEffect } from 'react'

import { ErrorPage } from './_components/ErrorPage/ErrorPage'
import { reportClientError } from './_utils/errorReporting/reportClientError'

type ErrorProps = {
  error: Error & { digest?: string }
  retry: () => void
}

const Error = ({ error, retry }: ErrorProps) => {
  useEffect(() => {
    // Errors from the server arrive with a digest and are already reported by onRequestError
    if (error.digest) return

    reportClientError(error, { message: 'Uncaught error in error boundary', source: 'error-boundary' })
  }, [error])

  const t = useTranslations('error')

  return (
    <div className="ams-page__area--body">
      <title>{t('metadata.title')}</title>
      <ErrorPage retry={retry} />
    </div>
  )
}

export default Error
