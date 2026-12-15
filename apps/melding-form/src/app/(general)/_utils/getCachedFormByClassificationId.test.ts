import { http, HttpResponse } from 'msw'

import { getCachedFormByClassificationId } from './getCachedFormByClassificationId'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'

describe('getCachedFormByClassificationId', () => {
  it('fetches complete schemas for the requested classification IDs', async () => {
    const createForm = (id: number) => ({
      components: [
        {
          components: [{ key: 'description', question: id, type: 'textarea' }],
          key: 'panel-1',
          type: 'panel',
        },
        { components: [], key: 'panel-2', type: 'panel' },
      ],
      id,
      title: `Form ${id}`,
    })

    server.use(
      http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, ({ params }) =>
        HttpResponse.json(createForm(Number(params.id))),
      ),
    )

    const forms = await Promise.all([getCachedFormByClassificationId(8), getCachedFormByClassificationId(12)])

    expect(forms).toEqual([createForm(8), createForm(12)])
  })

  it('throws on API failure with its cause and allows a subsequent successful fetch', async () => {
    const error = { detail: 'Form not found' }

    server.use(
      http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(error, { status: 404 })),
    )

    await expect(getCachedFormByClassificationId(8)).rejects.toMatchObject({
      cause: error,
      message: 'Failed to fetch form by classification.',
    })

    const form = { components: [], id: 8 }

    server.use(http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(form)))

    await expect(getCachedFormByClassificationId(8)).resolves.toEqual(form)
  })
})
