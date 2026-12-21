import type { Mock } from 'vitest'

import { http, HttpResponse } from 'msw'
import { refresh } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { postContactForm } from './actions'
import { TOP_ANCHOR_ID } from '~/constants'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'
import { mockIdAndTokenCookies } from '~/mocks/utils'

vi.mock('next/headers', () => ({ cookies: vi.fn() }))

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}))

describe('postContactForm', () => {
  beforeEach(() => {
    mockIdAndTokenCookies()
  })

  it('should redirect to /samenvatting page on success', async () => {
    const formData = new FormData()

    formData.set('email', 'user@example.com')
    formData.set('phone', '0612345678')

    await postContactForm(undefined, formData)

    expect(refresh).toHaveBeenCalledOnce()
    expect(redirect).toHaveBeenCalledWith(`/samenvatting#${TOP_ANCHOR_ID}`)
  })

  it('should redirect to /samenvatting page when email and phone are left empty', async () => {
    const formData = new FormData()

    await postContactForm(undefined, formData)

    expect(redirect).toHaveBeenCalledWith(`/samenvatting#${TOP_ANCHOR_ID}`)
  })

  it('should redirect to /cookie-storing when there is no meldingId or token', async () => {
    // Override cookies mock for this specific test
    ;(cookies as Mock).mockReturnValue({
      get: () => undefined,
    })

    const formData = new FormData()

    formData.set('email', 'user@example.com')
    formData.set('phone', '0612345678')

    await postContactForm(undefined, formData)

    expect(redirect).toHaveBeenCalledWith(`/cookie-storing#${TOP_ANCHOR_ID}`)
  })

  it('returns a validation error if email is invalid', async () => {
    server.use(
      http.patch(ENDPOINTS.PATCH_MELDING_BY_MELDING_ID_CONTACT, () =>
        HttpResponse.json(
          { detail: [{ loc: 'email', msg: 'Unused error message', type: 'value_error' }] },
          { status: 422 },
        ),
      ),
    )

    const formData = new FormData()

    formData.set('email', 'invalid-email')
    formData.set('phone', '0612345678')

    const result = await postContactForm(undefined, formData)

    expect(result).toEqual({
      formData,
      validationErrors: [{ key: 'email-input', message: 'invalid-email' }],
    })
    expect(refresh).not.toHaveBeenCalled()
  })

  it('returns a specific validation error if email is too long', async () => {
    server.use(
      http.patch(ENDPOINTS.PATCH_MELDING_BY_MELDING_ID_CONTACT, () =>
        HttpResponse.json(
          {
            detail: [
              {
                loc: 'email',
                msg: 'emailError value is not a valid email address: The email address is too long (71 characters too many).',
                type: 'value_error',
              },
            ],
          },
          { status: 422 },
        ),
      ),
    )

    const formData = new FormData()

    formData.set('email', 'invalid-email')
    formData.set('phone', '0612345678')

    const result = await postContactForm(undefined, formData)

    expect(result).toEqual({
      formData,
      validationErrors: [{ key: 'email-input', message: 'email-too-long' }],
    })
  })

  it('returns a validation error if phone is invalid', async () => {
    server.use(
      http.patch(ENDPOINTS.PATCH_MELDING_BY_MELDING_ID_CONTACT, () =>
        HttpResponse.json({ detail: [{ loc: 'phone', type: 'value_error' }] }, { status: 422 }),
      ),
    )

    const formData = new FormData()

    formData.set('email', 'email@example.com')
    formData.set('phone', 'invalid-phone')

    const result = await postContactForm(undefined, formData)

    expect(result).toEqual({
      formData,
      validationErrors: [{ key: 'tel-input', message: 'invalid-phone-number' }],
    })
  })

  it('returns an error message if an error occurs', async () => {
    server.use(
      http.patch(
        ENDPOINTS.PATCH_MELDING_BY_MELDING_ID_CONTACT,
        () => new HttpResponse('Error message', { status: 404 }),
      ),
    )

    const formData = new FormData()

    formData.set('email', 'user@example.com')
    formData.set('phone', '0612345678')

    const result = await postContactForm(null, formData)

    expect(result).toEqual({ apiError: 'Error message', formData })
  })

  it('returns an error message if an error occurs when changing melding state', async () => {
    server.use(
      http.put(ENDPOINTS.PUT_MELDING_BY_MELDING_ID_ADD_CONTACT_INFO, () =>
        HttpResponse.json('Error message', { status: 500 }),
      ),
    )

    const formData = new FormData()
    const result = await postContactForm(null, formData)

    expect(result).toEqual({ apiError: 'Error message', formData })
  })
})
