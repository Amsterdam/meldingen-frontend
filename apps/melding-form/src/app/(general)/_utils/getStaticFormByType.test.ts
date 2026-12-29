import { http, HttpResponse } from 'msw'

import { getStaticFormByType } from './getStaticFormByType'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'

describe('getStaticFormByType', () => {
  it.each([
    ['primary', 12],
    ['contact', 8],
    ['attachments', 21],
  ])('resolves the %s schema using the ID from the form list', async (type, id) => {
    server.use(
      http.get(ENDPOINTS.GET_STATIC_FORM, () =>
        HttpResponse.json([
          { id: 8, type: 'contact' },
          { id: 21, type: 'attachments' },
          { id: 12, type: 'primary' },
        ]),
      ),
      http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, ({ params }) =>
        HttpResponse.json({ components: [], id: Number(params.staticFormId) }),
      ),
    )

    expect(await getStaticFormByType(type)).toEqual({ components: [], id })
  })

  it('throws a type-specific error without fetching a schema when the type is missing', async () => {
    const getSchema = vi.fn(() => HttpResponse.json({ components: [] }))

    server.use(
      http.get(ENDPOINTS.GET_STATIC_FORM, () => HttpResponse.json([{ id: 8, type: 'contact' }])),
      http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, getSchema),
    )

    await expect(getStaticFormByType('primary')).rejects.toThrow('Primary form id not found.')
    expect(getSchema).not.toHaveBeenCalled()
  })
})
