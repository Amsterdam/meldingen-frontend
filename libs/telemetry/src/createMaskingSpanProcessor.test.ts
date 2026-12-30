import type { Span } from '@opentelemetry/api'
import type { Span as SdkSpan } from '@opentelemetry/sdk-trace-base'

import { SpanStatusCode } from '@opentelemetry/api'
import { BasicTracerProvider, InMemorySpanExporter, SimpleSpanProcessor } from '@opentelemetry/sdk-trace-base'

import { createMaskingSpanProcessor } from './createMaskingSpanProcessor'

const exporter = new InMemorySpanExporter()
const provider = new BasicTracerProvider({
  spanProcessors: [createMaskingSpanProcessor(), new SimpleSpanProcessor(exporter)],
})

const exportSpan = async (name: string, update: (span: Span) => void = () => {}) => {
  const span = provider.getTracer('test').startSpan(name)

  update(span)
  span.end()
  await provider.forceFlush()

  return exporter.getFinishedSpans()[0]
}

describe('createMaskingSpanProcessor', () => {
  afterEach(() => {
    exporter.reset()
  })

  afterAll(async () => {
    await provider.shutdown()
  })

  it('masks the span name and attributes', async () => {
    const url = 'https://api.pdok.nl/free?q=secret&limit=10'

    const { attributes, name } = await exportSpan(`fetch GET ${url}`, (span) =>
      span.setAttributes({ 'enduser.id': 'secret', 'http.method': 'GET', 'http.url': url }),
    )

    expect(name).toBe('fetch GET https://api.pdok.nl/free?q=[REDACTED]&limit=10')
    expect(attributes).toEqual({
      'enduser.id': '[REDACTED]',
      'http.method': 'GET',
      'http.url': 'https://api.pdok.nl/free?q=[REDACTED]&limit=10',
    })
  })

  it('masks a recorded exception and the status message that repeats it', async () => {
    const error = new SyntaxError('secret')

    const { events, status } = await exportSpan('render', (span) => {
      span.recordException(error)
      span.setStatus({ code: SpanStatusCode.ERROR, message: error.message })
    })

    expect(events[0].attributes).toMatchObject({ 'exception.message': '[REDACTED]', 'exception.type': 'SyntaxError' })
    expect(status).toEqual({ code: SpanStatusCode.ERROR, message: '[REDACTED]' })
    expect(JSON.stringify(events)).not.toContain('secret')
  })

  it('keeps the message of an allowed error type, with masked queries', async () => {
    const error = new TypeError('Invalid URL: /melding?token=secret')

    const { events, status } = await exportSpan('render', (span) => {
      span.recordException(error)
      span.setStatus({ code: SpanStatusCode.ERROR, message: error.message })
    })

    expect(events[0].attributes).toMatchObject({ 'exception.message': 'Invalid URL: /melding?token=[REDACTED]' })
    expect(status.message).toBe('Invalid URL: /melding?token=[REDACTED]')
  })

  it('masks a status message without a matching exception', async () => {
    const { status } = await exportSpan('render', (span) => {
      span.addEvent('retry')
      span.setStatus({ code: SpanStatusCode.ERROR, message: 'secret' })
    })

    expect(status.message).toBe('[REDACTED]')
  })

  it('keeps events without attributes', async () => {
    const { events } = await exportSpan('render', (span) => {
      ;(span as SdkSpan).events.push({ name: 'started', time: [0, 0] })
    })

    expect(events).toEqual([{ name: 'started', time: [0, 0] }])
  })

  it('masks queries in event names', async () => {
    const { events } = await exportSpan('render', (span) => {
      span.addEvent('retry /melding?token=secret')
    })

    expect(events[0].name).toBe('retry /melding?token=[REDACTED]')
  })

  it('masks the attributes of events and links', async () => {
    const { events, links } = await exportSpan('render', (span) => {
      span.addEvent('retry', { 'custom.value': 'secret' })
      span.addLink({ attributes: { 'custom.value': 'secret' }, context: span.spanContext() })
    })

    expect(events[0].attributes).toEqual({ 'custom.value': '[REDACTED]' })
    expect(links[0].attributes).toEqual({ 'custom.value': '[REDACTED]' })
  })
})
