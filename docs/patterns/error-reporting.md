# Error reporting

This page describes how errors are reported to our observability stack.
For how errors are shown to users, see [the error handling documentation](./error-handling.md).

At the time of writing, error reporting is only set up in the Back Office, on the server and in the browser.

## Table of contents

- [Table of contents](#table-of-contents)
- [OpenTelemetry is the source](#opentelemetry-is-the-source)
- [What is collected automatically](#what-is-collected-automatically)
- [When to report manually](#when-to-report-manually)
- [What not to report](#what-not-to-report)
- [What we send](#what-we-send)
  - [What never to put in a report](#what-never-to-put-in-a-report)
  - [Adding to the allowlist](#adding-to-the-allowlist)
- [How to report](#how-to-report)
- [Current reporting points](#current-reporting-points)
- [Errors in the browser](#errors-in-the-browser)
  - [What is reported automatically](#what-is-reported-automatically)
  - [How to report from the browser](#how-to-report-from-the-browser)
  - [The endpoint](#the-endpoint)
- [Checking reports locally](#checking-reports-locally)
- [Not covered yet](#not-covered-yet)

## OpenTelemetry is the source

On the server, OpenTelemetry (OTel) is our source of errors.
`src/instrumentation.ts` registers OTel with [`@vercel/otel`](https://github.com/vercel/otel), which sends traces and logs to an OTel Collector over OTLP.
The back end sends its own traces, so a failing request can be followed from the Back Office into the back end.

We do not add our own wrappers or interceptors around the API client.
Its requests from the server are traced on our side and on the back end side, and its requests from the browser on the back end side, so reporting them again would only add duplicates.

Keep the `@opentelemetry/*` packages within the version ranges `@vercel/otel` accepts, and on the same versions it resolves.
Two copies of `@opentelemetry/api` or `@opentelemetry/api-logs` would each have their own global state, so `report` would not find the logger that `registerOTel` registered.

## What is collected automatically

On the server, OTel and Next.js collect the following. For the browser, see [Errors in the browser](#errors-in-the-browser).

| Source                        | What it covers                                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `@vercel/otel` traces         | Every incoming request, and every outgoing `fetch`, including all API client calls to the back end. Failed responses show up on their span. |
| `onRequestError`              | Uncaught errors in page and layout renders, `generateMetadata`, Server Actions, Route Handlers and the proxy. Reported with `reportError`.  |
| Next.js itself (not reported) | `redirect()`, `notFound()` and other control-flow errors are filtered by Next.js before `onRequestError` is called. These are not errors.   |

`onRequestError` adds the route path, route type (`render`, `route`, `action` or `proxy`), render source, request method and, for render errors, the digest.
In production, Next.js replaces a server error's message in the browser with this digest, so it links what the browser received to the log record.

## When to report manually

Use `report` or `reportError` on the server, or `reportClientError` in the browser, for errors that are not a failed API client call and that automatic collection does not see or does not explain.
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
  The exception is a call from the browser that got no response at all (network or CORS failure): it never reached the back end, so nothing traced it.
- **Validation errors** from the back end (`422`). These are expected user input, not errors.
- **Errors you throw again.** `onRequestError` reports them once they leave the request. Reporting before throwing would report them twice.
- **Control flow**, such as `redirect()` and `notFound()`.

## What we send

**Nothing is sent unless it is on the allowlist.**
The list is in [`telemetryAllowlist.ts`](../../libs/telemetry/src/telemetryAllowlist.ts).
It applies to the logs of the Back Office, including browser reports, and to the traces of both the Back Office and the Melding form.

| Part                 | On the allowlist                                      | Everything else                                              |
| -------------------- | ----------------------------------------------------- | ------------------------------------------------------------ |
| Attributes           | Sent, with the query of any URL in the value masked   | The name is sent, the value becomes `[REDACTED]`             |
| URL query parameters | Sent                                                  | The key is sent, the value becomes `[REDACTED]`              |
| Error messages       | Sent, with the query of any URL in the message masked | `[REDACTED]`. The error type and stack frames are still sent |

For example, `/melding?token=abc123&limit=10` becomes `/melding?token=[REDACTED]&limit=10`.

### What never to put in a report

The allowlist decides which fields are sent. It does not check what is in them.
These are sent as you write them, apart from URL queries:

- the `message` you pass to `report`, `reportError` or `reportClientError`
- the values of allowed attributes
- the message of an error with an allowed type. This includes every `new Error(...)` we throw, because uncaught errors are reported automatically
- the path of a URL

Never put any of the following in them:

- Form values and other user input, such as contact details, addresses, and the text of a melding or note
- Names and email addresses
- Tokens, cookies, request headers, and login codes
- File names
- API errors and responses. A validation error (`422`) can repeat what the user entered

```typescript
// Do: a fixed message, with the variable part in an allowed attribute
report({ attributes: { 'melding.id': id }, message: 'Failed to prefill existing melding' })
throw new Error('Failed to fetch melding.')

// Don't: these send an API response and a file name
report({ message: `Failed to prefill: ${JSON.stringify(error)}` })
throw new Error(`Could not upload ${file.name}`)
```

Do not pass an API error as the `cause` of an error either.
We do not send the cause, but Next.js prints it to the server console, where the allowlist does not apply.
Some existing code still does this.

### Adding to the allowlist

A masked value is not a bug. Only add an entry when you need the value to solve problems.

1. Find the exact name. Masked attributes and query parameters keep their name in the telemetry, so you can copy it from there.
2. Check every value it can have, not only the one you are looking at. If any of them can contain personal data or a token, do not add it.
3. Add it to the matching list in `telemetryAllowlist.ts`. Use the exact name, without wildcards.
4. Add a comment that says what it contains, unless the name makes that obvious.
5. [Check the result locally](#checking-reports-locally).

Be extra careful with error types: allowing one sends the messages of all errors of that type, including those thrown by libraries.
`SyntaxError` and `RangeError` are left out because their messages can quote user input.

Next.js and `@vercel/otel` can rename attributes. After upgrading them, check whether attributes we need are now masked.

## How to report

> Never report personal data or tokens. See [What never to put in a report](#what-never-to-put-in-a-report).

Both helpers live in `src/app/_utils/errorReporting/report.ts` and send one OTel log record.
They only work on the server; without a registered logger they do nothing, so calling them never throws.
In client components, use `reportClientError` instead, see [How to report from the browser](#how-to-report-from-the-browser).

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
  Only names on the allowlist are accepted, any other is a type error. See [Adding to the allowlist](#adding-to-the-allowlist).

Tests mock the module with `vi.hoisted` and `vi.mock`, and assert that `reportError` was called with the expected error and message.

## Current reporting points

| Where                                                      | What is reported                                                                       | Severity |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------- |
| `src/instrumentation.ts` (`onRequestError`)                | Uncaught server errors                                                                 | `ERROR`  |
| `src/app/_authentication/authOptions.ts`                   | A failed access token refresh (Keycloak)                                               | `ERROR`  |
| `src/proxy.ts`                                             | A session cookie NextAuth cannot read, e.g. after `NEXTAUTH_SECRET` changed            | `WARN`   |
| `src/app/api/melding/[meldingId]/attachment/route.ts`      | A failure while forwarding an attachment upload to the back end                        | `ERROR`  |
| `src/app/melden/page.tsx`                                  | A failure to prefill an existing melding or note. The form still renders without them. | `WARN`   |
| `src/app/error.tsx`                                        | Uncaught browser errors in a page                                                      | `ERROR`  |
| `src/instrumentation-client.ts`                            | Uncaught browser errors and unhandled rejections outside React                         | `ERROR`  |
| `src/app/melden/_components/PrimaryField/PrimaryField.tsx` | A prefetch request that got no response (network, CORS)                                | `WARN`   |

## Errors in the browser

The browser cannot reach the OTel Collector, so it sends error reports to our own Route Handler, `POST /api/error-report`.
The Route Handler checks the report and writes it with `report`, like any other record.

### What is reported automatically

| Source                          | What it covers                                                                                  | `report.source`  |
| ------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------- |
| `src/app/error.tsx`             | Errors thrown while rendering a page in the browser                                             | `error-boundary` |
| `src/instrumentation-client.ts` | Errors outside React rendering: event handlers, timers, third-party code and unhandled promises | `global-handler` |

These overlap with neither each other nor the server:

- Errors that `error.tsx` catches do not reach the window `error` event, so they are not reported twice.
- Errors from the server carry a `digest`. `onRequestError` has already reported them, so both skip them.
- `error` events without an error object are skipped. These are cross-origin `Script error.` messages and `ResizeObserver loop` warnings, which contain nothing useful.

### How to report from the browser

Use `reportClientError` in client components, for errors we catch and recover from (see [When to report manually](#when-to-report-manually)):

```typescript
import { reportClientError } from '~/app/_utils/errorReporting/reportClientError'

reportClientError(error, { message: 'Failed to prefetch melding', severity: 'WARN', source: 'call-site' })
```

The same rules apply as for `report`: a fixed `message`, and [no personal data or tokens](#what-never-to-put-in-a-report).

`reportClientError` never throws. It limits what one page load can send:

- **Each error is sent once per page load,** keyed on `message` and the error message. An error thrown in a loop is reported once.
- **At most 20 reports per page load.** This is a safety net for errors whose message changes on every throw, such as one with an id or timestamp in it, which the duplicate check cannot catch.
- **It uses `fetch` with `keepalive`,** so a report still arrives when the page is closed or left. Browsers refuse `keepalive` bodies larger than 64 KB.

### The endpoint

Anyone with a session can write records through `/api/error-report`, so the endpoint accepts as little as possible:

1. The request must come from the same origin (`403`) and have a session (`401`).
2. The body must be JSON (`415`) and at most 64 KB (`413`). The limit matches the browser's `keepalive` limit, so every report `reportClientError` sends is accepted. A larger body is rejected rather than trimmed. Next.js sets no body limit for Route Handlers. The proxy's `proxyClientMaxBodySize` (10 MB by default) cuts a body short instead of rejecting it. The proxy has already read the whole body by then, so we check its length after reading it.
3. The body must match a fixed set of fields (`400`). Unknown fields are rejected.

Every record gets `report.origin: browser`. Its content comes from the browser and cannot be trusted, so it must be possible to tell it apart from records the server writes itself.

## Checking reports locally

1. Run an OTel Collector that accepts OTLP over HTTP on port `4318`, and a trace viewer such as Jaeger.
2. Set `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318` in `apps/back-office/.env`.
3. Start the Back Office and trigger the error.
   Traces show up in Jaeger; log records show up wherever the Collector sends logs, such as its `debug` exporter.

To trigger a browser report, run `setTimeout(() => { throw new Error('Test') })` in the browser console while signed in.
The Network tab shows a `POST` to `/api/error-report` with a `204` response.

> If you have the containers running from the backend repo, you'll have access to Jaeger
> Jaeger only shows traces, not logs. Accessible on port `16686` by default

## Not covered yet

- **`global-error.tsx`.** Errors in the root layout's client components show Next.js's default page and are not reported from the browser yet. See the Jira ticket.
- **`parseNoteDocument`.** It only runs in server actions, but its file is also imported by client components for `markdownManager`. Importing `report` there would add OpenTelemetry to the browser bundle, so it still logs to the console. Moving `parseNoteDocument` to a server-only file would fix this.
- **The Melding form and Admin.** Only the Back Office reports errors for now.
