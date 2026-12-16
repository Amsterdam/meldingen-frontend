# Error reporting

This page describes how errors are reported to our observability stack.
For how errors are shown to users, see [the error handling documentation](./error-handling.md).

At the time of writing, error reporting is only set up in the Back Office, and only on the server.

## Table of contents

- [Table of contents](#table-of-contents)
- [OpenTelemetry is the source](#opentelemetry-is-the-source)
- [What is collected automatically](#what-is-collected-automatically)
- [When to report manually](#when-to-report-manually)
- [What not to report](#what-not-to-report)
- [How to report](#how-to-report)
- [Current reporting points](#current-reporting-points)
- [Checking reports locally](#checking-reports-locally)
- [Not covered yet](#not-covered-yet)

## OpenTelemetry is the source

On the server, OpenTelemetry (OTel) is our source of errors.
`src/instrumentation.ts` registers OTel with [`@vercel/otel`](https://github.com/vercel/otel), which sends traces and logs to an OTel Collector over OTLP.
The back end sends its own traces, so a failing request can be followed from the Back Office into the back end.

We do not add our own wrappers or interceptors around the API client.
Its requests are already traced on our side and on the back end side, so reporting them again would only add duplicates.

Keep the `@opentelemetry/*` packages within the version ranges `@vercel/otel` accepts, and on the same versions it resolves.
Two copies of `@opentelemetry/api` or `@opentelemetry/api-logs` would each have their own global state, so `report` would not find the logger that `registerOTel` registered.

## What is collected automatically

| Source                        | What it covers                                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `@vercel/otel` traces         | Every incoming request, and every outgoing `fetch`, including all API client calls to the back end. Failed responses show up on their span. |
| `onRequestError`              | Uncaught errors in page and layout renders, `generateMetadata`, Server Actions, Route Handlers and the proxy. Reported with `reportError`.  |
| Next.js itself (not reported) | `redirect()`, `notFound()` and other control-flow errors are filtered by Next.js before `onRequestError` is called. These are not errors.   |

`onRequestError` adds the route path, route type (`render`, `route`, `action` or `proxy`), render source, request method and, for render errors, the digest.
In production, Next.js replaces a server error's message in the browser with this digest, so it links what the browser received to the log record.

## When to report manually

Use `report` or `reportError` for errors that are not a failed API client call and that automatic collection does not see or does not explain.
In practice that means:

- **Errors we catch and recover from.**
  When code catches an error and falls back to something else, nothing is thrown, so `onRequestError` never sees it.
  For example, a Route Handler that catches a failure and returns a `500` response, or a parser that falls back to an empty value.
- **Errors inside libraries that hide them.**
  For example, NextAuth logs its own errors to the console, and its middleware treats an unreadable session cookie as signed out without logging anything.
  We do not set NextAuth's `logger` option to report its errors: setting it also enables the unauthenticated `POST /api/auth/_log` endpoint, which would let anyone write records to the Collector.
- **Calls that do not go through the API client.**
  For example, a plain `fetch` to an endpoint the API client does not cover, such as the Keycloak token endpoint.
  The request is still traced, but the trace does not say why it failed or what it meant for the user.
- **Call sites where we want more context.**
  When a span or an uncaught error alone does not tell us enough, report at the call site with a clear message and the attributes that do.

## What not to report

- **Failed API client calls**, including those that end in an `ApiErrorAlert`. These are traced already.
- **Validation errors** from the back end (`422`). These are expected user input, not errors.
- **Errors you throw again.** `onRequestError` reports them once they leave the request. Reporting before throwing would report them twice.
- **Control flow**, such as `redirect()` and `notFound()`.

## How to report

> Never report personal data or tokens. Redact them first.

Both helpers live in `src/app/_utils/errorReporting/report.ts` and send one OTel log record.
They only work on the server; without a registered logger they do nothing, so calling them never throws.

```typescript
import { report, reportError } from '~/app/_utils/errorReporting/report'

try {
  // ...
} catch (error) {
  // Adds exception.message, exception.stacktrace and exception.type
  reportError(error, { message: 'Failed to forward attachment upload to the backend' })
  return new Response(null, { status: 500 })
}

// For a situation that is not an Error object
report({ message: 'Session cookie present but unreadable', severity: 'WARN' })
```

- **`message`** describes what went wrong in a short sentence, such as `Failed to parse note document`.
  Keep it fixed: put variable values in `attributes`, so records can be grouped by message.
- **`severity`** defaults to `ERROR`. Use `WARN` for situations that are suspicious but not a failure.
- **`attributes`** add context. Use [OTel semantic convention](https://opentelemetry.io/docs/specs/semconv/) names where one exists, and a namespaced name otherwise.
  Which fields we add, and how we filter them, will be decided later.

Tests mock the module with `vi.hoisted` and `vi.mock`, and assert that `reportError` was called with the expected error and message.

## Current reporting points

| Where                                                 | What is reported                                                                       | Severity |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------- | -------- |
| `src/instrumentation.ts` (`onRequestError`)           | Uncaught server errors                                                                 | `ERROR`  |
| `src/app/_authentication/authOptions.ts`              | A failed access token refresh (Keycloak)                                               | `ERROR`  |
| `src/proxy.ts`                                        | A session cookie NextAuth cannot read, e.g. after `NEXTAUTH_SECRET` changed            | `WARN`   |
| `src/app/_utils/parseNoteDocument.ts`                 | A note document that cannot be parsed and is treated as empty                          | `ERROR`  |
| `src/app/api/melding/[meldingId]/attachment/route.ts` | A failure while forwarding an attachment upload to the back end                        | `ERROR`  |
| `src/app/melden/page.tsx`                             | A failure to prefill an existing melding or note. The form still renders without them. | `WARN`   |

## Checking reports locally

1. Run an OTel Collector that accepts OTLP over HTTP on port `4318`, and a trace viewer such as Jaeger.
2. Set `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318` in `apps/back-office/.env`.
3. Start the Back Office and trigger the error.
   Traces show up in Jaeger; log records show up wherever the Collector sends logs, such as its `debug` exporter.

> If you have the containers running from the backend repo, you'll have access to Jaeger
> Jaeger only shows traces, not logs. Accessible on port `16686` by default

## Not covered yet

- **Errors in the browser.** These will be reported later, through our own Route Handler.
- **Filtering and enriching data.** Screening records for sensitive data and adding fields will be done at a later stage.
- **The Melding form and Admin.** Only the Back Office reports errors for now.
