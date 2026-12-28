import type { NextConfig } from 'next'

import createNextIntlPlugin from 'next-intl/plugin'

import { validateClientEnv, validateServerEnv } from './src/env/validate'

validateClientEnv()
validateServerEnv()

const nextConfig: NextConfig = {
  agentRules: false,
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
