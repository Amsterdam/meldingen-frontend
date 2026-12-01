import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import { Contact } from './Contact'
import Page from './page'
import { contact, melding } from '~/mocks/data'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'
import { mockIdAndTokenCookies } from '~/mocks/utils'

vi.mock('./Contact', () => ({
  Contact: vi.fn(() => <div>Contact Component</div>),
}))

vi.mock('next/headers', () => ({ cookies: vi.fn() }))

describe('Page', () => {
  beforeEach(() => {
    mockIdAndTokenCookies()
  })

  it('renders the Contact component', async () => {
    const PageComponent = await Page()

    render(PageComponent)

    expect(screen.getByText('Contact Component')).toBeInTheDocument()
  })

  it('throws an error if list of static forms cannot be fetched', async () => {
    server.use(http.get(ENDPOINTS.GET_STATIC_FORM, () => HttpResponse.json(null, { status: 500 })))

    await expect(Page()).rejects.toThrowError('Failed to fetch static forms.')
  })

  it('throws an error if no contact form is found', async () => {
    server.use(http.get(ENDPOINTS.GET_STATIC_FORM, () => HttpResponse.json([{ id: '123', type: 'not-contact' }])))

    await expect(Page()).rejects.toThrowError('Contact form id not found.')
  })

  it('throws an error if contact form data cannot be fetched', async () => {
    server.use(http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, () => HttpResponse.json(null, { status: 500 })))

    await expect(Page()).rejects.toThrowError('Failed to fetch contact form data.')
  })

  it('throws an error if contact form label is not found', async () => {
    server.use(
      http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, () =>
        HttpResponse.json({
          components: [{ ...contact[0], label: '' }, contact[1]],
        }),
      ),
    )

    await expect(Page()).rejects.toThrowError('Contact form labels not found.')
  })

  it.each([
    { components: [], description: 'no components' },
    { components: [contact[0]], description: 'only one component' },
    { components: [...contact, contact[0]], description: 'extra components' },
    {
      components: [contact[0], { ...contact[1], type: 'textfield' }],
      description: 'a non-textarea component',
    },
    { components: [contact[1], contact[0]], description: 'reversed fields' },
    { components: [contact[0], contact[0]], description: 'duplicate keys' },
    { components: [{ ...contact[0], key: undefined }, contact[1]], description: 'a missing key' },
  ])('rejects a contact form with $description', async ({ components }) => {
    server.use(http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, () => HttpResponse.json({ components })))

    await expect(Page()).rejects.toThrowError(
      'Contact form must contain exactly two textarea components with keys "email-input" and "tel-input", in that order.',
    )
  })

  it('prefills the form components with existing answers', async () => {
    server.use(
      http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, () =>
        HttpResponse.json({
          components: [
            { key: 'email-input', label: 'Email', type: 'textarea' },
            { key: 'tel-input', label: 'Phone', type: 'textarea' },
          ],
        }),
      ),
    )

    const PageComponent = await Page()

    render(PageComponent)

    expect(Contact).toHaveBeenCalledWith(
      {
        formComponents: [
          {
            defaultValue: melding.email,
            key: 'email-input',
            label: 'Email',
            type: 'textarea',
          },
          {
            defaultValue: melding.phone,
            key: 'tel-input',
            label: 'Phone',
            type: 'textarea',
          },
        ],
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
})
