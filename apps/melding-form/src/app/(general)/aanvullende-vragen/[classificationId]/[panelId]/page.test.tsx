import type { Mock } from 'vitest'

import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { redirect } from 'next/navigation'

import * as actionsModule from './actions'
import { AdditionalQuestions } from './AdditionalQuestions'
import Page from './page'
import { COOKIES, TOP_ANCHOR_ID } from '~/constants'
import { getClientEnv } from '~/env/client'
import { additionalQuestions, selectAdditionalQuestion } from '~/mocks/data'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'
import { mockCookies, mockIdAndTokenCookies } from '~/mocks/utils'

vi.mock('next/headers', () => ({ cookies: vi.fn() }))

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}))

vi.mock('./actions', () => ({ postForm: vi.fn() }))

let capturedAction: ((argsObj: unknown, _: unknown, formData: FormData) => void) | null = null

vi.mock('./AdditionalQuestions', () => ({
  AdditionalQuestions: vi.fn((props: { action: () => void }) => {
    capturedAction = props.action

    return <div>AdditionalQuestions Component</div>
  }),
}))

const MOCK_DATE = new Date('2026-03-03T12:00:00.000Z')

const defaultProps = { params: Promise.resolve({ classificationId: '1', panelId: 'panel-1' }) }

describe('Page', () => {
  beforeEach(() => {
    mockIdAndTokenCookies()
    vi.useFakeTimers({ now: MOCK_DATE })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('throws an error if form cannot be fetched by classification', async () => {
    server.use(
      http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(null, { status: 500 })),
    )

    await expect(Page(defaultProps)).rejects.toThrow('Failed to fetch form by classification.')
  })

  it('redirects to /locatie page if the first component is not a panel', async () => {
    server.use(
      http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () =>
        HttpResponse.json({
          components: [{ components: [{ type: 'not-panel' }], key: 'panel-1' }],
        }),
      ),
    )

    await Page(defaultProps)

    expect(redirect).toHaveBeenCalledWith(`/locatie#${TOP_ANCHOR_ID}`)
  })

  it('renders the AdditionalQuestions component with correct props', async () => {
    const formData = {
      components: [
        { components: [{ key: 'question-1', question: 'q1' }], key: 'panel-1', title: 'Panel 1', type: 'panel' },
        { components: [{ key: 'question-2', question: 'q2' }], key: 'panel-2', title: 'Panel 2', type: 'panel' },
      ],
    }

    server.use(http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)))

    const PageComponent = await Page({ params: Promise.resolve({ classificationId: '1', panelId: 'panel-2' }) })

    render(PageComponent)

    expect(screen.getByText('AdditionalQuestions Component')).toBeInTheDocument()
    expect(AdditionalQuestions).toHaveBeenCalledWith(
      expect.objectContaining({
        action: expect.any(Function),
        formComponents: [{ key: 'question-2', question: 'q2' }],
        panelTitle: 'Panel 2',
        previousPanelPath: `/aanvullende-vragen/1/panel-1#${TOP_ANCHOR_ID}`,
      }),
      undefined,
    )
  })

  describe('prefilling additional questions for different component types', () => {
    it('fetches current answers again when revisiting a panel with the same classification', async () => {
      const questionId = additionalQuestions[0].question.id
      let answerRequests = 0

      server.use(
        http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () =>
          HttpResponse.json({
            components: [
              {
                components: [{ key: 'question-1', question: questionId, type: 'textfield' }],
                key: 'panel-1',
                title: 'Panel 1',
                type: 'panel',
              },
            ],
          }),
        ),
        http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ANSWERS_MELDER, () => {
          answerRequests += 1

          return HttpResponse.json([
            {
              id: 1,
              question: { id: questionId, key: 'question-1' },
              text: answerRequests === 1 ? 'Original answer' : 'Updated answer',
              type: 'text',
            },
          ])
        }),
      )

      render(await Page(defaultProps))
      render(await Page(defaultProps))

      expect(answerRequests).toBe(2)
      expect(AdditionalQuestions).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          formComponents: [expect.objectContaining({ defaultValue: 'Original answer', key: 'question-1' })],
        }),
        undefined,
      )
      expect(AdditionalQuestions).toHaveBeenLastCalledWith(
        expect.objectContaining({
          formComponents: [expect.objectContaining({ defaultValue: 'Updated answer', key: 'question-1' })],
        }),
        undefined,
      )
    })

    it('renders the AdditionalQuestions component with prefilled text components', async () => {
      const formData = {
        components: [
          {
            components: [{ key: 'question-1', question: additionalQuestions[0].question.id }],
            key: 'panel-1',
            title: 'Panel 1',
            type: 'panel',
          },
        ],
      }

      server.use(http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)))

      const PageComponent = await Page(defaultProps)

      render(PageComponent)

      expect(AdditionalQuestions).toHaveBeenCalledWith(
        expect.objectContaining({
          action: expect.any(Function),
          formComponents: [
            {
              defaultValue: additionalQuestions[0].text,
              key: 'question-1',
              question: additionalQuestions[0].question.id,
            },
          ],
          panelTitle: 'Panel 1',
          previousPanelPath: `/#${TOP_ANCHOR_ID}`,
        }),
        undefined,
      )
    })

    it('renders the AdditionalQuestions component with prefilled select components', async () => {
      const formData = {
        components: [
          {
            components: [
              {
                data: { values: selectAdditionalQuestion.values_and_labels },
                key: 'question-1',
                question: selectAdditionalQuestion.question.id,
                type: 'select',
              },
            ],
            key: 'panel-1',
            title: 'Panel 1',
            type: 'panel',
          },
        ],
      }

      server.use(
        http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)),
        http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ANSWERS_MELDER, () =>
          HttpResponse.json([selectAdditionalQuestion]),
        ),
      )

      const PageComponent = await Page(defaultProps)

      render(PageComponent)

      expect(AdditionalQuestions).toHaveBeenCalledWith(
        expect.objectContaining({
          formComponents: [
            {
              data: { values: selectAdditionalQuestion.values_and_labels },
              defaultValue: selectAdditionalQuestion.values_and_labels[0].value,
              key: 'question-1',
              question: selectAdditionalQuestion.question.id,
              type: 'select',
            },
          ],
        }),
        undefined,
      )
    })

    it('renders the AdditionalQuestions component with prefilled time components', async () => {
      const formData = {
        components: [
          {
            components: [
              {
                key: 'question-1',
                question: 3,
                type: 'time',
              },
            ],
            key: 'panel-1',
            title: 'Panel 1',
            type: 'panel',
          },
        ],
      }

      server.use(
        http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)),
        http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ANSWERS_MELDER, () =>
          HttpResponse.json([{ id: 3, question: { id: 3 }, time: '14:30', type: 'time' }]),
        ),
      )

      const PageComponent = await Page(defaultProps)

      render(PageComponent)

      expect(AdditionalQuestions).toHaveBeenCalledWith(
        expect.objectContaining({
          formComponents: [
            {
              defaultValue: '14:30',
              key: 'question-1',
              question: 3,
              type: 'time',
            },
          ],
        }),
        undefined,
      )
    })

    it('renders the AdditionalQuestions component with prefilled checkbox components', async () => {
      const formData = {
        components: [
          {
            components: [
              {
                key: 'question-1',
                question: 'q1',
                type: 'selectboxes',
                values: [
                  { label: 'One', position: 1, value: 'One' },
                  { label: 'Two', position: 2, value: 'Two' },
                ],
              },
            ],
            key: 'panel-1',
            title: 'Panel 1',
            type: 'panel',
          },
        ],
      }

      server.use(http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)))

      server.use(
        http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ANSWERS_MELDER, () =>
          HttpResponse.json([
            {
              id: 'answer-1',
              question: { id: 'q1' },
              type: 'value_label',
              values_and_labels: [
                { label: 'One', value: 'One' },
                { label: 'Two', value: 'Two' },
              ],
            },
          ]),
        ),
      )

      const PageComponent = await Page(defaultProps)

      render(PageComponent)

      expect(screen.getByText('AdditionalQuestions Component')).toBeInTheDocument()
      expect(AdditionalQuestions).toHaveBeenCalledWith(
        expect.objectContaining({
          action: expect.any(Function),
          formComponents: [
            {
              defaultValues: ['One', 'Two'],
              key: 'question-1',
              question: 'q1',
              type: 'selectboxes',
              values: [
                { label: 'One', position: 1, value: 'One' },
                { label: 'Two', position: 2, value: 'Two' },
              ],
            },
          ],
          panelTitle: 'Panel 1',
          previousPanelPath: `/#${TOP_ANCHOR_ID}`,
        }),
        undefined,
      )
    })

    it('renders the AdditionalQuestions component with prefilled date component', async () => {
      const formData = {
        components: [
          {
            components: [
              {
                dayRange: 3,
                key: 'date2',
                question: 43,
                type: 'date',
              },
            ],
            key: 'panel-1',
            title: 'Panel 1',
            type: 'panel',
          },
        ],
      }

      server.use(http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)))

      server.use(
        http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ANSWERS_MELDER, () =>
          HttpResponse.json([
            {
              date: {
                converted_date: '2026-03-02',
                label: 'Gisteren 2 maart',
                value: 'day - 1',
              },
              id: 'answer-1',
              question: { id: 43 },
              type: 'date',
            },
          ]),
        ),
      )

      const PageComponent = await Page(defaultProps)

      render(PageComponent)

      expect(screen.getByText('AdditionalQuestions Component')).toBeInTheDocument()
      expect(AdditionalQuestions).toHaveBeenCalledWith(
        expect.objectContaining({
          action: expect.any(Function),
          formComponents: [
            {
              dayRange: 3,
              defaultValue: 'day - 1',
              key: 'date2',
              question: 43,
              type: 'radio',
              values: [
                { converted_date: '2026-03-03', label: 'Vandaag', value: 'day' },
                {
                  converted_date: '2026-03-02',
                  label: 'Gisteren 2 maart',
                  value: 'day - 1',
                },
                {
                  converted_date: '2026-03-01',
                  label: 'Zondag 1 maart',
                  value: 'day - 2',
                },
                { converted_date: null, label: 'Weet ik niet', value: 'Unknown' },
              ],
            },
          ],
          panelTitle: 'Panel 1',
          previousPanelPath: `/#${TOP_ANCHOR_ID}`,
        }),
        undefined,
      )
    })

    it('renders the AdditionalQuestions component with no prefilled values if no answers exist', async () => {
      const formData = {
        components: [
          {
            components: [{ key: 'question-1', question: 'q1' }],
            key: 'panel-1',
            title: 'Panel 1',
            type: 'panel',
          },
        ],
      }

      server.use(
        http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)),
        http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ANSWERS_MELDER, () => HttpResponse.json([])),
      )

      const PageComponent = await Page(defaultProps)

      render(PageComponent)

      expect(AdditionalQuestions).toHaveBeenCalledWith(
        expect.objectContaining({ formComponents: [{ key: 'question-1', question: 'q1' }] }),
        undefined,
      )
    })

    it('renders the AdditionalQuestions component with no prefilled values if no matching answer exists', async () => {
      const formData = {
        components: [
          {
            components: [
              {
                data: { values: selectAdditionalQuestion.values_and_labels },
                key: 'question-1',
                question: selectAdditionalQuestion.question.id,
                type: 'select',
              },
            ],
            key: 'panel-1',
            title: 'Panel 1',
            type: 'panel',
          },
        ],
      }

      server.use(
        http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)),
        http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ANSWERS_MELDER, () =>
          HttpResponse.json([{ ...selectAdditionalQuestion, values_and_labels: [] }]),
        ),
      )

      const PageComponent = await Page(defaultProps)

      render(PageComponent)

      expect(AdditionalQuestions).toHaveBeenCalledWith(
        expect.objectContaining({
          formComponents: [
            {
              data: { values: selectAdditionalQuestion.values_and_labels },
              defaultValue: undefined,
              key: 'question-1',
              question: selectAdditionalQuestion.question.id,
              type: 'select',
            },
          ],
        }),
        undefined,
      )
    })
  })

  it('logs an error to the console when the answers for additional questions cannot be fetched', async () => {
    const formData = {
      components: [
        { components: [{ key: 'question-1', question: 'q1' }], key: 'panel-1', title: 'Panel 1', type: 'panel' },
      ],
    }

    server.use(
      http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)),
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ANSWERS_MELDER, () =>
        HttpResponse.json('Test error', { status: 500 }),
      ),
    )

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const PageComponent = await Page(defaultProps)

    render(PageComponent)

    expect(consoleSpy).toHaveBeenCalledWith('Test error')

    consoleSpy.mockRestore()
  })

  it('passes the correct previousPanelPath to AdditionalQuestions when coming from the back office', async () => {
    mockCookies({
      [COOKIES.ID]: '123',
      [COOKIES.SOURCE]: 'back-office',
      [COOKIES.TOKEN]: 'abc',
    })

    const formData = {
      components: [
        { components: [{ key: 'question-1', question: 'q1' }], key: 'panel-1', title: 'Panel 1', type: 'panel' },
      ],
    }

    server.use(http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)))

    const PageComponent = await Page({
      params: Promise.resolve({ classificationId: '1', panelId: 'panel-1' }),
    })

    render(PageComponent)

    expect(AdditionalQuestions).toHaveBeenCalledWith(
      expect.objectContaining({
        previousPanelPath: `${getClientEnv().NEXT_PUBLIC_BACK_OFFICE_BASE_URL}/melden?id=123&token=abc`,
      }),
      undefined,
    )
  })

  it('passes postForm with the correct bounded args to AdditionalQuestions', async () => {
    const formData = {
      components: [
        {
          components: [{ key: 'question-1', question: 'q1', type: 'textfield' }],
          key: 'panel-1',
          title: 'Panel 1',
          type: 'panel',
        },
        {
          components: [{ key: 'question-2', question: 'q2', type: 'textfield', validate: { required: true } }],
          key: 'panel-2',
          title: 'Panel 2',
          type: 'panel',
        },
      ],
    }

    server.use(http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)))

    const PageComponent = await Page({ params: Promise.resolve({ classificationId: '1', panelId: 'panel-2' }) })

    render(PageComponent)

    // Call the bound action
    if (capturedAction) {
      capturedAction({}, undefined, new FormData())
    }

    expect(actionsModule.postForm).toHaveBeenCalled()

    const [extraArgs] = (actionsModule.postForm as Mock).mock.calls[0]

    expect(extraArgs).toMatchObject({
      classificationId: 1,
      currentPanelIndex: 1,
      panelComponentsConditions: [
        { componentsConditions: [{ key: 'question-1' }], key: 'panel-1' },
        { componentsConditions: [{ key: 'question-2' }], key: 'panel-2' },
      ],
      questionAndAnswerIdPairs: [
        { answerId: additionalQuestions[0].id, questionId: additionalQuestions[0].question.id },
        { answerId: additionalQuestions[1].id, questionId: additionalQuestions[1].question.id },
      ],
      questionMetadata: [{ id: 'q2', key: 'question-2', type: 'textfield' }],
      requiredQuestionErrorMessages: [{ key: 'question-2', requiredErrorMessage: 'required-error-message-fallback' }],
    })
  })

  it('passes postForm with the correct bounded args to AdditionalQuestions when not on last panel', async () => {
    const formData = {
      components: [
        {
          components: [{ key: 'question-1', question: 'q1', type: 'textfield' }],
          key: 'panel-1',
          title: 'Panel 1',
          type: 'panel',
        },
        {
          components: [{ key: 'question-2', question: 'q2', type: 'textfield', validate: { required: true } }],
          key: 'panel-2',
          title: 'Panel 2',
          type: 'panel',
        },
      ],
    }

    server.use(http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)))

    const PageComponent = await Page(defaultProps)

    render(PageComponent)

    // Call the bound action
    if (capturedAction) {
      capturedAction({}, undefined, new FormData())
    }

    expect(actionsModule.postForm).toHaveBeenCalled()

    const [extraArgs] = (actionsModule.postForm as Mock).mock.calls[0]

    expect(extraArgs).toMatchObject({
      classificationId: 1,
      currentPanelIndex: 0,
      panelComponentsConditions: [
        { componentsConditions: [{ key: 'question-1' }], key: 'panel-1' },
        { componentsConditions: [{ key: 'question-2' }], key: 'panel-2' },
      ],
      questionMetadata: [{ id: 'q1', key: 'question-1', type: 'textfield' }],
      requiredQuestionErrorMessages: [],
    })
  })

  it('passes postForm with the correct bounded args to AdditionalQuestions when there is a radio question', async () => {
    const formData = {
      components: [
        {
          components: [
            {
              key: 'question-1',
              question: 'q1',
              type: 'radio',
              values: [{ label: 'Label 1', position: 1, value: 'value1' }],
            },
          ],
          key: 'panel-1',
          title: 'Panel 1',
          type: 'panel',
        },
      ],
    }

    server.use(http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)))

    const PageComponent = await Page(defaultProps)

    render(PageComponent)

    // Call the bound action
    if (capturedAction) {
      capturedAction({}, undefined, new FormData())
    }

    expect(actionsModule.postForm).toHaveBeenCalled()

    const [extraArgs] = (actionsModule.postForm as Mock).mock.calls[0]

    expect(extraArgs).toMatchObject({
      questionMetadata: [
        { id: 'q1', key: 'question-1', type: 'radio', valuesAndLabels: [{ label: 'Label 1', value: 'value1' }] },
      ],
    })
  })

  it('passes postForm with the correct bounded args to AdditionalQuestions when there is a select question', async () => {
    const formData = {
      components: [
        {
          components: [
            {
              data: { values: [{ label: 'Label 1', position: 1, value: 'value1' }] },
              key: 'question-1',
              question: 'q1',
              type: 'select',
            },
          ],
          key: 'panel-1',
          title: 'Panel 1',
          type: 'panel',
        },
      ],
    }

    server.use(http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)))

    const PageComponent = await Page(defaultProps)

    render(PageComponent)

    // Call the bound action
    if (capturedAction) {
      capturedAction({}, undefined, new FormData())
    }

    expect(actionsModule.postForm).toHaveBeenCalled()

    const [extraArgs] = (actionsModule.postForm as Mock).mock.calls[0]

    expect(extraArgs).toMatchObject({
      questionMetadata: [
        { id: 'q1', key: 'question-1', type: 'select', valuesAndLabels: [{ label: 'Label 1', value: 'value1' }] },
      ],
    })
  })

  it('passes postForm with the correct bounded args to AdditionalQuestions when there is a selectboxes (checkbox) question', async () => {
    const formData = {
      components: [
        {
          components: [
            {
              key: 'question-1',
              question: 'q1',
              type: 'selectboxes',
              values: [{ label: 'Label 1', position: 1, value: 'value1' }],
            },
          ],
          key: 'panel-1',
          title: 'Panel 1',
          type: 'panel',
        },
      ],
    }

    server.use(http.get(ENDPOINTS.GET_FORM_CLASSIFICATION_BY_CLASSIFICATION_ID, () => HttpResponse.json(formData)))

    const PageComponent = await Page(defaultProps)

    render(PageComponent)

    // Call the bound action
    if (capturedAction) {
      capturedAction({}, undefined, new FormData())
    }

    expect(actionsModule.postForm).toHaveBeenCalled()

    const [extraArgs] = (actionsModule.postForm as Mock).mock.calls[0]

    expect(extraArgs).toMatchObject({
      questionMetadata: [
        { id: 'q1', key: 'question-1', type: 'selectboxes', valuesAndLabels: [{ label: 'Label 1', value: 'value1' }] },
      ],
    })
  })
})
