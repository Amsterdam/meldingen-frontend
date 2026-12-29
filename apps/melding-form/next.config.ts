import type { NextConfig } from 'next'

import createNextIntlPlugin from 'next-intl/plugin'

import { validateClientEnv, validateServerEnv } from './src/env/validate'

validateClientEnv()
validateServerEnv()

const nextConfig: NextConfig = {
  agentRules: false,
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  experimental: {
    instantInsights: {
      validationLevel: 'manual-warning',
    },
  },
  output: 'standalone',
}

const withNextIntl = createNextIntlPlugin()

export default withNextIntl(nextConfig)
