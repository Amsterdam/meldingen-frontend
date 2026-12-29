import { validateClientEnv, validateServerEnv } from './validate'

describe('environment validation', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('NEXT_PUBLIC_BACKEND_BASE_URL', 'http://localhost:8000')
    vi.stubEnv('NEXT_PUBLIC_BACK_OFFICE_BASE_URL', 'http://localhost:3002')
    vi.stubEnv('MELDING_FORM_BASE_URL', undefined)
    vi.stubEnv('NEXT_INTERNAL_BACKEND_BASE_URL', undefined)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each([
    { scope: 'server', validate: validateServerEnv, variable: 'NEXT_INTERNAL_BACKEND_BASE_URL' },
    { scope: 'client', validate: validateClientEnv, variable: 'NEXT_PUBLIC_BACKEND_BASE_URL' },
  ])('includes the field and Zod feedback in $scope errors', ({ validate, variable }) => {
    vi.stubEnv(variable, undefined)

    expect(validate).toThrow(new RegExp(`expected string[^\\n]*\\n[^\\n]*${variable}`))
  })

  it.each([
    ['NEXT_PUBLIC_BACKEND_BASE_URL', undefined],
    ['NEXT_PUBLIC_BACKEND_BASE_URL', ''],
    ['NEXT_PUBLIC_BACK_OFFICE_BASE_URL', undefined],
    ['NEXT_PUBLIC_BACK_OFFICE_BASE_URL', ''],
  ])('stops Next.js configuration loading when %s is %s', async (variable, value) => {
    vi.stubEnv(variable, value)

    await expect(import('../../next.config')).rejects.toThrow('Invalid client environment variables')
  })

  it.each([
    ['MELDING_FORM_BASE_URL', undefined],
    ['MELDING_FORM_BASE_URL', ''],
    ['NEXT_INTERNAL_BACKEND_BASE_URL', undefined],
    ['NEXT_INTERNAL_BACKEND_BASE_URL', ''],
  ])('stops Next.js configuration loading when server variable %s is %s', async (variable, value) => {
    vi.stubEnv('MELDING_FORM_BASE_URL', 'http://localhost:3000')
    vi.stubEnv('NEXT_INTERNAL_BACKEND_BASE_URL', 'http://localhost:8000')
    vi.stubEnv(variable, value)

    await expect(import('../../next.config')).rejects.toThrow('Invalid server environment variables')
  })

  it('loads Next.js configuration with valid client and server variables', async () => {
    vi.stubEnv('MELDING_FORM_BASE_URL', 'http://localhost:3000')
    vi.stubEnv('NEXT_INTERNAL_BACKEND_BASE_URL', 'http://localhost:8000')

    await expect(import('../../next.config')).resolves.toHaveProperty('default')
  })

  it('validates the Melding Form URL on the server despite its public prefix', () => {
    vi.stubEnv('NEXT_INTERNAL_BACKEND_BASE_URL', 'http://localhost:8000')

    expect(() => validateServerEnv()).toThrow('Invalid server environment variables')

    vi.stubEnv('MELDING_FORM_BASE_URL', 'http://localhost:3000')

    expect(validateServerEnv().MELDING_FORM_BASE_URL).toBe('http://localhost:3000')
  })
})
