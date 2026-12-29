'use client'

import { NoteFormPage } from '../_components/NoteForm/NoteFormPage'
import { postAddNoteForm } from './actions'

export const AddNote = ({ meldingId }: { meldingId: number }) => (
  <NoteFormPage
    action={postAddNoteForm.bind(null, { meldingId })}
    fieldName="addNote"
    meldingId={meldingId}
    required
    translationNamespace="add-note"
  />
)
