import type { NextConfig } from 'next'

import createNextIntlPlugin from 'next-intl/plugin'

import { validateClientEnv, validateServerEnv } from './src/env/validate'

const clientEnv = validateClientEnv()

validateServerEnv()

const nextConfig: NextConfig = {
  agentRules: false,
  basePath: clientEnv.NEXT_PUBLIC_BASE_PATH,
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
