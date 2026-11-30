'use client'

import type { NoteOutput } from '@meldingen/api-client'

import { NoteFormPage } from '../../_components/NoteForm/NoteFormPage'
import { postReactNoteForm } from './actions'

type Props = {
  meldingId: number
  note: NoteOutput
}

export const ReactNote = ({ meldingId, note }: Props) => (
  <NoteFormPage
    action={postReactNoteForm.bind(null, { meldingId, parentNoteId: note.id })}
    fieldName="reactNote"
    meldingId={meldingId}
    parentNote={note}
    required
    translationNamespace="react-note"
  />
)
