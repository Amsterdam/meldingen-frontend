# Meldingen front-end

Hi and welcome to the Meldingen front-end repository!

This monorepo houses three separate front-ends:

- Melding Form: where the general public can create and view nuisance reports.
- Back Office: where professionals can handle these reports.
- Admin: where admins can manage the Melding Form and Back Office apps.

[Read the docs](./docs/README.md) for more information on the project architecture and plug-in choices.

## Getting started

New to the project? The [getting started guide](./docs/getting-started.md) covers local Node and Docker setup.

## Keeping pipeline triggers up to date

Each app has an Azure DevOps pipeline with path filters for pushes and pull requests targeting `main`:

- [Melding Form](./azure-pipelines-trigger-form.yml)
- [Admin](./azure-pipelines-trigger-admin.yml)
- [Back Office](./azure-pipelines-trigger-backoffice.yml)

When adding, moving, or renaming files or folders, check that the affected app's pipeline includes
their paths in **both** `trigger.paths.include` and `pr.paths.include`. Files inside an already
included directory are covered automatically; for example, `apps/melding-form/**` covers new
files and subfolders anywhere in that app.

If an app starts using another shared library, add that library's path to its filters too.
Shared libraries and build/test configuration should trigger every app they affect, but unrelated
paths should stay out. Shared files such as `pnpm-lock.yaml` and `Dockerfile` trigger all pipelines
that include them, even when the change only concerns one app.

## Code of Conduct

We pledge to act and interact in ways that contribute to an open, welcoming, diverse, inclusive, and healthy community.
Read [our Code of Conduct](https://github.com/Amsterdam/.github/blob/main/CODE_OF_CONDUCT.md) if you haven’t already.

## License

This project is free and open-source software licensed under the
[European Union Public License (EUPL) v1.2](LICENSE.md) or higher.
Documentation is licensed as [Creative Commons Zero 1.0 Universal (`CC0-1.0`)](https://creativecommons.org/publicdomain/zero/1.0/legalcode).
