import { getSchema } from '@tiptap/core'
import { MarkdownManager } from '@tiptap/markdown'
import { Node } from '@tiptap/pm/model'

import { richTextExtensions } from '~/app/_utils/richTextExtensions'

// Reuses the same schema and markdown parsing rules as RichTextEditor.
const schema = getSchema(richTextExtensions)

export const markdownManager = new MarkdownManager({ extensions: richTextExtensions })

type ParsedNoteDocument = {
  characterCount: number
  isEmpty: boolean
  markdown: string
}

const EMPTY_NOTE: ParsedNoteDocument = { characterCount: 0, isEmpty: true, markdown: '' }

export const parseNoteDocument = (value: File | string | undefined): ParsedNoteDocument => {
  if (!value) return EMPTY_NOTE

  try {
    const doc = Node.fromJSON(schema, JSON.parse(value.toString()))
    // The doc's own text content, with marks (bold/italic/etc.) and node types (lists, etc.)
    // stripped away structurally rather than by parsing markdown syntax — bold text is just a
    // text node with a mark here, never literal `**` characters, so this can't misinterpret
    // formatting syntax the way string-based stripping could.
    const plainText = doc.textBetween(0, doc.content.size, undefined, ' ')

    return {
      characterCount: plainText.length,
      // A note that's only whitespace (typed directly, or left over from toggling a mark with
      // nothing else typed) is empty, even though it has a non-zero character count.
      isEmpty: plainText.trim() === '',
      markdown: markdownManager.serialize(doc.toJSON()),
    }
  } catch (error) {
    // The editor always submits a valid document, even when empty. This only happens with
    // tampered form data, or a tab on an older release that sends content this schema no longer knows.
    // TODO: parseNoteDocument only runs in server actions, but client components import markdownManager from this file.
    // Importing report here would add OpenTelemetry to the browser bundle; move parseNoteDocument to a server-only file first.
    // reportError(error, { message: 'Failed to parse note document' })
    /* eslint-disable-next-line no-console */
    console.error(error, { message: 'Failed to parse note document' })

    return EMPTY_NOTE
  }
}

// Converts a note's markdown to plain text, e.g. for previews where formatting is not shown.
export const markdownToPlainText = (markdown: string) => {
  const doc = Node.fromJSON(schema, markdownManager.parse(markdown))

  return doc.textBetween(0, doc.content.size, ' ', ' ').trim()
}
