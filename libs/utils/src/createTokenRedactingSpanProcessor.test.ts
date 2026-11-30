import { SpanStatusCode } from '@opentelemetry/api'
import { BasicTracerProvider, InMemorySpanExporter, SimpleSpanProcessor } from '@opentelemetry/sdk-trace-base'

import { createTokenRedactingSpanProcessor } from './createTokenRedactingSpanProcessor'

describe('createTokenRedactingSpanProcessor', () => {
  it('preserves events without attributes', async () => {
    const exporter = new InMemorySpanExporter()
    const provider = new BasicTracerProvider({
      spanProcessors: [
        {
          ...createTokenRedactingSpanProcessor(),
          onStart: (span) => {
            span.events.push({ name: 'started', time: span.startTime })
          },
        },
        new SimpleSpanProcessor(exporter),
      ],
    })
    const span = provider.getTracer('test').startSpan('fetch')

    span.end()
    await provider.forceFlush()

    const [exported] = exporter.getFinishedSpans()

    expect(exported.events).toEqual([{ name: 'started', time: exported.startTime }])

    await provider.shutdown()
  })

  it('redacts exception and event attributes and status messages before export', async () => {
    const exporter = new InMemorySpanExporter()
    const provider = new BasicTracerProvider({
      spanProcessors: [createTokenRedactingSpanProcessor(), new SimpleSpanProcessor(exporter)],
    })
    const span = provider.getTracer('test').startSpan('fetch')
    const message = 'Request failed: /melding/42?token=live-secret&limit=10'
    const stack = `Error: ${message}\n    at /melding/42?token=stack-secret`

    span.recordException({ message, stack })
    span.addEvent('retry', {
      attempts: 2,
      'url.query': 'token=query-secret&limit=10',
      urls: ['/melding/42?%74oken=event-secret', '/melding/42?limit=10'],
    })
    span.addEvent('finished')
    span.setStatus({ code: SpanStatusCode.ERROR, message })
    span.end()
    await provider.forceFlush()

    const [exported] = exporter.getFinishedSpans()

    expect(exported.events[0].attributes).toMatchObject({
      'exception.message': 'Request failed: /melding/42?token=[REDACTED]&limit=10',
      'exception.stacktrace':
        'Error: Request failed: /melding/42?token=[REDACTED]&limit=10\n    at /melding/42?token=[REDACTED]',
    })
    expect(exported.events[1].attributes).toEqual({
      attempts: 2,
      'url.query': 'token=[REDACTED]&limit=10',
      urls: ['/melding/42?%74oken=[REDACTED]', '/melding/42?limit=10'],
    })
    expect(exported.events[2].name).toBe('finished')
    expect(exported.status).toEqual({
      code: SpanStatusCode.ERROR,
      message: 'Request failed: /melding/42?token=[REDACTED]&limit=10',
    })
    expect(JSON.stringify(exported.events)).not.toContain('secret')

    await provider.shutdown()
  })

  it('redacts final span names and URL attributes before export', async () => {
    const exporter = new InMemorySpanExporter()
    const provider = new BasicTracerProvider({
      spanProcessors: [createTokenRedactingSpanProcessor(), new SimpleSpanProcessor(exporter)],
    })
    const url = 'https://backend.example/melding/42?token=live-secret&limit=10'
    const span = provider.getTracer('test').startSpan('fetch')

    span.updateName(`PATCH ${url}`)
    span.setAttributes({
      'http.target': '/melding/42?token=live-secret&limit=10',
      'http.url': url,
      'url.full': url,
      'url.query': 'token=live-secret&limit=10',
    })
    span.end()
    await provider.forceFlush()

    const [exported] = exporter.getFinishedSpans()

    expect(exported.name).toBe('PATCH https://backend.example/melding/42?token=[REDACTED]&limit=10')
    expect(exported.attributes).toEqual({
      'http.target': '/melding/42?token=[REDACTED]&limit=10',
      'http.url': 'https://backend.example/melding/42?token=[REDACTED]&limit=10',
      'url.full': 'https://backend.example/melding/42?token=[REDACTED]&limit=10',
      'url.query': 'token=[REDACTED]&limit=10',
    })
    await provider.shutdown()
  })

  it('redacts repeated and encoded token keys, including URLs in string arrays', async () => {
    const exporter = new InMemorySpanExporter()
    const provider = new BasicTracerProvider({
      spanProcessors: [createTokenRedactingSpanProcessor(), new SimpleSpanProcessor(exporter)],
    })
    const span = provider.getTracer('test').startSpan('fetch /melding?%74oken=first&TOKEN=second#fragment')

    span.setAttributes({
      'custom.urls': ['/melding?x=1&token=third', '/melding?token=&next=public'],
      'http.status_code': 200,
      public: 'unchanged',
      'public.booleans': [true, false],
      'public.numbers': [1, 2],
      'url.query': 'x=1&%54%4f%4b%45%4e=fourth',
    })
    span.end()
    await provider.forceFlush()

    const [exported] = exporter.getFinishedSpans()

    expect(exported.name).toBe('fetch /melding?%74oken=[REDACTED]&TOKEN=[REDACTED]#fragment')
    expect(exported.attributes).toEqual({
      'custom.urls': ['/melding?x=1&token=[REDACTED]', '/melding?token=[REDACTED]&next=public'],
      'http.status_code': 200,
      public: 'unchanged',
      'public.booleans': [true, false],
      'public.numbers': [1, 2],
      'url.query': 'x=1&%54%4f%4b%45%4e=[REDACTED]',
    })

    await provider.shutdown()
  })

  it('preserves malformed unrelated query keys while redacting valid token parameters', async () => {
    const exporter = new InMemorySpanExporter()
    const provider = new BasicTracerProvider({
      spanProcessors: [createTokenRedactingSpanProcessor(), new SimpleSpanProcessor(exporter)],
    })
    const span = provider.getTracer('test').startSpan('GET /melding?bad%=public&token=secret')

    span.end()
    await provider.forceFlush()

    expect(exporter.getFinishedSpans()[0].name).toBe('GET /melding?bad%=public&token=[REDACTED]')

    await provider.shutdown()
  })
})
