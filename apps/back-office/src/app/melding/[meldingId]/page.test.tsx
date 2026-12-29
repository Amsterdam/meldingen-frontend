import { render, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import { formatDateString } from '@meldingen/utils'

import { getFullNLAddress } from '../../_utils/getFullNLAddress'
import { Detail } from './Detail'
import Page, { generateMetadata } from './page'
import { COOKIES } from '~/constants'
import { additionalQuestions, asset, melding } from '~/mocks/data'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'
import { mockCookies } from '~/mocks/utils'

vi.mock('next/headers', () => ({ cookies: vi.fn() }))

vi.mock('./Detail', () => ({
  Detail: vi.fn(() => <div>Detail Component</div>),
}))

vi.mock('next-intl/server', async () => ({
  getTranslations: () =>
    vi.fn().mockImplementation((key, params) => (params ? `${key}: ${JSON.stringify(params)}` : key)),
}))

describe('generateMetadata', () => {
  it('returns the correct metadata title', async () => {
    const metadata = await generateMetadata({ params: Promise.resolve({ meldingId: '123' }) })

    expect(metadata).toEqual({ title: { absolute: 'metadata.title: {"publicId":"ABC"}' } })
  })

  it('returns a fallback title when public id is not available', async () => {
    server.use(http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID, () => HttpResponse.json({ data: { public_id: null } })))

    const metadata = await generateMetadata({ params: Promise.resolve({ meldingId: '123' }) })

    expect(metadata).toEqual({ title: { absolute: 'metadata.title-fallback' } })
  })
})

describe('Page', () => {
  beforeEach(() => {
    mockCookies({})
  })

  it('shows not found even when additional requests fail', async () => {
    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID, () => HttpResponse.json({}, { status: 404 })),
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ANSWERS, () => HttpResponse.json({}, { status: 500 })),
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_NOTE, () => HttpResponse.json({}, { status: 500 })),
    )

    await expect(Page({ params: Promise.resolve({ meldingId: '123' }) })).rejects.toThrow(
      'NEXT_HTTP_ERROR_FALLBACK;404',
    )
  })

  it('starts answers and notes before the main report request finishes', async () => {
    const reportResponse = Promise.withResolvers<void>()
    const answersHandler = vi.fn(() => HttpResponse.json(additionalQuestions))
    const notesHandler = vi.fn(() => HttpResponse.json([]))

    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID, async () => {
        await reportResponse.promise

        return HttpResponse.json(melding)
      }),
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ANSWERS, answersHandler),
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_NOTE, notesHandler),
    )

    const pagePromise = Page({ params: Promise.resolve({ meldingId: '123' }) })

    try {
      await waitFor(() => {
        expect(answersHandler).toHaveBeenCalled()
        expect(notesHandler).toHaveBeenCalled()
      })
    } finally {
      reportResponse.resolve()
      await pagePromise
    }
  })

  it.each([403, 500])('throws when fetching the melding returns %s', async (status) => {
    server.use(http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID, () => HttpResponse.json({}, { status })))

    const params = Promise.resolve({ meldingId: '123' })

    await expect(Page({ params })).rejects.toThrow('Failed to fetch melding.')
  })

  it('throws when getMeldingByMeldingIdAnswers returns an error', async () => {
    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ANSWERS, () =>
        HttpResponse.json({ detail: 'Error message' }, { status: 500 }),
      ),
    )

    const params = Promise.resolve({ meldingId: '123' })

    await expect(Page({ params })).rejects.toThrow('Failed to fetch additional questions.')
  })

  it('throws an error when getMeldingByMeldingIdAssets returns an error', async () => {
    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ASSETS, () =>
        HttpResponse.json({ detail: 'Error message' }, { status: 500 }),
      ),
    )

    const params = Promise.resolve({ meldingId: '123' })

    await expect(Page({ params })).rejects.toThrow('Failed to fetch assets.')
  })

  it('throws an error when getMeldingByMeldingIdNote returns an error', async () => {
    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_NOTE, () =>
        HttpResponse.json({ detail: 'Error message' }, { status: 500 }),
      ),
    )

    const params = Promise.resolve({ meldingId: '123' })

    await expect(Page({ params })).rejects.toThrow('Failed to fetch notes.')
  })

  it('calls the Detail component with the correct data', async () => {
    const params = Promise.resolve({ meldingId: '123' })
    const result = await Page({ params })

    render(result)

    const { classification, created_at, email, id, labels, phone, public_id, source } = melding

    const additionalQuestionsWithMeldingText = [
      {
        description: melding.text,
        key: 'text',
        term: 'detail.melding-text',
      },
      {
        description: additionalQuestions[0].text,
        key: additionalQuestions[0].question.id.toString(),
        term: additionalQuestions[0].question.text,
      },
      {
        description: additionalQuestions[1].text,
        key: additionalQuestions[1].question.id.toString(),
        term: additionalQuestions[1].question.text,
      },
    ]

    const contact = [
      { description: email, key: 'email', term: 'detail.contact.email' },
      { description: phone, key: 'phone', term: 'detail.contact.phone' },
    ]

    const location = [
      {
        description: getFullNLAddress(melding),
        key: 'address',
        term: 'detail.location.address',
      },
    ]

    const createdAt = formatDateString(created_at)

    const meldingData = [
      {
        description: `${createdAt.date} ${createdAt.time}`,
        key: 'created_at',
        term: 'detail.melding-data.created_at',
      },
      {
        description: '5 werkdagen',
        key: 'service_level_objective',
        term: 'detail.melding-data.service-level-objective-days.term',
      },
      {
        description: classification!.name,
        key: 'classification',
        link: {
          href: `/melding/${id}/wijzig-categorie`,
          label: 'detail.melding-data.classification.link',
        },
        term: 'detail.melding-data.classification.term',
      },
      {
        description: 'shared.state.questions_answered',
        key: 'state',
        link: {
          href: `/melding/${id}/wijzig-status`,
          label: 'detail.melding-data.state.link',
        },
        term: 'detail.melding-data.state.term',
      },
      {
        description: 'shared.urgency.0',
        key: 'urgency',
        link: {
          href: `/melding/${id}/wijzig-urgentie`,
          label: 'detail.melding-data.urgency.link',
        },
        term: 'detail.melding-data.urgency.term',
      },
      {
        description: labels?.map((label) => label.name).join(', '),
        key: 'labels',
        link: {
          href: `/melding/${id}/wijzig-labels`,
          label: 'detail.melding-data.labels.link',
        },
        term: 'detail.melding-data.labels.term',
      },
      {
        description: source?.name,
        key: 'source',
        term: 'detail.melding-data.source.term',
      },
    ]

    expect(Detail).toHaveBeenCalledWith(
      {
        additionalQuestionsWithMeldingText: additionalQuestionsWithMeldingText,
        assets: [asset],
        assetsTerm: undefined,
        contact: contact,
        location: location,
        meldingData: meldingData,
        meldingId: 123,
        notesCount: 0,
        overviewHref: '/',
        publicId: public_id,
      },
      undefined,
    )
  })

  it('passes the overview url stored in the cookie to the Detail component', async () => {
    mockCookies({ [COOKIES.LAST_OVERVIEW_URL]: '/?pagina=4' })

    const result = await Page({ params: Promise.resolve({ meldingId: '123' }) })

    render(result)

    expect(Detail).toHaveBeenCalledWith(expect.objectContaining({ overviewHref: '/?pagina=4' }), undefined)
  })
})
