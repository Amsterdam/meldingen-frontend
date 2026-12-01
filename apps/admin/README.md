# Admin

The Admin application allows admins to manage the Melding Form and Back Office apps.

It allows an admin to...

- ... change the texts of the main form,
- ... build surveys for additional questions,
- ... create categories and assign these categories to surveys,
- ... create and change e-mail templates.

## Getting started

Run `npm run serve:admin` in the root directory to start the Admin app.

## Building with a base path

The app is served from `/` by default. To build for a subpath, set `VITE_BASE_PATH` at build time:

```sh
VITE_BASE_PATH=/admin/ pnpm build:admin
```

You can also set `VITE_BASE_PATH` in the Admin app's `.env` files. Use an absolute URL path, such as `/admin/`.
Asset URLs and client-side routes use this path. Changing it requires rebuilding the app.

Configure your web server to serve the build output under the same path and fall back to `index.html` for client-side routes.
For Entra authentication, include the path in `VITE_ENTRA_APP_BASE_URL` (for example, `https://example.com/admin`, without a trailing slash).
Allow the corresponding callback URL (`https://example.com/admin/auth-callback`) in your Entra application registration.
For Keycloak, allow redirect URLs under the configured path.

## NGINX tracing

The `admin_meldingen` Docker target uses the official NGINX OpenTelemetry image.
The module is loaded in the main NGINX configuration, with tracing configured in
[`default.conf`](../../default.conf). All requests are traced, and incoming W3C
trace context is preserved.

The image entrypoint substitutes `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_SERVICE_NAME`
into the configuration at startup. They default to `http://localhost:4317` and
`meldingen-frontend-admin`, respectively, and can be overridden with
`docker run -e OTEL_EXPORTER_OTLP_ENDPOINT=http://some-other-host:4317 -e OTEL_SERVICE_NAME=my-admin ...`.
The collector must support OTLP/gRPC and be reachable on the container's network.

For Docker Compose, set the variables in your shell or add them to `apps/admin/.env`:

```dotenv
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317
OTEL_SERVICE_NAME=meldingen-frontend-admin
```

Explicitly load that file when starting Admin:

```sh
docker compose --env-file apps/admin/.env up --build admin
```

These variables are used by NGINX at runtime, not exposed to browser code by Vite.
