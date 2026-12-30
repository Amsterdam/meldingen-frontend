import type { SpanProcessor } from '@opentelemetry/sdk-trace-base'

import { isAllowedErrorType, maskAttributes, maskUrlQueries, REDACTED } from './maskTelemetry'

/** Masks every span with the telemetry allowlist. Register it before the processors that export spans. */
export const createMaskingSpanProcessor = (): SpanProcessor => ({
  forceFlush: async () => {},
  onEnd: () => {},
  // onEnding runs before the span becomes immutable and before any exporter receives it.
  onEnding: (span) => {
    const { message } = span.status

    if (message) {
      // The status repeats the message of a recorded exception, but does not contain its type
      const isAllowedMessage = span.events.some(
        ({ attributes }) =>
          attributes?.['exception.message'] === message && isAllowedErrorType(attributes['exception.type']),
      )

      span.setStatus({ ...span.status, message: isAllowedMessage ? maskUrlQueries(message) : REDACTED })
    }

    span.updateName(maskUrlQueries(span.name))

    for (const event of span.events) {
      event.name = maskUrlQueries(event.name)
    }

    for (const { attributes } of [span, ...span.events, ...span.links]) {
      if (attributes) Object.assign(attributes, maskAttributes(attributes))
    }
  },
  onStart: () => {},
  shutdown: async () => {},
})
