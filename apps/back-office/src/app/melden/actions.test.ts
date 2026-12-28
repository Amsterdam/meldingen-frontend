import { http, HttpResponse } from 'msw'
import { redirect } from 'next/navigation'
import { vi } from 'vitest'

import { postMeldingForm } from './actions'
import * as apiClientProxy from '~/app/_api-client/proxy'
import { MAX_NOTE_LENGTH } from '~/constants'
import { ENDPOINTS } from '~/mocks/endpoints'
import { server } from '~/mocks/node'

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}))

// RichTextEditor submits the ProseMirror doc as JSON, so tests build that same shape here
// instead of appending plain markdown/text.
const noteDoc = (text: string) =>
  JSON.stringify({
    content: [{ content: text ? [{ text, type: 'text' }] : [], type: 'paragraph' }],
    type: 'doc',
  })

const redirectBaseUrl = 'testBaseUrl'

const createFormData = (fields: Record<string, string> = {}): FormData => {
  const formData = new FormData()

  // Set default values for required fields
  formData.set('primary', 'Test')
  formData.set('classificationId', '2')
  formData.set('classificationQuery', 'Category 2')
  formData.set('source', '1')
  formData.set('urgency', '1')
  formData.set('addNote', '')

  for (const [key, value] of Object.entries(fields)) {
    formData.set(key, value)
  }

  return formData
}

