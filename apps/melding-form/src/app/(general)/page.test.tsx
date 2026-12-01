import type { Mock } from 'vitest'

import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import * as actionsModule from './actions'
import { Home } from './Home'
import Page from './page'
import { melding, primaryForm } from '~/mocks/data'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'
import { mockIdAndTokenCookies } from '~/mocks/utils'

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
  it('renders the Home component with form components', async () => {
    const PageComponent = await Page()

    render(PageComponent)

    expect(screen.getByText('Home Component')).toBeInTheDocument()
    expect(Home).toHaveBeenCalledWith(
      { action: expect.any(Function), formComponents: primaryForm.components },
      undefined,
    )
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

  it('passes a custom required error message when it is set', async () => {
    const primaryFormWithCustomErrorMessage = {
      components: [
        {
          ...primaryForm.components[0],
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
      {
        action: expect.any(Function),
        formComponents: [{ ...primaryForm.components[0], defaultValue: melding.text }],
      },
      undefined,
    )
  })

  it('logs an error to the console when melding data cannot be fetched', async () => {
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

    await expect(Page()).rejects.toThrow('Failed to fetch primary form data.')
  })

  it.each([
    { components: [], description: 'no components' },
    { components: [primaryForm.components[0], primaryForm.components[0]], description: 'multiple textareas' },
    { components: [{ ...primaryForm.components[0], type: 'textfield' }], description: 'a non-textarea component' },
    {
      components: [{ ...primaryForm.components[0], key: 'other' }],
      description: 'a textarea with a different key',
    },
    {
      components: [{ ...primaryForm.components[0], key: undefined }],
      description: 'a textarea without a key',
    },
    {
      components: [primaryForm.components[0], { ...primaryForm.components[0], type: 'textfield' }],
      description: 'a textarea alongside another component',
    },
  ])('throws an error if the primary form contains $description', async ({ components }) => {
    server.use(http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, () => HttpResponse.json({ components })))

    await expect(Page()).rejects.toThrow('Primary form must contain exactly one textarea component with key "primary".')
  })
})
