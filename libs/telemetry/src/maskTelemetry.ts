import { ALLOWED_ATTRIBUTES, ALLOWED_ERROR_TYPES, ALLOWED_QUERY_PARAMETERS } from './telemetryAllowlist'

export const REDACTED = '[REDACTED]'

const allowedAttributes = new Set<string>(ALLOWED_ATTRIBUTES)
const allowedErrorTypes = new Set<unknown>(ALLOWED_ERROR_TYPES)
const allowedQueryParameters = new Set<string>(ALLOWED_QUERY_PARAMETERS)

const maskQueryPart = (part: string) => {
  const separatorIndex = part.indexOf('=')

  // Without a '=', this can be the rest of an unencoded value, such as 'Rokin' in ?q=Dam&Rokin
  if (separatorIndex === -1) return part && REDACTED

  const key = part.slice(0, separatorIndex)

  // Text after a space is not part of an allowed value, and can contain another URL
  return allowedQueryParameters.has(key) && !/\s/.test(part) ? part : `${key}=${REDACTED}`
}

/**
 * Masks the query values of every URL in a text, except for the allowed query parameters.
 * Also masks a fragment after a query, because it can be the rest of a value with an unencoded '#'.
 * A query runs until the end of the line, because its values can contain unencoded spaces.
 */
export const maskUrlQueries = (text: string) =>
  text.replace(/\?([^\s#][^\n#]*)(#.*)?/g, (_, query: string, fragment?: string) => {
    const maskedQuery = query.split('&').map(maskQueryPart).join('&')

    return fragment ? `?${maskedQuery}#${REDACTED}` : `?${maskedQuery}`
  })

export const isAllowedErrorType = (errorType: unknown) => allowedErrorTypes.has(errorType)

// Matches the frames of Chrome and Node ('at fn (file:1:2)'), and of Firefox and Safari ('fn@file:1:2')
const STACK_FRAME_PATTERN = /^(\s*at .*|[^\s@]*@\S+)(:\d+:\d+\)?)$/

// Only keeps the frames. Removes the error message first, because its lines can look like frames
const maskStackTrace = (stackTrace: string, errorMessage: unknown) =>
  stackTrace
    .replace(String(errorMessage ?? ''), '')
    .split('\n')
    .map((line) => STACK_FRAME_PATTERN.exec(line))
    .filter((match) => match !== null)
    // Masking the location separately keeps the line number when the file URL has a query
    .map(([, file, position]) => `${maskUrlQueries(file)}${position}`)
    .join('\n')

const maskAttribute = (name: string, value: unknown, attributes: Record<string, unknown>) => {
  if (!allowedAttributes.has(name)) return REDACTED
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (typeof value !== 'string') return REDACTED

  if (name === 'exception.stacktrace') return maskStackTrace(value, attributes['exception.message'])
  if (name === 'exception.message' && !isAllowedErrorType(attributes['exception.type'])) return REDACTED

  return maskUrlQueries(value)
}

/** Returns the attributes with every value that is not allowed replaced by [REDACTED]. Names stay visible. */
export const maskAttributes = (attributes: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(attributes)
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => [name, maskAttribute(name, value, attributes)]),
  )
