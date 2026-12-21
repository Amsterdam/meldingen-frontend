import type * as NextNavigation from 'next/navigation'
import type { ReactNode } from 'react'

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { redirect } from 'next/navigation'
import { Component } from 'react'

import type { NoteOutput } from '@meldingen/api-client'

import { ReactNote } from '../../[noteId]/reageren/ReactNote'
import UpdateNotePage from '../../[noteId]/wijzigen/page'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'

vi.mock('next-auth', () => ({
  getServerSession: vi.fn(async () => ({ accessToken: 'test-access-token' })),
}))

vi.mock('next/navigation', async (importOriginal) => {
  const actual = await importOriginal<typeof NextNavigation>()

  return { ...actual, redirect: vi.fn(actual.redirect) }
})

class RedirectBoundary extends Component<{ children: ReactNode }, { redirected: boolean }> {
  state = { redirected: false }

  static getDerivedStateFromError(error: Error) {
    if (error.message !== 'NEXT_REDIRECT') throw error

    return { redirected: true }
  }

  render() {
    return this.state.redirected ? null : this.props.children
  }
}

const parentNote: NoteOutput = {
  created_at: '2024-03-05T08:09:00Z',
  id: 456,
  melding_id: 123,
  text: 'Parent note content',
  updated_at: '2024-03-05T08:09:00Z',
  user: {
    created_at: '2024-03-05T08:09:00Z',
    email: 'parent@example.com',
    id: 1,
    updated_at: '2024-03-05T08:09:00Z',
    username: 'parent',
  },
}

const renderReply = () =>
  render(
    <RedirectBoundary>
      <ReactNote meldingId={123} note={parentNote} />
    </RedirectBoundary>,
    { onCaughtError: vi.fn() },
  )

describe('NoteFormPage submission and navigation', () => {
  // ProseMirror needs layout APIs that jsdom does not implement.
  beforeAll(() => {
    document.elementFromPoint = () => null
    Object.defineProperties(Range.prototype, {
      getBoundingClientRect: { configurable: true, value: () => new DOMRect() },
      getClientRects: { configurable: true, value: () => [] },
    })
  })

  afterAll(() => {
    Reflect.deleteProperty(document, 'elementFromPoint')
    Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect')
    Reflect.deleteProperty(Range.prototype, 'getClientRects')
  })

  it('updates the editor and submitted text when the page receives newer saved note text', async () => {
    const user = userEvent.setup()
    let savedText = parentNote.text

    server.use(
      http.get(ENDPOINTS.GET_MELDING_BY_MELDING_ID_NOTE_BY_NOTE_ID, () =>
        HttpResponse.json({ ...parentNote, text: savedText }),
      ),
    )

    const params = Promise.resolve({ meldingId: '123', noteId: '456' })
    const { container, rerender } = render(await UpdateNotePage({ params }))

    const editor = await screen.findByRole('textbox', { name: 'label' })

    await user.type(editor, ' unsaved edit')

    savedText = 'Updated saved note'

    rerender(await UpdateNotePage({ params }))

    await waitFor(() => expect(screen.getByRole('textbox', { name: 'label' })).toHaveTextContent(savedText))
    expect(container.querySelector<HTMLInputElement>('input[name="updateNote"]')?.value).toContain(
      `"text":"${savedText}"`,
    )
  })

  it('submits the entered reply with the bound melding and parent note IDs before redirecting', async () => {
    const user = userEvent.setup()
    const requests: { body: unknown; path: string }[] = []

    server.use(
      http.post(ENDPOINTS.POST_MELDING_BY_MELDING_ID_NOTE, async ({ request }) => {
        requests.push({ body: await request.json(), path: new URL(request.url).pathname })

        return new HttpResponse(null, { status: 204 })
      }),
    )

    renderReply()

    await user.type(await screen.findByRole('textbox', { name: 'label' }), 'Some reply text')
    await user.click(screen.getByRole('button', { name: 'submit-button' }))

    await waitFor(() => expect(redirect).toHaveBeenCalledWith('/melding/123/notities'))

    expect(requests).toEqual([{ body: { parent_note_id: 456, text: 'Some reply text' }, path: '/melding/123/note' }])
  })

  it('preserves the editor content after an API error and allows the reply to be resubmitted', async () => {
    const user = userEvent.setup()
    const submittedBodies: unknown[] = []
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    server.use(
      http.post(ENDPOINTS.POST_MELDING_BY_MELDING_ID_NOTE, async ({ request }) => {
        submittedBodies.push(await request.json())

        if (submittedBodies.length === 1) {
          return HttpResponse.json({ detail: 'Could not save reply' }, { status: 500 })
        }

        return new HttpResponse(null, { status: 204 })
      }),
    )

    try {
      renderReply()

      await user.type(await screen.findByRole('textbox', { name: 'label' }), 'Keep this reply')
      await user.click(screen.getByRole('button', { name: 'submit-button' }))

      expect(await screen.findByRole('heading', { name: 'heading' })).toBeInTheDocument()
      expect(screen.getByRole('textbox', { name: 'label' })).toHaveTextContent('Keep this reply')
      expect(consoleError).toHaveBeenCalledWith({ detail: 'Could not save reply' })
      expect(redirect).not.toHaveBeenCalled()
      expect(submittedBodies).toEqual([{ parent_note_id: 456, text: 'Keep this reply' }])

      await user.click(screen.getByRole('button', { name: 'submit-button' }))

      await waitFor(() => expect(redirect).toHaveBeenCalledWith('/melding/123/notities'))

      expect(submittedBodies).toEqual([
        { parent_note_id: 456, text: 'Keep this reply' },
        { parent_note_id: 456, text: 'Keep this reply' },
      ])
      expect(screen.queryByRole('heading', { name: 'heading' })).not.toBeInTheDocument()
    } finally {
      consoleError.mockRestore()
    }
  })
})
