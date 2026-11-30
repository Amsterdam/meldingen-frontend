import type { SpanProcessor } from '@opentelemetry/sdk-trace-base'

const redactTokens = (text: string): string =>
  text.replace(/([?&])([^=?&#\s]+)=([^&#\s]*)/g, (match: string, separator: string, key: string) => {
    const decodedKey = key.replace(/%([0-9a-f]{2})/gi, (_: string, hex: string) =>
      String.fromCharCode(parseInt(hex, 16)),
    )

    return ['callbackurl', 'token'].includes(decodedKey.toLowerCase()) ? `${separator}${key}=[REDACTED]` : match
  })

export const createTokenRedactingSpanProcessor = (): SpanProcessor => ({
  forceFlush: async () => {},
  onEnd: () => {},
  // onEnding runs before the span becomes immutable and before any exporter receives it.
  onEnding: (span) => {
    span.updateName(redactTokens(span.name))

    for (const [key, value] of Object.entries(span.attributes)) {
      const redact = (text: string) => (key === 'url.query' ? redactTokens(`?${text}`).slice(1) : redactTokens(text))

      if (typeof value === 'string') {
        span.setAttribute(key, redact(value))
      } else if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
        span.setAttribute(key, value.map(redact))
      }
    }
  },
  onStart: () => {},
  shutdown: async () => {},
})
