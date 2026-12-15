import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import Page from './page'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'
import { mockIdAndTokenCookies } from '~/mocks/utils'

vi.mock('next/headers', () => ({ cookies: vi.fn() }))

describe('attachment metadata refresh', () => {
  beforeEach(() => {
    mockIdAndTokenCookies()
  })

  it('shows uploaded files when fresh server metadata replaces an earlier empty list', async () => {
    server.use(http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ATTACHMENTS_MELDER, () => HttpResponse.json([])))

    const { rerender } = render(await Page())

    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ATTACHMENTS_MELDER, () =>
        HttpResponse.json([{ id: 42, original_filename: 'uploaded.png' }]),
      ),
    )

    rerender(await Page())

    expect(screen.getByRole('button', { name: 'file-upload.action-button-delete uploaded.png' })).toBeVisible()
    expect(screen.getByRole('presentation')).toHaveAttribute('src', '/bijlage/42/thumbnail')
  })

  it('removes deleted files when the server metadata is refreshed', async () => {
    const { rerender } = render(await Page())

    expect(screen.getByRole('button', { name: 'file-upload.action-button-delete IMG_0815.jpg' })).toBeVisible()

    server.use(http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_ATTACHMENTS_MELDER, () => HttpResponse.json([])))

    rerender(await Page())

    expect(
      screen.queryByRole('button', { name: 'file-upload.action-button-delete IMG_0815.jpg' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'submit-button' })).toBeEnabled()
  })
})
