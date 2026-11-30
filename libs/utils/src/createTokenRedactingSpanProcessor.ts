import type { Attributes } from '@opentelemetry/api'
import type { SpanProcessor } from '@opentelemetry/sdk-trace-base'

const redactTokens = (text: string): string =>
  text.replace(/([?&])([^=?&#\s]+)=([^&#\s]*)/g, (match: string, separator: string, key: string) => {
    const decodedKey = key.replace(/%([0-9a-f]{2})/gi, (_: string, hex: string) =>
      String.fromCharCode(parseInt(hex, 16)),
    )

    return ['callbackurl', 'token'].includes(decodedKey.toLowerCase()) ? `${separator}${key}=[REDACTED]` : match
  })

const redactAttributes = (attributes: Attributes) => {
  for (const [key, value] of Object.entries(attributes)) {
    const redact = (text: string) => (key === 'url.query' ? redactTokens(`?${text}`).slice(1) : redactTokens(text))

    if (typeof value === 'string') {
      attributes[key] = redact(value)
    } else if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
      attributes[key] = value.map(redact)
    }
  }
}

export const createTokenRedactingSpanProcessor = (): SpanProcessor => ({
  forceFlush: async () => {},
  onEnd: () => {},
  // onEnding runs before the span becomes immutable and before any exporter receives it.
  onEnding: (span) => {
    span.updateName(redactTokens(span.name))
    redactAttributes(span.attributes)

    for (const event of span.events) {
      if (event.attributes) {
        redactAttributes(event.attributes)
      }
    }

    if (span.status.message) {
      span.setStatus({ ...span.status, message: redactTokens(span.status.message) })
    }
  },
  onStart: () => {},
  shutdown: async () => {},
})
