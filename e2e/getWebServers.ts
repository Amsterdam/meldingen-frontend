import type { PlaywrightTestConfig } from '@playwright/test'

type WebServer = Exclude<PlaywrightTestConfig['webServer'], undefined | unknown[]>

export const getWebServers = ({
  backOfficeBaseURL,
  meldingFormBaseURL,
}: {
  backOfficeBaseURL?: string
  meldingFormBaseURL?: string
}): WebServer[] => {
  const webServers: WebServer[] = []

  if (!meldingFormBaseURL) {
    webServers.push({
      command: 'pnpm --filter melding-form dev --hostname localhost --port 3100',
      env: {
        MELDING_FORM_BASE_URL: 'http://localhost:3100',
        NEXT_DIST_DIR: '.next-e2e',
        NEXT_INTERNAL_BACKEND_BASE_URL: 'http://localhost:8000',
        NEXT_PUBLIC_BACK_OFFICE_BASE_URL: (backOfficeBaseURL || 'http://localhost:3102').replace(/\/$/, ''),
        NEXT_PUBLIC_BACKEND_BASE_URL: 'http://localhost:8000',
      },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      url: 'http://localhost:3100/cookie-storing',
    })
  }

  if (!backOfficeBaseURL) {
    webServers.push({
      command: 'pnpm --filter back-office exec next dev --hostname localhost --port 3102',
      env: {
        MELDING_FORM_BASE_URL: (meldingFormBaseURL || 'http://localhost:3100').replace(/\/$/, ''),
        NEXT_DIST_DIR: '.next-e2e',
        NEXT_INTERNAL_BACKEND_BASE_URL: 'http://localhost:8000',
        NEXT_PUBLIC_BACKEND_BASE_URL: 'http://localhost:8000',
        NEXT_PUBLIC_BASE_PATH: '',
        NEXTAUTH_URL: 'http://localhost:3102',
      },
      reuseExistingServer: false,
      timeout: 120_000,
      url: 'http://localhost:3102/robots.txt',
    })
  }

  return webServers
}
