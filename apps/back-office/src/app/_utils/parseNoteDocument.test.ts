import { markdownToPlainText, parseNoteDocument } from './parseNoteDocument'

const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

beforeEach(() => {
  consoleError.mockClear()
})

afterAll(() => {
  consoleError.mockRestore()
})

const doc = (content: unknown) => JSON.stringify({ content, type: 'doc' })

describe('parseNoteDocument', () => {
  it('returns an empty result when value is undefined', () => {
    expect(parseNoteDocument(undefined)).toEqual({ characterCount: 0, isEmpty: true, markdown: '' })
  })

  it('returns an empty result when value is an empty string', () => {
    expect(parseNoteDocument('')).toEqual({ characterCount: 0, isEmpty: true, markdown: '' })
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('does not report an empty or whitespace-only document', () => {
    parseNoteDocument(doc([{ type: 'paragraph' }]))
    parseNoteDocument(doc([{ content: [{ text: ' ', type: 'text' }], type: 'paragraph' }]))

    expect(consoleError).not.toHaveBeenCalled()
  })

  it('returns an empty result and logs the error when value is not valid JSON', () => {
    expect(parseNoteDocument('not json')).toEqual({ characterCount: 0, isEmpty: true, markdown: '' })
    expect(consoleError).toHaveBeenCalledWith(expect.any(SyntaxError), { message: 'Failed to parse note document' })
  })

  it('returns an empty result and logs the error when the document has an unknown node type', () => {
    const value = doc([{ type: 'unknownNode' }])

    expect(parseNoteDocument(value)).toEqual({ characterCount: 0, isEmpty: true, markdown: '' })
    expect(consoleError).toHaveBeenCalledWith(expect.any(Error), { message: 'Failed to parse note document' })
  })

  it('returns an empty result when value is a File (cannot be parsed as JSON)', () => {
    const file = new File(['hello'], 'note.txt', { type: 'text/plain' })

    expect(parseNoteDocument(file)).toEqual({ characterCount: 0, isEmpty: true, markdown: '' })
  })

  it('parses plain text content', () => {
    const value = doc([{ content: [{ text: 'Hello world', type: 'text' }], type: 'paragraph' }])

    const result = parseNoteDocument(value)

    expect(result.characterCount).toBe(11)
    expect(result.isEmpty).toBe(false)
    expect(result.markdown).toContain('Hello world')
  })

  it('treats a document containing only (formatted) whitespace as empty', () => {
    const value = doc([
      {
        content: [
          { text: '   ', type: 'text' }, // Regular whitespace
          { marks: [{ type: 'bold' }], text: '   ', type: 'text' }, // Bold whitespace
          { marks: [{ type: 'italic' }], text: '   ', type: 'text' }, // Italic whitespace
          { marks: [{ type: 'bold' }, { type: 'italic' }], text: '   ', type: 'text' }, // Bold and italic whitespace
        ],
        type: 'paragraph',
      },
      { content: [{ content: [{ type: 'paragraph' }], type: 'listItem' }], type: 'bulletList' }, // List item with empty paragraph
    ])

    const result = parseNoteDocument(value)

    expect(result.characterCount).toBe(12)
    expect(result.isEmpty).toBe(true)
  })

  it('treats a document with no content as empty', () => {
    const value = doc([{ type: 'paragraph' }])

    const result = parseNoteDocument(value)

    expect(result.characterCount).toBe(0)
    expect(result.isEmpty).toBe(true)
  })

  it('counts characters from formatted text without counting markdown syntax', () => {
    const value = doc([
      {
        content: [{ marks: [{ type: 'bold' }], text: 'Bold', type: 'text' }],
        type: 'paragraph',
      },
    ])

    const result = parseNoteDocument(value)

    expect(result.characterCount).toBe(4)
    expect(result.markdown).toContain('**Bold**')
  })

  it('counts characters across multiple paragraphs and list items, separated by spaces', () => {
    const value = doc([
      { content: [{ text: 'One', type: 'text' }], type: 'paragraph' },
      {
        content: [
          { content: [{ content: [{ text: 'Two', type: 'text' }], type: 'paragraph' }], type: 'listItem' },
          { content: [{ content: [{ text: 'Three', type: 'text' }], type: 'paragraph' }], type: 'listItem' },
        ],
        type: 'bulletList',
      },
    ])

    const result = parseNoteDocument(value)

    expect(result.characterCount).toBe(11)
    expect(result.isEmpty).toBe(false)
  })
})

describe('markdownToPlainText', () => {
  it('strips inline formatting', () => {
    expect(markdownToPlainText('Some **bold** and *italic* text')).toBe('Some bold and italic text')
  })

  it('joins paragraphs and list items with spaces', () => {
    expect(markdownToPlainText('One\n\n- Two\n- Three')).toBe('One Two Three')
  })

  it('keeps text when markdown is cut off in the middle of formatting', () => {
    expect(markdownToPlainText('Some **trunca')).toBe('Some **trunca')
  })

  it('returns an empty string for empty markdown', () => {
    expect(markdownToPlainText('')).toBe('')
  })
})
