# Back Office

The Back Office application is a tool for service providers to handle nuisance reports
created with the Melding Form application.

## Getting started

Run `npm run dev:bo` in the root directory to start the Back Office app.

## Environment variables

Client variables are embedded in the browser bundle at build time. Next.js
configuration validates them before the build starts and rejects missing values.
The backend URL must also be non-empty; the base path may explicitly be `""`.
Changing client variables requires a rebuild. They are also validated at server
startup and when the client environment module loads.
Validation errors include Zod feedback identifying invalid variables and the reason.

### Client-side

| Variable                       | Required | Purpose                                                              |
| ------------------------------ | -------- | -------------------------------------------------------------------- |
| `NEXT_PUBLIC_BACKEND_BASE_URL` | Yes      | Backend URL for browser API requests                                 |
| `NEXT_PUBLIC_BASE_PATH`        | Yes      | App base path and attachment upload URL prefix; use `""` at the root |

### Server-side

Server and authentication variables are validated at server startup. Server
variables are also needed by builds that evaluate server code.

| Variable                            | Required | Purpose                                                                |
| ----------------------------------- | -------- | ---------------------------------------------------------------------- |
| `NEXT_INTERNAL_BACKEND_BASE_URL`    | Yes      | Backend URL for server API requests and upload proxy                   |
| `NEXT_PUBLIC_MELDING_FORM_BASE_URL` | Yes      | Publicly reachable melding-form URL used by the report-creation action |
| `NEXTAUTH_URL`                      | Yes      | Public Back Office URL used by NextAuth                                |
| `NEXTAUTH_SECRET`                   | Yes      | NextAuth session secret; never commit this value                       |

Configure at least one complete authentication provider group. If any variable
from a group is supplied, all variables in that group must be supplied.

| Provider | Server-only variables                                                                                                                                          |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keycloak | `KEYCLOAK_AUTH_URL`, `KEYCLOAK_CLIENT_ID`, `KEYCLOAK_CLIENT_SECRET`, `KEYCLOAK_ISSUER_URL`, `KEYCLOAK_JWKS_URL`, `KEYCLOAK_TOKEN_URL`, `KEYCLOAK_USERINFO_URL` |
| Entra ID | `ENTRA_CLIENT_ID`, `ENTRA_CLIENT_SECRET`, `ENTRA_TENANT_ID`, `ENTRA_TOKEN_URL`                                                                                 |

The public `NEXT_PUBLIC_BASE_PATH` is also consumed by server-side Next.js routing
and authentication redirects.
