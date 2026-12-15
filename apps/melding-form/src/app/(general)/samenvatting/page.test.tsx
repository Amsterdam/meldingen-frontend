import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import { postSummaryForm } from './actions'
import Page from './page'
import { Summary } from './Summary'
import { COOKIES, TOP_ANCHOR_ID } from '~/constants'
import { getClientEnv } from '~/env/client'
import { additionalQuestions, containerAssetIds, melding, textAreaComponent } from '~/mocks/data'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'
import { mockCookies, mockIdAndTokenCookies } from '~/mocks/utils'

const expectedAssets = containerAssetIds.map((asset) => ({
  icon: { entry: 'fractie_omschrijving', folder: 'container' },
  id: asset.external_id,
  label: asset.label,
  subtype: asset.subtype,
}))

vi.mock('next/headers', () => ({ cookies: vi.fn() }))

vi.mock('./Summary', () => ({
  Summary: vi.fn(() => <div>Summary Component</div>),
}))

vi.mock('./actions', () => ({
  postSummaryForm: vi.fn(),
}))

describe('Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.unstubAllEnvs()
  })

  it('renders the Summary component', async () => {
    server.use(
      http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () =>
        HttpResponse.json({
          components: [
            {
              components: [{ question: 35 }, { question: 36 }],
              key: 'page1',
              type: 'panel',
            },
          ],
        }),
      ),
    )

    mockIdAndTokenCookies()

    const PageComponent = await Page()

    render(PageComponent)

    const additionalQuestionsSummary = additionalQuestions.map((item) => ({
      description: item.text,
      key: item.question.id.toString(),
      link: `/aanvullende-vragen/2/page1#${TOP_ANCHOR_ID}`,
      term: item.question.text,
    }))

    const assets = {
      data: expectedAssets,
      name: melding.classification?.asset_type?.name,
      term: undefined,
    }

    const attachments = {
      files: [
        expect.objectContaining({
          fileName: 'IMG_0815.jpg',
          previewUrl: '/bijlage/42/thumbnail',
        }),
      ],
      key: 'attachments',
      term: 'attachments-label',
    }

    const contact = {
      description: [melding.email, melding.phone],
      key: 'contact',
      term: 'contact-label',
    }

    const primaryForm = {
      description: melding.text,
      key: 'primary',
      term: textAreaComponent.label,
    }

    expect(screen.getByText('Summary Component')).toBeInTheDocument()

    expect(Summary).toHaveBeenCalledWith(
      expect.objectContaining({
        action: expect.any(Function),
        additionalQuestions: additionalQuestionsSummary,
        assets,
        attachments: expect.objectContaining({
          ...attachments,
          files: [
            expect.objectContaining({
              fileName: 'IMG_0815.jpg',
              previewUrl: '/bijlage/42/thumbnail',
            }),
          ],
        }),
        contact: contact,
        location: {
          description: 'Oudezijds Voorburgwal 300A, 1012GL Amsterdam',
          key: 'location',
          term: 'location-label',
        },
        primaryForm: primaryForm,
        primaryFormLink: `/#${TOP_ANCHOR_ID}`,
      }),
      undefined,
    )
  })

  it('returns an error message if no primary form is found', async () => {
    mockIdAndTokenCookies()

    server.use(
      http.get(ENDPOINTS.GET_STATIC_FORM, () =>
        HttpResponse.json([
          {
            id: '123',
            type: 'not-primary',
          },
        ]),
      ),
    )

    await expect(Page()).rejects.toThrowError('Primary form id not found')
  })

  it('passes a link to the Back Office if the source cookie is set to back-office', async () => {
    server.use(
      http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () =>
        HttpResponse.json({
          components: [
            {
              components: [{ question: 35 }, { question: 36 }],
              key: 'page1',
              type: 'panel',
            },
          ],
        }),
      ),
    )

    mockCookies({
      [COOKIES.ID]: '123',
      [COOKIES.SOURCE]: 'back-office',
      [COOKIES.TOKEN]: 'abc',
    })

    const PageComponent = await Page()

    render(PageComponent)

    expect(Summary).toHaveBeenCalledWith(
      expect.objectContaining({
        primaryFormLink: `${getClientEnv().NEXT_PUBLIC_BACK_OFFICE_BASE_URL}/melden?id=123&token=abc`,
      }),
      undefined,
    )
  })

  it('binds the classification ID and staleAnswerIds into the action passed to Summary', async () => {
    server.use(
      http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () =>
        HttpResponse.json({
          components: [
            {
              components: [
                { key: 'question-35', question: 35 },
                {
                  conditional: { eq: 'q1', show: false, when: 'question-35' },
                  key: 'question-36',
                  question: 36,
                },
              ],
              key: 'page1',
              type: 'panel',
            },
          ],
        }),
      ),
    )

    mockIdAndTokenCookies()

    const PageComponent = await Page()

    render(PageComponent)

    const action = vi.mocked(Summary).mock.calls[0][0].action

    await action(undefined, new FormData())

    expect(postSummaryForm).toHaveBeenCalledWith(
      expect.objectContaining({
        classificationId: melding.classification?.id,
        staleAnswerIds: [additionalQuestions[1].id],
      }),
      undefined,
      expect.any(FormData),
    )
  })

  it('binds an undefined classification ID when the melding has no classification', async () => {
    mockIdAndTokenCookies()
    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_MELDER, () =>
        HttpResponse.json({ ...melding, classification: null }),
      ),
    )

    render(await Page())

    const action = vi.mocked(Summary).mock.calls[0][0].action

    await action(undefined, new FormData())

    expect(postSummaryForm).toHaveBeenCalledWith(
      expect.objectContaining({ classificationId: undefined }),
      undefined,
      expect.any(FormData),
    )
  })
})
