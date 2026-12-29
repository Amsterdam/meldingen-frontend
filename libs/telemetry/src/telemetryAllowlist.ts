/**
 * Everything we may send in traces and logs. Anything that is not listed here is replaced by [REDACTED].
 *
 * Only use exact names, and only add an entry when its value can never contain personal data or tokens.
 * Query parameters in allowed values are masked separately, with ALLOWED_QUERY_PARAMETERS.
 */
export const ALLOWED_ATTRIBUTES = [
  // Requests, set by Next.js and @vercel/otel
  'http.client.name', // How the request was made: 'fetch' or 'http'
  'http.host', // Host and port of the requested server
  'http.method',
  'http.request.method',
  'http.response_content_length_uncompressed', // Size in bytes
  'http.response_time', // Duration in milliseconds
  'http.route', // Route pattern, such as /melding/[meldingId]
  'http.scheme', // 'http' or 'https'
  'http.status_code',
  'http.target', // Path of an incoming request. Can contain a melding id
  'http.url', // URL of an outgoing request. Can contain a melding id
  'net.peer.name', // Host name of the requested server, not of the visitor
  'net.peer.port',
  'operation.name', // Request type and method, such as fetch.GET
  'resource.name', // URL of an outgoing request without its query
  'url.path', // Path of the page a browser error happened on. Can contain a melding id

  // Next.js internals. These describe our code, not the request
  'next.bubble', // Whether an error is control flow, such as a redirect
  'next.clientComponentLoadCount',
  'next.error.digest', // Hash that links a browser error to the server error
  'next.page', // File of the page or layout
  'next.render_source',
  'next.route', // Route pattern
  'next.route_path', // Route pattern
  'next.route_type', // 'render', 'route', 'action' or 'proxy'
  'next.rsc', // Whether this is a React Server Components request
  'next.segment', // Route segment pattern
  'next.span_category',
  'next.span_name', // Contains a URL for some spans
  'next.span_type',

  // Errors. The message and stack trace are masked further, with ALLOWED_ERROR_TYPES
  'error.type', // Name of the error, or the status code
  'exception.message',
  'exception.stacktrace',
  'exception.type',

  // Our own attributes
  'melding.id', // Needed to find the melding an error is about
  'report.origin', // 'browser' for reports from the browser
  'report.source', // Which handler caught the browser error
] as const

export type AllowedAttribute = (typeof ALLOWED_ATTRIBUTES)[number]

export const ALLOWED_QUERY_PARAMETERS = [
  'limit', // Page size
  'offset', // Pagination offset
  'pagina',
  'page',
  'sort', // Field and direction
  'type', // Attachment size, such as 'thumbnail'
] as const

/**
 * Errors with a message we may send. Most of these are thrown by our own code, with a fixed message.
 *
 * Left out on purpose, because their messages can quote user input:
 * - SyntaxError: JSON.parse quotes the text it cannot parse.
 * - RangeError: ProseMirror, used by the rich text editor, quotes the text of a note.
 */
// export const ALLOWED_ERROR_TYPES = ['RangeError', 'ReferenceError', 'TypeError'] as const
export const ALLOWED_ERROR_TYPES = ['Error', 'ReferenceError', 'TypeError'] as const
