import type { ClientErrorReport, ClientErrorSeverity, ClientErrorSource } from './clientErrorReport'

import { CLIENT_ERROR_REPORT_PATH } from './clientErrorReport'
import { clientEnv } from '~/env/client'

/**
 * Sends an error from the browser to `/api/error-report`, which passes it on to the OTel Collector.
 * Use `report` or `reportError` from `./report` on the server instead.
 *
 * Never throws: a failed report must not break the page.
 */

// A broken page can throw the same error in a loop. These limits keep it from flooding the endpoint.
const MAX_REPORTS_PER_PAGE_LOAD = 10
const sentReportKeys = new Set<string>()

const getErrorDetails = (error: unknown) => {
  if (error instanceof Error) {
    const digest = 'digest' in error ? String(error.digest) : undefined

    return { digest, errorMessage: error.message, errorType: error.name, stack: error.stack }
  }

  return { errorMessage: String(error) }
}

type ReportClientErrorOptions = {
  message: string
  severity?: ClientErrorSeverity
  source: ClientErrorSource
}

export const reportClientError = (
  error: unknown,
  { message, severity = 'ERROR', source }: ReportClientErrorOptions,
) => {
  try {
    const { digest, errorMessage, errorType, stack } = getErrorDetails(error)

    const reportKey = `${message}|${errorMessage}`

    if (sentReportKeys.has(reportKey) || sentReportKeys.size >= MAX_REPORTS_PER_PAGE_LOAD) return

    sentReportKeys.add(reportKey)

    const body: ClientErrorReport = {
      digest,
      errorMessage,
      errorType,
      message,
      pathname: window.location.pathname,
      severity,
      source,
      stack,
    }

    void fetch(`${clientEnv.NEXT_PUBLIC_BASE_PATH}${CLIENT_ERROR_REPORT_PATH}`, {
      body: JSON.stringify(body),
      headers: { 'content-type': 'application/json' },
      // Lets the report finish when the page is being closed or navigated away from
      keepalive: true,
      method: 'POST',
    }).catch(() => undefined)
  } catch {
    // Reporting is best effort, see above
  }
}
