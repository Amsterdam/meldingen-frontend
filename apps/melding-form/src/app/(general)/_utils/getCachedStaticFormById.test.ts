import { http, HttpResponse } from 'msw'

import { getCachedStaticFormById } from './getCachedStaticFormById'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'

describe('getCachedStaticFormById', () => {
  it('fetches the requested IDs and returns complete schemas without filtering components', async () => {
    const createForm = (id: number) => ({
      components: [
        { key: 'description', label: 'Description', type: 'textarea' },
        { key: 'category', label: 'Category', type: 'select' },
      ],
      id,
      title: `Form ${id}`,
    })

    server.use(
      http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, ({ params }) =>
        HttpResponse.json(createForm(Number(params.staticFormId))),
      ),
    )

    const forms = await Promise.all([getCachedStaticFormById(8), getCachedStaticFormById(12)])

    expect(forms).toEqual([createForm(8), createForm(12)])
  })

  it('throws on API failure and preserves the error as its cause', async () => {
    const error = { detail: 'Form not found' }

    server.use(http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, () => HttpResponse.json(error, { status: 404 })))

    await expect(getCachedStaticFormById(8)).rejects.toMatchObject({
      cause: error,
      message: 'Failed to fetch static form data.',
    })
  })
})
