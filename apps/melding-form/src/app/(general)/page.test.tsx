import type { Mock } from 'vitest'

import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import * as actionsModule from './actions'
import { Home } from './Home'
import Page from './page'
import { melding, textAreaComponent } from '~/mocks/data'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'
import { mockCookies, mockIdAndTokenCookies } from '~/mocks/utils'

vi.mock('next/headers', () => ({
  cookies: vi.fn().mockReturnValue({
    get: vi.fn(),
  }),
}))

vi.mock('./actions', () => ({ postPrimaryForm: vi.fn() }))

let capturedAction: ((prevState: unknown, formData: FormData) => void) | null = null

vi.mock('./Home', () => ({
  Home: vi.fn((props: { action: () => void }) => {
    capturedAction = props.action

    return <div>Home Component</div>
  }),
}))

describe('Page', () => {
  beforeEach(() => {
    mockCookies({})
  })

  it('renders the Home component with form components', async () => {
    const PageComponent = await Page()

    render(PageComponent)

    expect(screen.getByText('Home Component')).toBeInTheDocument()
    expect(Home).toHaveBeenCalledWith({ action: expect.any(Function), formComponents: [textAreaComponent] }, undefined)
  })

  it('passes postPrimaryForm with the correct bounded args to Home', async () => {
    mockIdAndTokenCookies()

    const PageComponent = await Page()

    render(PageComponent)

    // Call the bound action
    if (capturedAction) {
      capturedAction({}, new FormData())
    }

    expect(actionsModule.postPrimaryForm).toHaveBeenCalled()

    const [extraArgs] = (actionsModule.postPrimaryForm as Mock).mock.calls[0]

    expect(extraArgs).toMatchObject({
      existingId: '123',
      existingToken: 'test-token',
      requiredErrorMessage: 'required-error-message-fallback',
    })
  })

  it('does not pass an expired melding to postPrimaryForm', async () => {
    mockIdAndTokenCookies()

    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_MELDER, () => HttpResponse.json('Test error', { status: 401 })),
    )

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(await Page())

    capturedAction?.({}, new FormData())

    const [extraArgs] = (actionsModule.postPrimaryForm as Mock).mock.calls[0]

    expect(extraArgs).toEqual({ requiredErrorMessage: 'required-error-message-fallback' })

    consoleSpy.mockRestore()
  })

  it('passes a custom required error message when it is set', async () => {
    const primaryFormWithCustomErrorMessage = {
      components: [
        {
          ...textAreaComponent,
          key: 'primary',
          validate: {
            required: true,
            required_error_message: 'Custom error message',
          },
        },
      ],
    }

    server.use(
      http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, () => HttpResponse.json(primaryFormWithCustomErrorMessage)),
    )

    mockIdAndTokenCookies()

    const PageComponent = await Page()

    render(PageComponent)

    // Call the bound action
    if (capturedAction) {
      capturedAction({}, new FormData())
    }

    expect(actionsModule.postPrimaryForm).toHaveBeenCalled()

    const [extraArgs] = (actionsModule.postPrimaryForm as Mock).mock.calls[0]

    expect(extraArgs).toMatchObject({
      existingId: '123',
      existingToken: 'test-token',
      requiredErrorMessage: 'Custom error message',
    })
  })

  it('passes prefilled formcomponents to Home when cookies are set', async () => {
    mockIdAndTokenCookies()

    const PageComponent = await Page()

    render(PageComponent)

    expect(Home).toHaveBeenCalledWith(
      { action: expect.any(Function), formComponents: [{ ...textAreaComponent, defaultValue: melding.text }] },
      undefined,
    )
  })

  it('logs an error to the console when melding data cannot be fetched', async () => {
    mockIdAndTokenCookies()

    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_MELDER, () => HttpResponse.json('Test error', { status: 500 })),
    )

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const PageComponent = await Page()

    render(PageComponent)

    expect(consoleSpy).toHaveBeenCalledWith('Test error')

    consoleSpy.mockRestore()
  })

  it('throws an error if list of static forms cannot be fetched', async () => {
    server.use(http.get(ENDPOINTS.GET_STATIC_FORM, () => HttpResponse.json(null, { status: 500 })))

    await expect(Page()).rejects.toThrow('Failed to fetch static forms.')
  })

  it('throws an error if list of static forms does not contain a form with type "primary"', async () => {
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

    await expect(Page()).rejects.toThrow('Primary form id not found.')
  })

  it('throws an error if primary form data cannot be fetched', async () => {
    server.use(http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, () => HttpResponse.json(null, { status: 500 })))

    await expect(Page()).rejects.toThrow('Failed to fetch static form data.')
  })

  it('does not fetch an existing report without both cookies', async () => {
    mockCookies({ meldingen_id: '123' })
    const getReport = vi.fn(() => HttpResponse.json(melding))

    server.use(http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_MELDER, getReport))

    await Page()

    expect(getReport).not.toHaveBeenCalled()
  })

  it('fetches the existing report without waiting for the form list', async () => {
    mockIdAndTokenCookies()
    const reportRequested = Promise.withResolvers<void>()

    server.use(
      http.get(ENDPOINTS.GET_STATIC_FORM, async () => {
        await reportRequested.promise

        return HttpResponse.json([{ id: 1, type: 'primary' }])
      }),
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_MELDER, () => {
        reportRequested.resolve()

        return HttpResponse.json(melding)
      }),
    )

    render(await Page())

    expect(Home).toHaveBeenCalledWith(
      { action: expect.any(Function), formComponents: [{ ...textAreaComponent, defaultValue: melding.text }] },
      undefined,
    )
  })
})
