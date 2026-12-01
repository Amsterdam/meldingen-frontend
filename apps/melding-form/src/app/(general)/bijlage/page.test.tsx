import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import { Attachments } from './Attachments'
import Page from './page'
import { textAreaComponent } from '~/mocks/data'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'
import { mockIdAndTokenCookies } from '~/mocks/utils'

vi.mock('./Attachments', () => ({
  Attachments: vi.fn(() => <div>Attachments Component</div>),
}))

vi.mock('next/headers', () => ({ cookies: vi.fn() }))

describe('Page', () => {
  beforeEach(() => {
    mockIdAndTokenCookies()
  })

  it('renders the Attachments component', async () => {
    const PageComponent = await Page()

    render(PageComponent)

    expect(screen.getByText('Attachments Component')).toBeInTheDocument()
  })

  it('throws an error if list of static forms cannot be fetched', async () => {
    server.use(http.get(ENDPOINTS.GET_STATIC_FORM, () => HttpResponse.json(null, { status: 500 })))

    await expect(Page()).rejects.toThrowError('Failed to fetch static forms.')
  })

  it('throws an error if list of static forms does not contain a form with type "attachments"', async () => {
    server.use(
      http.get(ENDPOINTS.GET_STATIC_FORM, () =>
        HttpResponse.json([
          {
            id: '123',
            type: 'not-attachments',
          },
        ]),
      ),
    )

    await expect(Page()).rejects.toThrowError('Attachments form id not found.')
  })

  it('throws an error if attachments form data cannot be fetched', async () => {
    server.use(http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, () => HttpResponse.json(null, { status: 500 })))

    await expect(Page()).rejects.toThrowError('Failed to fetch attachments form data.')
  })

  it('throws an error if attachments form label is not found', async () => {
    server.use(
      http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, () =>
        HttpResponse.json({
          components: [
            {
              label: '', // No label provided
              type: 'textarea',
            },
          ],
        }),
      ),
    )

    await expect(Page()).rejects.toThrowError('Attachments form label not found.')
  })

  it('fetches attachments data and renders Attachments with the correct props', async () => {
    const PageComponent = await Page()

    render(PageComponent)

    expect(Attachments).toHaveBeenCalledWith(
      expect.objectContaining({
        files: [
          {
            blob: expect.any(Blob),
            fileName: 'IMG_0815.jpg',
            serverId: 42,
          },
        ],
        formData: [textAreaComponent],
        meldingId: 123,
        token: 'test-token',
      }),
      undefined,
    )
  })

  it.each([
    { components: [], description: 'no components' },
    { components: [textAreaComponent, textAreaComponent], description: 'multiple components' },
    { components: [{ ...textAreaComponent, type: 'textfield' }], description: 'a non-textarea component' },
  ])('rejects an attachments form with $description', async ({ components }) => {
    server.use(http.get(ENDPOINTS.GET_STATIC_FORM_BY_STATIC_FORM_ID, () => HttpResponse.json({ components })))

    await expect(Page()).rejects.toThrowError('Attachments form must contain exactly one textarea component.')
  })

  it('logs an error to the console when attachments data cannot be fetched', async () => {
    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ATTACHMENTS_MELDER, () =>
        HttpResponse.json('Test error', { status: 500 }),
      ),
    )

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const PageComponent = await Page()

    render(PageComponent)

    expect(consoleSpy).toHaveBeenCalledWith('Test error')

    consoleSpy.mockRestore()
  })
})
