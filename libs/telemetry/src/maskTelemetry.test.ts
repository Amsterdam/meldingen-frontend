import { maskAttributes, maskUrlQueries } from './maskTelemetry'

describe('maskUrlQueries', () => {
  it.each([
    ['a token', '/melding?token=secret', '/melding?token=[REDACTED]'],
    ['an encoded key', '/melding?%74oken=secret', '/melding?%74oken=[REDACTED]'],
    ['an allowed parameter', '/melding?limit=10&token=secret', '/melding?limit=10&token=[REDACTED]'],
    [
      'a login code',
      '/api/auth/callback?code=secret&state=secret',
      '/api/auth/callback?code=[REDACTED]&state=[REDACTED]',
    ],
    ['an address', 'https://pdok.nl/free?q=Dam%201&rows=1', 'https://pdok.nl/free?q=[REDACTED]&rows=[REDACTED]'],
    ['an address with an unencoded &', '/free?q=Dam&Rokin&limit=1', '/free?q=[REDACTED]&[REDACTED]&limit=1'],
    ['a value with parentheses', '/free?q=Dam%20(secret)', '/free?q=[REDACTED]'],
    ['a value with a nested URL', '/signin?callbackUrl=/a?limit=secret', '/signin?callbackUrl=[REDACTED]'],
    ['an empty part', '/melding?limit=10&', '/melding?limit=10&'],
    ['an address with an unencoded #', '/free?q=Dam#1,%20secret&limit=1', '/free?q=[REDACTED]#[REDACTED]'],
    [
      'an address with an unencoded space',
      '/free?q=Dam 1&token=secret&limit=1',
      '/free?q=[REDACTED]&token=[REDACTED]&limit=1',
    ],
    ['an unencoded # and space', '/free?q=Dam#1, secret', '/free?q=[REDACTED]#[REDACTED]'],
    ['a fragment after an empty query', '/melding?#token=secret', '/melding?#[REDACTED]'],
    ['several URLs', 'from /a?x=secret to /b?y=secret now', 'from /a?x=[REDACTED]'],
    ['a URL after an allowed parameter', 'from /a?limit=1 to /b?y=secret', 'from /a?limit=[REDACTED]'],
    ['URLs on separate lines', '/a?x=secret\n/b?y=secret', '/a?x=[REDACTED]\n/b?y=[REDACTED]'],
  ])('masks %s', (_, text, expected) => {
    expect(maskUrlQueries(text)).toBe(expected)
  })

  it.each(['/melding/123', 'What happened? No idea', ''])('keeps text without a query: "%s"', (text) => {
    expect(maskUrlQueries(text)).toBe(text)
  })
})

describe('maskAttributes', () => {
  it('keeps the values of allowed attributes', () => {
    const attributes = { 'http.route': '/melding/[meldingId]', 'http.status_code': 200, 'next.rsc': false }

    expect(maskAttributes(attributes)).toEqual(attributes)
  })

  it('masks the values of other attributes, but keeps their names', () => {
    expect(maskAttributes({ 'client.address': '192.0.2.1', 'custom.count': 3 })).toEqual({
      'client.address': '[REDACTED]',
      'custom.count': '[REDACTED]',
    })
  })

  it('masks query values in allowed attributes', () => {
    expect(maskAttributes({ 'http.target': '/melding?token=secret' })).toEqual({
      'http.target': '/melding?token=[REDACTED]',
    })
  })

  it('masks lists and objects, and leaves out undefined values', () => {
    expect(
      maskAttributes({ 'http.route': ['secret'], 'melding.id': { name: 'secret' }, 'next.error.digest': undefined }),
    ).toEqual({ 'http.route': '[REDACTED]', 'melding.id': '[REDACTED]' })
  })

  it.each(['Error', 'ReferenceError', 'TypeError'])('keeps the message of a %s, with masked queries', (type) => {
    expect(
      maskAttributes({ 'exception.message': 'Invalid URL: /melding?token=secret', 'exception.type': type }),
    ).toEqual({ 'exception.message': 'Invalid URL: /melding?token=[REDACTED]', 'exception.type': type })
  })

  it.each(['RangeError', 'SyntaxError', 'UnknownError', undefined])(
    'masks the message of an error with type %s',
    (type) => {
      expect(maskAttributes({ 'exception.message': 'jan@example.com', 'exception.type': type })).toMatchObject({
        'exception.message': '[REDACTED]',
      })
    },
  )

  it('keeps only the frames of a Chrome or Node stack trace', () => {
    const stackTrace = [
      'SyntaxError: Unexpected token, "secret',
      '  at home, call 0612345678" is not valid JSON',
      '    at JSON.parse (<anonymous>)',
      '    at parseNote (/app/notes.js:10:5)',
      '    at async https://example.com/chunk.js?v=secret:1:200',
      '    at render (https://example.com/chunk.js?v=secret:3:4)',
    ].join('\n')

    expect(maskAttributes({ 'exception.stacktrace': stackTrace })).toEqual({
      'exception.stacktrace': [
        '    at parseNote (/app/notes.js:10:5)',
        '    at async https://example.com/chunk.js?v=[REDACTED]:1:200',
        '    at render (https://example.com/chunk.js?v=[REDACTED]:3:4)',
      ].join('\n'),
    })
  })

  it.each(['jan@example.com:10:5', '  at home, Dam 1:10:5'])(
    'removes a line of the error message that looks like a frame: "%s"',
    (line) => {
      const message = `Invalid note:\n${line}`

      expect(
        maskAttributes({
          'exception.message': message,
          'exception.stacktrace': `SyntaxError: ${message}\n    at parseNote (/app/notes.js:10:5)`,
          'exception.type': 'SyntaxError',
        }),
      ).toEqual({
        'exception.message': '[REDACTED]',
        'exception.stacktrace': '    at parseNote (/app/notes.js:10:5)',
        'exception.type': 'SyntaxError',
      })
    },
  )

  it('keeps only the frames of a Firefox or Safari stack trace', () => {
    const stackTrace =
      'mail jan@example.com\nparseNote@https://example.com/notes.js:10:5\n@https://example.com/a.js:1:2'

    expect(maskAttributes({ 'exception.stacktrace': stackTrace })).toEqual({
      'exception.stacktrace': 'parseNote@https://example.com/notes.js:10:5\n@https://example.com/a.js:1:2',
    })
  })
})
