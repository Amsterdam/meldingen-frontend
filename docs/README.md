# Meldingen front-end architecture

Meldingen is an application with three separate front-ends:

- Melding Form: where the general public can create nuisance reports.
- Back Office: where professionals can handle these reports.
- Admin: where admins can manage the Melding Form and Back Office apps.

Within this repository, the applications live in `/apps` and shared frontend packages live in `/libs`.
Contributor setup is documented in [our Getting Started docs](./getting-started.md).

```mermaid
graph TD
    DB[("Database")] <-->|Data| BE["Back-end"]
    AI -->|Tekstherkenning| BE
    BE -->|Formulier config| MFE["Melding Form Front-end: Meldformulier, Openbare kaart, Mijn melding"]
    MFE -->|Melding| BE
    BE -->|Formulier config| BFE["Back Office Front-end: Maken en afhandelen melding"]
    BE -->|Teksten| MFE
    BE <-->|Status van melding| BFE
    BE <-->|Teksten| AFE["Admin Front-end: Form builder, teksten van Melding Form front-end & mails"]
    BE <-->|Formulier config| AFE
    MFE <-.-> BOB
    BFE <-.-> AMBT["Ambtenaar"]
    BFE <-.-> EXT["Extern"]
    AFE <-.-> FB["Functioneel beheer"]
```

## Instant-navigation validation (Next.js)

With `cacheComponents: true`, Next.js validates pages for instant navigation in development by default.
Both the Melding Form and Back Office make this validation opt-in with
`experimental.instantInsights.validationLevel: 'manual-warning'` in their
[Melding Form config](../apps/melding-form/next.config.ts) and
[Back Office config](../apps/back-office/next.config.ts), instead of adding
`export const instant = false` to every page.
To validate a specific page, add `export const instant = true` to its Server Component module.

Both apps also export `instant = false` from their root layouts to disable static-shell validation.
This allows request-dependent content to render without a root Suspense boundary while keeping
Cache Components enabled for the existing `use cache` helpers.
Do not wrap the entire page content in Suspense or a `loading.tsx` boundary just to satisfy validation:
streamed content needs JavaScript to become visible, which breaks our
[progressive-enhancement requirements](./decisions/0006-apply-progressive-enhancement.md).
The root export does not disable child-page navigation validation; the `manual-warning` setting
controls that separately.
