## CI/CD Amsterdam

Gemeente Amsterdam uses Azure DevOps for CI/CD. The pipelines in this folder are imported into Azure DevOps and are specific to the organization and project.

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
