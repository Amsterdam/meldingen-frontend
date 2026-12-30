import { InMemoryLogRecordExporter, LoggerProvider, SimpleLogRecordProcessor } from '@opentelemetry/sdk-logs'

import { createMaskingLogRecordProcessor } from './createMaskingLogRecordProcessor'

const exporter = new InMemoryLogRecordExporter()
const provider = new LoggerProvider({
  processors: [createMaskingLogRecordProcessor(), new SimpleLogRecordProcessor({ exporter })],
})
const logger = provider.getLogger('test')

describe('createMaskingLogRecordProcessor', () => {
  afterEach(() => {
    exporter.reset()
  })

  afterAll(async () => {
    await provider.shutdown()
  })

  it('masks the body and attributes', async () => {
    logger.emit({
      attributes: { 'client.address': 'secret', 'exception.message': 'secret', 'melding.id': 123 },
      body: 'Failed to fetch /melding?token=secret',
    })

    await provider.forceFlush()

    const [{ attributes, body }] = exporter.getFinishedLogRecords()

    expect(body).toBe('Failed to fetch /melding?token=[REDACTED]')
    expect(attributes).toEqual({
      'client.address': '[REDACTED]',
      'exception.message': '[REDACTED]',
      'melding.id': 123,
    })
  })

  it('masks a body that is not a string', async () => {
    logger.emit({ body: { name: 'secret' } })
    await provider.forceFlush()

    expect(exporter.getFinishedLogRecords()[0].body).toBe('[REDACTED]')
  })
})
