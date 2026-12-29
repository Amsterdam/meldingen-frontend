import { http, HttpResponse } from 'msw'

import { getCachedStaticForms } from './getCachedStaticForms'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'

describe('getCachedStaticForms', () => {
  it('returns the form list without the API response wrapper', async () => {
    const forms = [
      { id: 8, title: 'Contact details', type: 'contact' },
      { id: 12, title: 'Describe the problem', type: 'primary' },
    ]

    server.use(http.get(ENDPOINTS.GET_STATIC_FORM, () => HttpResponse.json(forms)))

    expect(await getCachedStaticForms()).toEqual(forms)
  })

  it('throws on API failure and preserves the error as its cause', async () => {
    const error = { detail: 'Static forms unavailable' }

    server.use(http.get(ENDPOINTS.GET_STATIC_FORM, () => HttpResponse.json(error, { status: 500 })))

    await expect(getCachedStaticForms()).rejects.toMatchObject({
      cause: error,
      message: 'Failed to fetch static forms.',
    })
  })
})
