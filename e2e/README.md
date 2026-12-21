# End-to-end tests

Playwright tests live in this separate workspace and run separately from Vitest.
See the [testing conventions](../docs/code-conventions/testing.md) for guidance on writing and organising tests.
For manual mobile coverage beyond Playwright emulation, see the
[Melding Form real-device checklist](../docs/code-conventions/testing.md#real-device-checks-for-melding-form).

## Getting started

Run the following commands from the repository root.
After installing workspace dependencies with `pnpm install`, install the browsers:

```sh
pnpm --filter e2e exec playwright install chromium firefox webkit
```

On Linux CI, also install the browser system dependencies:

```sh
pnpm --filter e2e exec playwright install --with-deps chromium firefox webkit
```

## Running tests

| Scope                        | Command                                       |
| ---------------------------- | --------------------------------------------- |
| All tests                    | `pnpm test:e2e`                               |
| Interactive UI               | `pnpm test:e2e:ui`                            |
| Back Office in Firefox       | `pnpm test:e2e --project=back-office-firefox` |
| Melding Form across browsers | `pnpm test:e2e --project='melding-form-*'`    |
| Both apps in Firefox         | `pnpm test:e2e --project='*-firefox'`         |

## Local servers and authentication

The configuration starts Melding Form on `http://localhost:3100` and Back Office on
`http://localhost:3102` automatically.
It reuses an existing Melding Form server on that port outside CI, but always starts a fresh Back Office
server with the configured test URLs.
Both apps use separate `.next-e2e` build directories so they can run alongside the normal dev servers.
The test servers set local backend and frontend URLs and enable these directories with `NEXT_DIST_DIR='.next-e2e'`.
Back Office tests sign in to Keycloak automatically through the browser, using the same flow locally
and against deployed environments. Start the normal local backend and Keycloak services first, and
configure Back Office authentication as described in the
[authentication documentation](../docs/patterns/session-management-and-authentication.md#back-office).
Local tests use the documented Keycloak development account automatically (`meldingen_user` / `password`).
Set `PLAYWRIGHT_USERNAME` and `PLAYWRIGHT_PASSWORD` to override it when using a different local test account.
No credential environment variables are needed for the standard local setup:

```sh
pnpm test:e2e
```

The Keycloak client must allow callbacks to `http://localhost:3102/api/auth/callback/keycloak`.
Playwright saves traces for failed tests in `e2e/test-results`.
Back Office login runs in an isolated Node worker outside the test runner's tracing instrumentation,
so traces and UI snapshots show the test page without recording credential entry.

## Testing a deployed environment

See [env.example](./env.example) for the supported environment variables.
Playwright automatically loads `e2e/.env.local` when present, regardless of the working directory.
Exported variables, including inline overrides and pipeline variables, take precedence.
The local file is gitignored; never commit credentials.

Set `PLAYWRIGHT_MELDING_FORM_BASE_URL` and `PLAYWRIGHT_BACK_OFFICE_BASE_URL` to the deployed app URLs.
Include a trailing slash and any deployment base path, for example `https://acc.example.org/back-office/`.
Each configured URL disables the corresponding local server; omitted URLs retain local testing.
Setting a URL does not deploy the apps.

Deployed Back Office tests currently require a Keycloak-enabled deployment; Entra ID deployments
(as described in the authentication documentation) are not supported by this fixture.
Supply `PLAYWRIGHT_USERNAME` and `PLAYWRIGHT_PASSWORD` for a dedicated Keycloak test user.
Store the password as a pipeline secret and explicitly map it into the test step's environment.
Local development credentials are never used as defaults when `PLAYWRIGHT_BACK_OFFICE_BASE_URL` is set.
The user must be allowed to sign in with a username and password without interactive MFA or required account actions.
The login helper supports the standard English and Dutch Keycloak login labels.

```sh
PLAYWRIGHT_MELDING_FORM_BASE_URL=https://meldingen.acc.example.org/ \
PLAYWRIGHT_BACK_OFFICE_BASE_URL=https://back-office.acc.example.org/ \
pnpm test:e2e
```

This command assumes the test username and password are already provided in the environment.
The deployed app keeps its existing Keycloak client configuration; Playwright does not need its client secret,
token endpoint, or NextAuth secret. Tests sign in through NextAuth and Keycloak in the browser, then verify
that NextAuth exposes a valid session before running assertions.
Authentication state is passed to the test in memory, without saving session cookies to disk.
The authentication fixture uses a separate browser in an isolated Node worker without traces, screenshots, or video
to avoid recording login credentials.
Test traces can still contain authenticated requests and data, so restrict access to pipeline artifacts.
The deployment pipeline must run these tests after ACC is available; triggering tests from ACC alone does not select it.

## Back Office saved-value navigation regression

Run the repeated-save regression with:

```sh
pnpm --filter e2e exec playwright test back-office/navigation-cache.spec.ts --project=back-office-firefox --workers=1
```

Each case creates its own draft report through the normal report form and leaves it in the backend.
Use a disposable local backend or a dedicated test environment, not production data.
The cases check both application links and browser history, including reverting to the original urgency.
A separate tab checks the saved report without refreshing the tab whose navigation cache is under test.

Playwright runs separately from the GitHub CI lint/unit-test/build matrix.
For production-mode verification, point the existing base-URL environment variables at running production builds;
the variables disable the corresponding development servers without changing the authentication fixture.
