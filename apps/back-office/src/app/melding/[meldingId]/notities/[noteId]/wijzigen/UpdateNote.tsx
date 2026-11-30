'use client'

import type { NoteOutput } from '@meldingen/api-client'

import { NoteFormPage } from '../../_components/NoteForm/NoteFormPage'
import { postUpdateNoteForm } from './actions'

type Props = {
  meldingId: number
  note: NoteOutput
}

export const UpdateNote = ({ meldingId, note }: Props) => (
  <NoteFormPage
    action={postUpdateNoteForm.bind(null, { meldingId, noteId: note.id })}
    defaultValue={note.text}
    fieldName="updateNote"
    meldingId={meldingId}
    translationNamespace="update-note"
  />
)
