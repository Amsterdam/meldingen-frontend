# Form validation

Our form pages follow [NL Design System's form guidelines](https://nldesignsystem.nl/richtlijnen/formulieren/).
A part of that is validating a user's input, and communicating clearly when this input is not valid.

We use the following pattern to tell the user what's gone wrong and how to fix it:

- show the page again, with the form fields as the user filled them in
- show an [Invalid Form Alert](https://designsystem.amsterdam/?path=/docs/components-forms-invalid-form-alert--docs) at the top of the `main` container, and move keyboard focus to it
- add '(X invoerfouten) ' to the beginning of the page `<title>` so that screen readers announce it immediately
- show [Error message](https://designsystem.amsterdam/?path=/docs/components-forms-error-message--docs) components next to fields with errors

NL Design System's guidelines on this topic are largely based on gov.uk's guidelines.
For more information, see [Recover from validation errors - gov.uk](https://design-system.service.gov.uk/patterns/validation/#how-to-tell-the-user-about-validation-errors).

## Saved answers and navigation

Melding Form does not enable `cacheComponents`, so Next.js unmounts a page when the user leaves it.
Returning to a step starts from the latest saved answers. Unsaved input and validation errors are not preserved.

Browser Back/Forward can still reuse an old server payload.
When adding pages or actions, keep the following in mind:

- Every Server Action that saves data and redirects must call `refresh()` from `next/cache` before redirecting, unless it sets or deletes cookies, which already clears that payload.
  `refresh()` does not invalidate cached form schemas.
- Data that is saved from the browser without a Server Action, such as attachments, needs `router.refresh()` from `useRouter` instead.
  The Server Action that submits that step then does not need its own `refresh()`.
