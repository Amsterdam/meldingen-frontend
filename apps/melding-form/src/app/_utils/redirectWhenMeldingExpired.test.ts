import { http, HttpResponse } from 'msw'

import { client, getFormClassificationByClassificationId, getMeldingByMeldingIdMelder } from '@meldingen/api-client'

import { redirectWhenMeldingExpired } from './redirectWhenMeldingExpired'
import { TOP_ANCHOR_ID } from '~/constants'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'

const getMelding = (meta?: Record<string, unknown>) =>
  getMeldingByMeldingIdMelder({ meta, path: { melding_id: 123 }, query: { token: 'test-token' } })

const mockMeldingError = (status: number, detail: string) =>
  server.use(http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_MELDER, () => HttpResponse.json({ detail }, { status })))

describe('redirectWhenMeldingExpired', () => {
  beforeAll(() => {
    client.interceptors.error.use(redirectWhenMeldingExpired)
  })

  afterAll(() => {
    client.interceptors.error.eject(redirectWhenMeldingExpired)
  })

  it.each([
    [401, 'Unauthorized'],
    [404, 'Melding not found'],
  ])('redirects to /cookie-storing when the melding has expired (%s)', async (status, detail) => {
    mockMeldingError(status, detail)

    await expect(getMelding()).rejects.toMatchObject({
      digest: expect.stringContaining(`/cookie-storing#${TOP_ANCHOR_ID}`),
      message: 'NEXT_REDIRECT',
    })
  })

  it('returns the error when the request allows an expired melding', async () => {
    mockMeldingError(401, 'Unauthorized')

    const { error } = await getMelding({ allowExpiredMelding: true })

    expect(error).toEqual({ detail: 'Unauthorized' })
  })

  it('returns other errors', async () => {
    mockMeldingError(500, 'Error message')

    const { error } = await getMelding()

    expect(error).toEqual({ detail: 'Error message' })
  })

  it('returns the error of requests without a melding token', async () => {
    server.use(
      http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () =>
        HttpResponse.json({ detail: 'Unauthorized' }, { status: 401 }),
      ),
    )

    const { error } = await getFormClassificationByClassificationId({ path: { classification_id: 1 } })

    expect(error).toEqual({ detail: 'Unauthorized' })
  })
})
