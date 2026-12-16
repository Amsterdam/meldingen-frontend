import type { NextConfig } from 'next'

import createNextIntlPlugin from 'next-intl/plugin'

import { validateClientEnv } from './src/env/validate'

const clientEnv = validateClientEnv()

const nextConfig: NextConfig = {
  agentRules: false,
  basePath: clientEnv.NEXT_PUBLIC_BASE_PATH,
  cacheComponents: true,
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  experimental: {
    instantInsights: {
      validationLevel: 'manual-warning',
    },
  },
  output: 'standalone',
  partialPrefetching: true,
}

const withNextIntl = createNextIntlPlugin()

export default withNextIntl(nextConfig)
