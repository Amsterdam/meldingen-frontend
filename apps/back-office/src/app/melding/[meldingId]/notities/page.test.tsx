import { render } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import { NotesOverview } from './NotesOverview'
import Page, { generateMetadata } from './page'
import { COOKIES } from '~/constants'
import { classifications, melding } from '~/mocks/data'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'
import { mockCookies } from '~/mocks/utils'

vi.mock('next/headers', () => ({ cookies: vi.fn() }))

vi.mock('./NotesOverview', () => ({
  NotesOverview: vi.fn(() => <div>NotesOverview Component</div>),
}))

describe('generateMetadata', () => {
  it('returns the correct metadata title', async () => {
    const metadata = await generateMetadata()

    expect(metadata).toEqual({ title: 'metadata.title' })
  })
})

describe('Page', () => {
  beforeEach(() => {
    mockCookies({})
  })

  it('shows not found when the melding does not exist', async () => {
    server.use(http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID, () => HttpResponse.json({}, { status: 404 })))

    await expect(Page({ params: Promise.resolve({ meldingId: '123' }) })).rejects.toThrow(
      'NEXT_HTTP_ERROR_FALLBACK;404',
    )
  })

  it.each([403, 500])('throws an error when fetching the melding returns %s', async (status) => {
    server.use(http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID, () => HttpResponse.json({}, { status })))

    const params = Promise.resolve({ meldingId: '123' })

    await expect(Page({ params })).rejects.toThrow('Failed to fetch melding data.')
  })

  it('throws an error when getMeldingByMeldingIdNote returns an error', async () => {
    server.use(http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_NOTE, () => HttpResponse.json({}, { status: 500 })))

    const params = Promise.resolve({ meldingId: '123' })

    await expect(Page({ params })).rejects.toThrow('Failed to fetch notes data.')
  })

  it('throws an error when getUserMe returns an error', async () => {
    server.use(http.get(ENDPOINTS.GET_USER_ME, () => HttpResponse.json({}, { status: 500 })))

    const params = Promise.resolve({ meldingId: '123' })

    await expect(Page({ params })).rejects.toThrow('Failed to fetch current user data.')
  })

  it('throws an error when getClassification returns an error', async () => {
    server.use(http.get(ENDPOINTS.GET_CLASSIFICATION, () => HttpResponse.json({}, { status: 500 })))

    const params = Promise.resolve({ meldingId: '123' })

    await expect(Page({ params })).rejects.toThrow('Failed to fetch classifications data.')
  })

  it('calls the NotesOverview component with the correct data', async () => {
    const params = Promise.resolve({ meldingId: '123' })
    const result = await Page({ params })

    render(result)

    expect(NotesOverview).toHaveBeenCalledWith(
      { classifications, currentUserId: 1, meldingId: 123, notes: [], overviewHref: '/', publicId: melding.public_id },
      undefined,
    )
  })

  it('passes the overview url stored in the cookie to the NotesOverview component', async () => {
    mockCookies({ [COOKIES.LAST_OVERVIEW_URL]: '/?pagina=4' })

    const result = await Page({ params: Promise.resolve({ meldingId: '123' }) })

    render(result)

    expect(NotesOverview).toHaveBeenCalledWith(expect.objectContaining({ overviewHref: '/?pagina=4' }), undefined)
  })

  it('passes the notes enriched with their parent note data to the NotesOverview component', async () => {
    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_NOTE, () =>
        HttpResponse.json([
          {
            created_at: '2026-03-24T12:24:00Z',
            id: 2,
            parent_note_id: 1,
            parent_note_text_snapshot: 'Container is **nu** leeg.',
            parent_updated_at_snapshot: '2026-03-23T11:12:00Z',
            text: 'Reply.',
            user: { email: 'reply@example.com', id: 1 },
          },
          {
            created_at: '2026-03-23T10:12:00Z',
            id: 1,
            parent_note_id: null,
            parent_note_text_snapshot: null,
            text: 'Parent.',
            updated_at: '2026-03-25T10:12:00Z',
            user: { email: 'parent@example.com', id: 2 },
          },
        ]),
      ),
    )

    const result = await Page({ params: Promise.resolve({ meldingId: '123' }) })

    render(result)

    const { notes } = vi.mocked(NotesOverview).mock.lastCall![0]

    expect(notes[0].parentNote).toEqual({
      createdAt: '2026-03-23T10:12:00Z',
      email: 'parent@example.com',
      text: 'Container is nu leeg.',
      updatedAt: '2026-03-25T10:12:00Z',
    })
    expect(notes[1].parentNote).toBeUndefined()
  })
})
