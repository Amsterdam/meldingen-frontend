import { logs, SeverityNumber } from '@opentelemetry/api-logs'
import { InMemoryLogRecordExporter, LoggerProvider, SimpleLogRecordProcessor } from '@opentelemetry/sdk-logs'

import { report, reportError } from './report'

const exporter = new InMemoryLogRecordExporter()

const getEmittedLogs = () => exporter.getFinishedLogRecords()

describe('reporter', () => {
  beforeAll(() => {
    logs.setGlobalLoggerProvider(new LoggerProvider({ processors: [new SimpleLogRecordProcessor({ exporter })] }))
  })

  afterEach(() => {
    exporter.reset()
  })

  afterAll(() => {
    logs.disable()
  })

  describe('report', () => {
    it('emits a single log record with ERROR severity by default', () => {
      report({ message: 'Something went wrong' })

      const emittedLogs = getEmittedLogs()

      expect(emittedLogs).toHaveLength(1)
      expect(emittedLogs[0].body).toBe('Something went wrong')
      expect(emittedLogs[0].severityNumber).toBe(SeverityNumber.ERROR)
      expect(emittedLogs[0].severityText).toBe('ERROR')
    })

    it.each([
      ['TRACE', SeverityNumber.TRACE],
      ['DEBUG', SeverityNumber.DEBUG],
      ['INFO', SeverityNumber.INFO],
      ['WARN', SeverityNumber.WARN],
      ['FATAL', SeverityNumber.FATAL],
    ] as const)('emits a log record with %s severity', (severity, severityNumber) => {
      report({ message: 'Message', severity })

      const [logRecord] = getEmittedLogs()

      expect(logRecord.severityNumber).toBe(severityNumber)
      expect(logRecord.severityText).toBe(severity)
    })

    it('passes the attributes to the log record', () => {
      report({ attributes: { 'melding.id': 123 }, message: 'Message' })

      const [logRecord] = getEmittedLogs()

      expect(logRecord.attributes).toEqual({ 'melding.id': 123 })
    })

    it('uses the logger of the back office', () => {
      report({ message: 'Message' })

      const [logRecord] = getEmittedLogs()

      expect(logRecord.instrumentationScope.name).toBe('melding-back-office')
    })
  })

  describe('reportError', () => {
    it('emits a log record with the exception attributes of an Error', () => {
      const error = new TypeError('Invalid input')

      reportError(error)

      const emittedLogs = getEmittedLogs()

      expect(emittedLogs).toHaveLength(1)
      expect(emittedLogs[0].body).toBe('Invalid input')
      expect(emittedLogs[0].severityText).toBe('ERROR')
      expect(emittedLogs[0].attributes).toEqual({
        'exception.message': 'Invalid input',
        'exception.stacktrace': error.stack,
        'exception.type': 'TypeError',
      })
    })

    it('stringifies a value that is not an Error', () => {
      reportError('Plain string error')

      const [logRecord] = getEmittedLogs()

      expect(logRecord.body).toBe('Plain string error')
      expect(logRecord.attributes).toEqual({ 'exception.message': 'Plain string error' })
    })

    it('uses a fallback message for a value that cannot be converted to a string', () => {
      const valueWithoutPrototype = Object.create(null)

      expect(() => reportError(valueWithoutPrototype)).not.toThrow()

      const [logRecord] = getEmittedLogs()

      expect(logRecord.body).toBe('Thrown value could not be converted to a string')
      expect(logRecord.attributes).toEqual({
        'exception.message': 'Thrown value could not be converted to a string',
      })
    })

    it('uses the given message, severity and attributes', () => {
      reportError(new Error('Original'), {
        attributes: { 'melding.id': 123 },
        message: 'Could not update melding',
        severity: 'WARN',
      })

      const [logRecord] = getEmittedLogs()

      expect(logRecord.body).toBe('Could not update melding')
      expect(logRecord.severityNumber).toBe(SeverityNumber.WARN)
      expect(logRecord.attributes).toMatchObject({
        'exception.message': 'Original',
        'melding.id': 123,
      })
    })
  })
})
