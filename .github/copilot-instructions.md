# Copilot instructions

## Directory structure review

When reviewing a pull request, read [docs/code-conventions/directory-structure.md](../docs/code-conventions/directory-structure.md) and check that new and moved files follow its conventions. When you spot a violation, leave an inline comment on the offending line (e.g. the changed import path or the file itself), citing the specific rule from that file and suggesting the correct location or file name.

## Trigger pipeline path coverage

When adding, moving, or renaming files/folders, or introducing shared-library dependencies, check the affected apps' trigger pipelines:

- [Melding Form](../.amsterdam/azure-pipelines-trigger-form.yml)
- [Admin](../.amsterdam/azure-pipelines-trigger-admin.yml)
- [Back Office](../.amsterdam/azure-pipelines-trigger-backoffice.yml)

Ensure both `trigger.paths.include` and `pr.paths.include` cover all relevant paths, including shared libraries and build/test configuration. Existing directory globs already cover new files and subfolders beneath them; add or update entries only where coverage is missing. Keep push and PR filters consistent, and do not include paths unrelated to the app.

During PR review, flag missing coverage with an inline comment suggesting the affected pipeline entries.
