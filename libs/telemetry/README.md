# Telemetry

Masks sensitive data in OpenTelemetry traces and logs before they are exported.

Nothing is sent unless it is listed in [telemetryAllowlist.ts](./src/telemetryAllowlist.ts). Everything else is replaced by `[REDACTED]`.

Register the masking processors before the processors that export:

```typescript
registerOTel({
  logRecordProcessors: [createMaskingLogRecordProcessor(), new BatchLogRecordProcessor({ exporter })],
  serviceName: 'my-app',
  spanProcessors: [createMaskingSpanProcessor(), 'auto'],
})
```
