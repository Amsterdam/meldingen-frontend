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

## Back Office saved values and navigation

With Cache Components enabled, Next.js preserves recently visited pages using React Activity.
Fresh server props do not reset dirty uncontrolled inputs or state initialized from saved values.
Back Office edit pages therefore key the whole client form by the report ID and relevant saved values.
Changed saved values reset inputs, editor state, character counts, and old action errors together.

Successful status, urgency, label, category, and note actions call `refresh()` from `next/cache` before redirecting.
This prevents browser Back/Forward from restoring an older server payload.
Validation failures, API errors, and unchanged-value redirects do not refresh.
The existing no-op comparisons must receive the latest saved values, otherwise reverting an earlier change can incorrectly skip the API call.

The prefilled Back Office report form is also keyed by report identity and saved form values.
Its successful submission still navigates to Melding Form; it does not add a refresh to that cross-application redirect.
New note and reply forms retain their existing successful-action reset lifecycle.
