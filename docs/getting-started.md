# Getting started

## Prerequisites

You need [Node.js](https://nodejs.org/) and the back-end running locally.

We recommend [nvm](https://github.com/nvm-sh/nvm) to manage Node versions. With nvm, switch to the correct version using the project's `.nvmrc`:

```sh
nvm install
```

For the back-end, follow the [back-end setup guide](https://github.com/Amsterdam/meldingen/blob/main/docs/development/setup.md) before continuing.

## In a local Node environment

### Package manager

This project uses [pnpm](https://pnpm.io/). Install it via [Corepack](https://nodejs.org/api/corepack.html), which is bundled with Node.js:

```sh
corepack enable
```

Corepack activates the correct pnpm version automatically based on the `packageManager` field in `package.json`.

Do not use `npm install -g pnpm` – that installs a different version and may cause errors.

Do not use `npm install` inside this project – it does not understand the pnpm workspace structure and will produce a broken installation.

### Setup

Install all dependencies:

```sh
pnpm install
```

### Git hooks in GUI clients

GUI Git clients such as Tower may not inherit your terminal's `PATH`. If committing
fails with `.husky/pre-commit: npx: command not found`, make Node.js and `npx`
available through Husky's user-level startup file, `~/.config/husky/init.sh`
(or `$XDG_CONFIG_HOME/husky/init.sh` if configured).

Find the directory containing `npx` in your terminal:

```sh
dirname "$(command -v npx)"
```

Add that directory to `PATH` in the startup file, preserving any existing contents.
For example, for an installation in `/usr/local/bin`:

```sh
export PATH="/usr/local/bin:$PATH"
```

If you use nvm, initialize it in the startup file instead:

```sh
export NVM_DIR="$HOME/.nvm"
[ ! -s "$NVM_DIR/nvm.sh" ] || . "$NVM_DIR/nvm.sh"
```

Retry the commit after saving the file. Do not disable the Git hooks to work around
this error.

### Running the apps

This is a monorepo containing three apps:

| App          | Description                                          | Dev URL               |
| ------------ | ---------------------------------------------------- | --------------------- |
| Melding Form | Public-facing form for creating Meldingen            | http://localhost:3000 |
| Back Office  | For professionals handling Meldingen                 | http://localhost:3002 |
| Admin        | For admins managing the Melding Form and Back Office | http://localhost:3001 |

Start all three in development mode:

```sh
npm run dev
```

Or start a single app:

```sh
npm run dev:mf     # Melding Form
npm run dev:bo     # Back Office
npm run dev:admin  # Admin
```

### Testing and linting

Run all tests:

```sh
npm run test
```

Run the separate Playwright end-to-end tests:

```sh
pnpm --filter e2e exec playwright install chromium firefox webkit
pnpm test:e2e
```

See [End-to-end tests](./code-conventions/testing.md#end-to-end-tests) for details.

Check for linting, formatting, and type errors:

```sh
npm run lint
```

Auto-fix what can be fixed:

```sh
npm run lint-fix
```

### Building for production

Build all apps:

```sh
npm run build
```

## In a Docker container

You can run production builds of the apps in Docker containers. Make sure the [back-end](https://github.com/amsterdam/meldingen) is running in a container first — its Dockerfile creates the Docker network the front-ends require.

Build the containers:

```sh
docker compose build
```

Start all apps:

```sh
docker compose up -d
```

The apps are available on the same ports as in local development (see table above).

Compose loads each app's `.env` file and overrides only server-side backend and
Keycloak URLs with Docker service hostnames (`meldingen` and `keycloak`).
Keep localhost URLs in the app environment files for native development;
browser-facing URLs remain unchanged in Docker.

After changing Compose environment settings, recreate the affected containers:

```sh
docker compose up -d --no-deps melding-form back-office
```

Client variables are embedded at build time, so changing `NEXT_PUBLIC_*` values
used by the browser also requires rebuilding the images.

## Repository layout

This repository is a monorepo.

- Applications live in `/apps`
- Shared frontend packages live in `/libs`
- Playwright end-to-end tests live in `/e2e`

This structure treats large internal modules like external packages, which enforces cleaner boundaries and a more deliberate public interface.

Local packages are imported through the `@meldingen/*` workspace scope. For example:

```ts
import { Heading } from '@meldingen/ui'
```

To add a new library, copy an existing one and remove what you don't need. Update the `name` field in its `package.json`, then add that name to the `dependencies` of any app that will use it.

## Linting

We use linters for JavaScript / TypeScript, Markdown, JSON and style files.

For JavaScript / TypeScript, Markdown and JSON files we use ESLint and the TypeScript compiler itself.
For style files we use Stylelint.
We use Prettier for code formatting of all these files.

Baseline checks browser API availability. For TypeScript files, ESLint uses the nearest `tsconfig.json` to provide type information, including for instance-method checks.

These linters and formatters run:

- on save (requiring some configuration by developers, see below)
- pre-commit
- on a push to `main`
- when opening a PR

### Setting up linting and formatting on save

If you use [Visual Studio Code](https://code.visualstudio.com/),
you can use the following extensions for automatic linting and formatting:

- [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint)
- [Prettier - Code formatter](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)
- [stylelint](https://marketplace.visualstudio.com/items?itemName=stylelint.vscode-stylelint)

Linting config is set in workspace settings.
