# Error handling

This page describes how errors are shown to users.
For how errors are reported to our observability stack, see [the error reporting documentation](./error-reporting.md).

## Table of contents

- [Melding form](#melding-form)
  - [Common error handling strategy](#common-error-handling-strategy)
  - [Exceptions](#exceptions)
    - [Map page](#map-page)
    - [Attachments](#attachments)
- [Back office](#back-office)
  - [Common error handling strategy](#common-error-handling-strategy-1)
  - [Exceptions](#exceptions-1)
    - [Attachments](#attachments-1)

## Melding form

Most pages in the Melding form follow a common error handling strategy.
There are a few exceptions, which are detailed below.

### Common error handling strategy

- For errors occurring during page load, we show a general error page (`src/app/(general)/error.tsx` and `src/app/(map)/locatie/kies/error.tsx`).
  An error can be a server error, or a 4XX or 5XX response from the back end.
  These error pages are catch-all, so any error not specifically addressed will end up here.
  - An exception to this is the errors that happen when we retrieve answers that were given before.
    We consider these errors non-blocking, since you can still use the application without prefilled answers.
    All we do is log the errors.
- On page load for all pages except the first, we verify if the required session cookies (an `id` and `token`) are present.
  If they are absent, we redirect to the first page.
- If the melding belonging to these cookies has expired (the back end returns a `401`, or a `404` once it is cleaned up), we redirect to `/cookie-storing`, both on page load and when performing an action.
  An API client interceptor (`src/app/_utils/redirectWhenMeldingExpired.ts`) does this for server requests that send a melding token, so pages and actions do not have to check for it.
  It does not apply to requests from the browser, such as uploading and deleting attachments.
  The first page is an exception: on page load, it ignores the expired melding, so submitting the form creates a new one.
- When performing an action, an error may occur.
  This can be a server error, or a 4XX or 5XX response from the back end.
  In such cases, we display the current page with an `ApiErrorAlert` at the top of the `main` container.
- Form validation is also done by the back end.
  If a user’s submission fails validation, we show an `InvalidFormAlert` with the field-level errors, following [the form validation documentation](./form-validation.md).
- A page only ever shows one alert at a time: either `ApiErrorAlert` or `InvalidFormAlert`, never both.
- If session tokens are missing when executing an action, we redirect to `/cookie-storing`.
  From there, a user can start the form flow again.
  Users who came from the Back Office go back to its `/melden` page instead.
  Directly redirecting to the first page would be too abrupt, hence the intermediate page.
- When a user navigates to a path that does not exist, we show a `not-found` page.

### Exceptions

#### Map page

The map page (`/locatie/kies`) handles errors in a slightly different manner.
At the time of writing, we do not know how exactly.
When we do, we will update this section.

#### Attachments

The attachments page (`/bijlage`) handles errors slightly differently.  
It distinguishes between three types of errors:

- API errors: these include server errors or a 4XX or 5XX response when changing state or deleting an attachment.
- Generic errors: these are validation errors that affect the whole file upload module. For instance, when a user attempts to upload too many files.
- Validation errors: these are errors related to a specific file, such as a file that exceeds the size limit.

All three types of errors are displayed at the top of the page.  
However, validation errors also include an in-page link that takes the user directly to the corresponding upload, where the same error message is shown again.

## Back office

Most pages in the Back Office also follow a common error handling strategy.
There are a few exceptions, which are detailed below.

### Common error handling strategy

- For errors occurring during page load, we show a general error page (`src/app/error.tsx`).
  This is a catch-all, so any error not specifically addressed will end up here.
  - An exception to this is the errors that happen when we retrieve answers that were given before on the `/melden` page.
    We consider these errors non-blocking, since you can still create a melding without prefilled answers.
    All we do is report them with a `WARN` severity, following [the error reporting documentation](./error-reporting.md).
- Session validity is enforced up front instead of being checked on each page.
  `next-auth` middleware (`src/proxy.ts`) requires a valid session for every route, and the API client config (`src/app/_api-client/proxy.ts`) redirects to `/api/auth/signin` if the access token is missing or its refresh has failed.
  This replaces the cookie-presence check the Melding form does, since Back office is an authenticated app rather than an anonymous one.
- On the melding detail page and its subpages, a `404` response when fetching the melding or the note identified by the URL shows the `not-found` page.
  Attachment subpages also handle a `404` from the melding's attachment list this way.
  Other API errors still show the general error page; an empty list is not a missing resource.
- When performing an action, an error may occur.
  This can be a server error, or a 4XX or 5XX response from the back end.
  In such cases, we display the current page with an `ApiErrorAlert` at the top of the `main` container, the same pattern the Melding form uses for action errors.
  - An exception to this is submitting `/melden` for an existing melding that has expired.
    In that case, we create a new melding with the submitted answers.
- Form validation is also done by the back end.
  If a user’s submission fails validation, we show an `InvalidFormAlert` with the field-level errors, following [the form validation documentation](./form-validation.md).
- A page only ever shows one alert at a time: either `ApiErrorAlert` or `InvalidFormAlert`, never both.
- When a user navigates to a path that does not exist, we show a `not-found` page.

### Exceptions

#### Attachments

The attachments page (`/melding/{meldingId}/bestand-toevoegen`) handles errors slightly differently.
It distinguishes between three types of errors:

- API errors: these include server errors or a 4XX or 5XX response when posting or deleting an attachment.
- Generic errors: these are validation errors that affect the whole file upload module. For instance, when a user attempts to upload too many files.
- Validation errors: these are errors related to a specific file, such as a file that exceeds the size limit.

All three types of errors are displayed at the top of the page.
However, validation errors also include an in-page link that takes the user directly to the corresponding upload, where the same error message is shown again.
