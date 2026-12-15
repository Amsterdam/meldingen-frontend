import type { Mock } from 'vitest'

import { http, HttpResponse } from 'msw'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { submitAttachmentsForm } from './actions'
import { TOP_ANCHOR_ID } from '~/constants'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'
import { mockIdAndTokenCookies } from '~/mocks/utils'

vi.mock('next/headers', () => ({
  cookies: vi.fn(),
}))

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}))

describe('submitAttachmentsForm', () => {
  it('redirects to /cookie-storing when id or token is missing', async () => {
    ;(cookies as Mock).mockReturnValue({
      get: () => undefined,
    })

    await submitAttachmentsForm()

    expect(redirect).toHaveBeenCalledWith(`/cookie-storing#${TOP_ANCHOR_ID}`)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('returns an error message if an error occurs when changing melding state', async () => {
    mockIdAndTokenCookies()

    server.use(
      http.put(ENDPOINTS.PUT_MELDING_BY_MELDING_ID_ADD_ATTACHMENTS, () =>
        HttpResponse.json('Error message', { status: 500 }),
      ),
    )

    const result = await submitAttachmentsForm()

    expect(result).toEqual({ apiError: 'Error message' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('redirects to /contact page on success', async () => {
    mockIdAndTokenCookies()

    await submitAttachmentsForm()

    expect(redirect).toHaveBeenCalledWith(`/contact#${TOP_ANCHOR_ID}`)
  })

  it('invalidates cached attachment metadata before redirecting so back navigation includes uploaded or deleted files', async () => {
    mockIdAndTokenCookies()

    await submitAttachmentsForm()

    expect(revalidatePath).toHaveBeenCalledWith('/bijlage')
    expect(vi.mocked(revalidatePath).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(redirect).mock.invocationCallOrder[0],
    )
  })
})