describe('postMeldingForm', () => {
  it('returns a custom validation error when primary question is not answered', async () => {
    const formData = createFormData()

    formData.delete('primary')

    const result = await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    expect(result).toEqual({
      formData,
      validationErrors: [{ key: 'primary', message: 'Dit veld is verplicht.' }],
    })
  })

  it('returns a validation error when classification question is not answered', async () => {
    const formData = createFormData()

    formData.delete('classificationId')
    formData.delete('classificationQuery')

    const result = await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    expect(result).toEqual({
      formData,
      validationErrors: [{ key: 'classificationQuery', message: 'classification.required' }],
    })
  })

  it('returns a validation error when classification query is filled but no matching classification id is submitted', async () => {
    const formData = createFormData()

    formData.delete('classificationId')

    const result = await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    expect(result).toEqual({
      formData,
      validationErrors: [{ key: 'classificationQuery', message: 'classification.does-not-exist' }],
    })
  })

  it('returns a validation error when source question is not answered', async () => {
    const formData = createFormData()

    formData.delete('source')

    const result = await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    expect(result).toEqual({
      formData,
      validationErrors: [{ key: 'source', message: 'source.error' }],
    })
  })

  it('returns a validation error when note is more than the max amount of characters', async () => {
    const formData = createFormData()

    formData.set('addNote', noteDoc('a'.repeat(MAX_NOTE_LENGTH + 1)))

    const result = await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    expect(result).toEqual({
      formData,
      validationErrors: [{ key: 'addNote', message: 'note.error' }],
    })
  })

  it('returns validation errors in field order when required fields are missing and the note is too long', async () => {
    const formData = createFormData()

    formData.delete('primary')
    formData.delete('classificationId')
    formData.delete('classificationQuery')
    formData.delete('source')
    formData.set('addNote', noteDoc('a'.repeat(MAX_NOTE_LENGTH + 1)))

    const result = await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    expect(result).toEqual({
      formData,
      validationErrors: [
        { key: 'primary', message: 'Dit veld is verplicht.' },
        { key: 'classificationQuery', message: 'classification.required' },
        { key: 'source', message: 'source.error' },
        { key: 'addNote', message: 'note.error' },
      ],
    })
  })

  it('returns an API error when urgency is invalid', async () => {
    const formData = createFormData({ urgency: 'invalid' })

    const result = await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    expect(result).toEqual({
      apiError: 'Invalid urgency value: invalid',
      formData,
    })
  })

  it('falls back to a POST call when prefetchedMelding contains invalid JSON', async () => {
    vi.stubEnv('MELDING_FORM_BASE_URL', redirectBaseUrl)

    const formData = createFormData({ prefetchedMelding: 'not-valid-json' })

    await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    const params = new URLSearchParams({
      classification_id: '2',
      created_at: '2025-05-26T11:56:34.081Z',
      id: '123',
      public_id: 'B100AA',
      token: 'test-token',
    })

    expect(redirect).toHaveBeenCalledWith(`testBaseUrl/back-office-entry?${params}`)

    vi.unstubAllEnvs()
  })

  it('falls back to a POST call when prefetchedMelding contains valid JSON that does not conform to the expected structure', async () => {
    vi.stubEnv('MELDING_FORM_BASE_URL', redirectBaseUrl)

    const formData = createFormData({ prefetchedMelding: JSON.stringify({ invalid: 'structure' }) })

    await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    const params = new URLSearchParams({
      classification_id: '2',
      created_at: '2025-05-26T11:56:34.081Z',
      id: '123',
      public_id: 'B100AA',
      token: 'test-token',
    })

    expect(redirect).toHaveBeenCalledWith(`testBaseUrl/back-office-entry?${params}`)

    vi.unstubAllEnvs()
  })

  it('returns validation errors for other invalid answers', async () => {
    server.use(
      http.post(ENDPOINTS.POST_MELDING, () =>
        HttpResponse.json(
          { detail: [{ loc: ['primary'], msg: 'Validation error', type: 'value_error' }] },
          { status: 422 },
        ),
      ),
    )

    const formData = createFormData()

    const result = await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    expect(result).toEqual({
      formData,
      validationErrors: [{ key: 'primary', message: 'Validation error' }],
    })
  })

  it('returns an API error when postMelding returns an error', async () => {
    server.use(http.post(ENDPOINTS.POST_MELDING, () => HttpResponse.json('Error message', { status: 404 })))

    const formData = createFormData()

    const result = await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    expect(result).toEqual({ apiError: 'Error message', formData })
  })

  it('returns an API error when patchMeldingByMeldingId returns an error', async () => {
    server.use(
      http.patch(ENDPOINTS.PATCH_MELDING_BY_MELDING_ID, () => HttpResponse.json('Error message', { status: 404 })),
    )

    const formData = createFormData()

    const result = await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    expect(result).toEqual({ apiError: 'Error message', formData })
  })

  it('redirects to the correct URL when postMeldingForm is successful', async () => {
    vi.stubEnv('MELDING_FORM_BASE_URL', redirectBaseUrl)

    const formData = createFormData()

    await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    const params = new URLSearchParams({
      classification_id: '2',
      created_at: '2025-05-26T11:56:34.081Z',
      id: '123',
      public_id: 'B100AA',
      token: 'test-token',
    })

    expect(redirect).toHaveBeenCalledWith(`testBaseUrl/back-office-entry?${params}`)

    vi.unstubAllEnvs()
  })

  it('uses a PATCH request when id and token are passed to postMeldingForm', async () => {
    vi.stubEnv('MELDING_FORM_BASE_URL', redirectBaseUrl)

    const formData = createFormData()

    await postMeldingForm(
      { existingId: 123, existingToken: 'test-token', requiredErrorMessage: 'Dit veld is verplicht.' },
      null,
      formData,
    )

    const params = new URLSearchParams({
      classification_id: '2',
      created_at: '2025-05-26T11:56:34.081Z',
      id: '123',
      public_id: 'B100AA',
      token: 'PATCH request',
    })

    expect(redirect).toHaveBeenCalledWith(`testBaseUrl/back-office-entry?${params}`)

    vi.unstubAllEnvs()
  })

  it.each([401, 404])('creates a new melding and note when the existing melding has expired (%s)', async (status) => {
    vi.stubEnv('MELDING_FORM_BASE_URL', redirectBaseUrl)

    server.use(
      http.patch(ENDPOINTS.PATCH_MELDING_BY_MELDING_ID_MELDER, () => HttpResponse.json('Error message', { status })),
    )

    const patchNoteSpy = vi.spyOn(apiClientProxy, 'patchMeldingByMeldingIdNoteByNoteId')
    const postNoteSpy = vi.spyOn(apiClientProxy, 'postMeldingByMeldingIdNote')

    await postMeldingForm(
      {
        existingId: 456,
        existingNoteId: 789,
        existingToken: 'expired-token',
        requiredErrorMessage: 'Dit veld is verplicht.',
      },
      null,
      createFormData({ addNote: noteDoc('Test note') }),
    )

    const params = new URLSearchParams({
      classification_id: '2',
      created_at: '2025-05-26T11:56:34.081Z',
      id: '123',
      public_id: 'B100AA',
      token: 'test-token',
    })

    expect(patchNoteSpy).not.toHaveBeenCalled()
    expect(postNoteSpy).toHaveBeenCalledWith({ body: { text: 'Test note' }, path: { melding_id: 123 } })
    expect(redirect).toHaveBeenCalledWith(`testBaseUrl/back-office-entry?${params}`)

    patchNoteSpy.mockRestore()
    postNoteSpy.mockRestore()
    vi.unstubAllEnvs()
  })

  it('uses a PATCH request when prefetchedMelding contains valid melding data', async () => {
    vi.stubEnv('MELDING_FORM_BASE_URL', redirectBaseUrl)

    const formData = createFormData({
      prefetchedMelding: JSON.stringify({
        classificationId: 2,
        createdAt: '2025-05-26T11:56:34.081Z',
        id: 123,
        publicId: 'B100AA',
        token: 'test-token',
      }),
    })

    await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    const params = new URLSearchParams({
      classification_id: '2',
      created_at: '2025-05-26T11:56:34.081Z',
      id: '123',
      public_id: 'B100AA',
      token: 'PATCH request',
    })

    expect(redirect).toHaveBeenCalledWith(`testBaseUrl/back-office-entry?${params}`)

    vi.unstubAllEnvs()
  })

  it('sends an array of label ids in the PATCH Melding request body', async () => {
    const spy = vi.spyOn(apiClientProxy, 'patchMeldingByMeldingId')

    const formData = createFormData()

    formData.append('labels', '1')
    formData.append('labels', '2')
    formData.append('labels', '3')

    await postMeldingForm({ requiredErrorMessage: 'Dit veld is verplicht.' }, null, formData)

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ label_ids: [1, 2, 3] }),
      }),
    )

    spy.mockRestore()
  })

  it('does a PATCH request when existingNoteId is passed to postMeldingForm', async () => {
    const spy = vi.spyOn(apiClientProxy, 'patchMeldingByMeldingIdNoteByNoteId')

    const formData = createFormData()

    formData.set('addNote', noteDoc('Test note'))

    await postMeldingForm(
      {
        existingId: 123,
        existingNoteId: 456,
        existingToken: 'test-token',
        requiredErrorMessage: 'Dit veld is verplicht.',
      },
      null,
      formData,
    )

    expect(spy).toHaveBeenCalledWith({
      body: { text: 'Test note' },
      path: {
        melding_id: 123,
        note_id: 456,
      },
    })

    spy.mockRestore()
  })

  it('does a POST request when existingNoteId is not passed to postMeldingForm', async () => {
    const spy = vi.spyOn(apiClientProxy, 'postMeldingByMeldingIdNote')

    const formData = createFormData()

    formData.set('addNote', noteDoc('Test note'))

    await postMeldingForm(
      {
        existingId: 123,
        existingToken: 'test-token',
        requiredErrorMessage: 'Dit veld is verplicht.',
      },
      null,
      formData,
    )

    expect(spy).toHaveBeenCalledWith({
      body: { text: 'Test note' },
      path: {
        melding_id: 123,
      },
    })

    spy.mockRestore()
  })

  it('does not create a new note when existingNoteId is not passed and the note text is empty', async () => {
    const spy = vi.spyOn(apiClientProxy, 'postMeldingByMeldingIdNote')

    const formData = createFormData()

    await postMeldingForm(
      {
        existingId: 123,
        existingToken: 'test-token',
        requiredErrorMessage: 'Dit veld is verplicht.',
      },
      null,
      formData,
    )

    expect(spy).not.toHaveBeenCalled()

    spy.mockRestore()
  })

  it('returns an API error when patchMeldingByMeldingIdNoteByNoteId returns an error', async () => {
    server.use(
      http.patch(ENDPOINTS.PATCH_MELDING_BY_MELDING_ID_NOTE_BY_NOTE_ID, () =>
        HttpResponse.json('Error message', { status: 404 }),
      ),
    )

    const formData = createFormData()

    formData.set('addNote', noteDoc('Test note'))

    const result = await postMeldingForm(
      {
        existingId: 123,
        existingNoteId: 456,
        existingToken: 'test-token',
        requiredErrorMessage: 'Dit veld is verplicht.',
      },
      null,
      formData,
    )

    expect(result).toEqual({ apiError: 'Error message', formData })
  })
})
