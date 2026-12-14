import { validateAuthEnv, validateClientEnv, validateServerEnv } from './validate'

describe('environment validation', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('NEXT_PUBLIC_BACKEND_BASE_URL', 'http://localhost:8000')
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '')
    vi.stubEnv('NEXT_PUBLIC_MELDING_FORM_BASE_URL', undefined)
    vi.stubEnv('NEXT_INTERNAL_BACKEND_BASE_URL', undefined)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each([
    { scope: 'authentication', validate: validateAuthEnv, variable: 'NEXTAUTH_SECRET' },
    { scope: 'server', validate: validateServerEnv, variable: 'NEXT_INTERNAL_BACKEND_BASE_URL' },
    { scope: 'client', validate: validateClientEnv, variable: 'NEXT_PUBLIC_BACKEND_BASE_URL' },
  ])('includes the field and Zod feedback in $scope errors', ({ validate, variable }) => {
    vi.stubEnv(variable, undefined)

    expect(validate).toThrow(new RegExp(`Invalid input\\n[^\\n]*${variable}`))
  })

  it.each([
    ['NEXT_PUBLIC_BACKEND_BASE_URL', undefined],
    ['NEXT_PUBLIC_BACKEND_BASE_URL', ''],
    ['NEXT_PUBLIC_BASE_PATH', undefined],
  ])('stops Next.js configuration loading when %s is %s', async (variable, value) => {
    vi.stubEnv(variable, value)

    await expect(import('../../next.config')).rejects.toThrow('Invalid client environment variables')
  })

  it('allows an explicitly empty base path without requiring server variables', async () => {
    const { default: config } = await import('../../next.config')

    expect(config.basePath).toBe('')
  })

  it('validates the Melding Form URL on the server despite its public prefix', () => {
    vi.stubEnv('NEXT_INTERNAL_BACKEND_BASE_URL', 'http://localhost:8000')

    expect(() => validateServerEnv()).toThrow('Invalid server environment variables')

    vi.stubEnv('NEXT_PUBLIC_MELDING_FORM_BASE_URL', 'http://localhost:3000')

    expect(validateServerEnv().NEXT_PUBLIC_MELDING_FORM_BASE_URL).toBe('http://localhost:3000')
  })
})
