# Melding Form

The Melding Form application allows the general public to create nuisance reports.

This is the general flow of the app:

```mermaid
graph LR
    MF["Main form"] --> ML["Text recognition algorithm"]
    ML --> AQ["Additional questions"]
    AQ --> CF["Contact form"]
    CF --> SM["Summary"]
```

## Getting started

Run `npm run dev:mf` in the root directory to start the Melding Form app.

## Environment variables

Client variables are embedded in the browser bundle at build time. Next.js
configuration validates them before the build starts and rejects missing or empty
values. Changing them requires a rebuild. They are also validated at server startup
and when the client environment module loads.
Validation errors include Zod feedback identifying invalid variables and the reason.

### Client-side

| Variable                           | Required | Purpose                                                     |
| ---------------------------------- | -------- | ----------------------------------------------------------- |
| `NEXT_PUBLIC_BACKEND_BASE_URL`     | Yes      | Backend URL for browser API requests and attachment uploads |
| `NEXT_PUBLIC_BACK_OFFICE_BASE_URL` | Yes      | Back Office links, including the client-rendered navigation |

### Server-side

Server variables are validated by the server environment module and at server
startup; they are also needed by builds that evaluate server code.

| Variable                         | Required | Purpose                                                |
| -------------------------------- | -------- | ------------------------------------------------------ |
| `NEXT_INTERNAL_BACKEND_BASE_URL` | Yes      | Backend URL for server API requests                    |
| `MELDING_FORM_BASE_URL`          | Yes      | Public Melding Form URL used for server-side redirects |

## Caches

This table tracks implemented server-side caches. Policies apply to calls through
the linked helpers, not automatically to every request to an endpoint.

Both caches use Next.js's built-in `cacheLife('hours')` profile, with a client
stale time of **5 minutes**. After that time, the client checks with the server
when the content is needed again.

| Endpoint                            | Cached data                              | Revalidate after | Expire after | Invalidation    | Implementation                                                                     |
| ----------------------------------- | ---------------------------------------- | ---------------- | ------------ | --------------- | ---------------------------------------------------------------------------------- |
| `GET /static-form/`                 | List of static forms                     | 1 hour           | 1 day        | Time-based only | [getCachedStaticForms](<./src/app/(general)/_utils/getCachedStaticForms.ts>)       |
| `GET /static-form/{static_form_id}` | Static form configuration, cached per ID | 1 hour           | 1 day        | Time-based only | [getCachedStaticFormById](<./src/app/(general)/_utils/getCachedStaticFormById.ts>) |

- **Revalidate after**: the next server request after this interval can receive
  cached data while a refresh runs in the background. This is not a scheduled refresh.
- **Expire after**: once the cached result reaches this age, the next server
  request must wait for fresh data.
- Report-specific responses, cookies, and tokens are not stored in these shared caches.

## Attachment previews

The attachment and summary pages fetch only attachment metadata during server
rendering. The browser loads each thumbnail independently from
`/bijlage/{attachmentId}/thumbnail`, so slow or unavailable previews do not delay
filenames or form controls.

The thumbnail route reads the report ID and token from session cookies and streams
the image from the backend. Tokens are not included in image URLs, and thumbnail
requests and responses use `no-store` to prevent caching report-specific images.
Failed previews are logged; filenames and controls remain available. Newly selected
files still use local object URLs for their previews.

Continuing from the attachment step invalidates its cached page, so back navigation
loads the current attachment list, including uploads and deletions.

The JavaScript-unavailable alert uses a native `noscript` fallback. Slow script
loading does not trigger the alert. Existing filenames, thumbnail images, and the
attachment count are visible in the server-rendered HTML, before hydration.
Only the upload and delete controls wait for hydration.
