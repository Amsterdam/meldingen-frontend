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

With Cache Components enabled, Next.js preserves form pages using React Activity.
Updating an uncontrolled input's `defaultValue` does not replace its current value.
After a successful submission resets the form, returning to it can therefore show an older answer even when the server sends the latest one.

Melding Form pages key their client form component by the report ID and saved answers.
Changed answers remount the form, resetting inputs, validation state, character counts, and conditional visibility together.
When the saved answers are unchanged, the key stays stable so unsaved drafts survive navigation.

Successful contact and additional-question actions call `refresh()` before redirecting so browser Back/Forward does not reuse an old server payload.
The primary-question action already invalidates that navigation cache by updating session cookies.
This does not invalidate cached form schemas; the keys are still needed to reset retained client state when fresh answers arrive.
