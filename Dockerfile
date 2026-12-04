#################################################
##                   BASE                       #
#################################################
FROM node:24.23.0-alpine@sha256:da569d43a16b0fb87cfd57abdbf55e8bf7175a19683ebca4328bbddb68061a4c AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
COPY . /app
WORKDIR /app


#################################################
##                   BUILD                      #
#################################################
FROM base AS dependencies

RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

# BuildKit only builds the stages required by the selected target.
FROM dependencies AS build_admin
RUN pnpm build:admin

FROM dependencies AS build_melding_form
RUN pnpm build:mf

FROM dependencies AS build_back_office
RUN pnpm build:bo


################################################
#                   ADMIN                      #
################################################
FROM nginx:1.30.8-alpine-otel@sha256:76d35f4a6365f01ff6234bdd16652c2eeb054aff03b0b7135a825bd086c85b93 AS admin_meldingen

ENV OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317
ENV OTEL_SERVICE_NAME=meldingen-frontend-admin
ENV NGINX_ENVSUBST_FILTER="^(OTEL_EXPORTER_OTLP_ENDPOINT|OTEL_SERVICE_NAME)$"

WORKDIR /usr/share/nginx/html

RUN set -eux; \
    sed -i "1i load_module modules/ngx_otel_module.so;" /etc/nginx/nginx.conf; \
    chown -R nginx:nginx /etc/nginx/conf.d; \
    rm -rf ./*; \
    mkdir -p /var/cache/nginx; \
    chown -R nginx:nginx /var/cache/nginx; \
    touch /var/run/nginx.pid; \
    chown -R nginx:nginx /var/run/nginx.pid

COPY --from=build_admin /app/apps/admin/dist ./
COPY ./default.conf /etc/nginx/templates/default.conf.template

USER nginx

CMD ["nginx", "-g", "daemon off;"]
EXPOSE 3001


################################################
#                 MELDING FORM                 #
################################################
# Sourced from https://github.com/vercel/next.js/blob/canary/examples/with-docker/Dockerfile
FROM base AS melding_form_meldingen
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Set runtime environment variables
ARG NEXT_INTERNAL_BACKEND_BASE_URL
ARG NEXT_PUBLIC_BACKEND_BASE_URL
ARG NEXT_PUBLIC_BACK_OFFICE_BASE_URL
ARG NEXT_PUBLIC_MELDING_FORM_BASE_URL
ENV NEXT_INTERNAL_BACKEND_BASE_URL=$NEXT_INTERNAL_BACKEND_BASE_URL
ENV NEXT_PUBLIC_BACKEND_BASE_URL=$NEXT_PUBLIC_BACKEND_BASE_URL
ENV NEXT_PUBLIC_BACK_OFFICE_BASE_URL=$NEXT_PUBLIC_BACK_OFFICE_BASE_URL
ENV NEXT_PUBLIC_MELDING_FORM_BASE_URL=$NEXT_PUBLIC_MELDING_FORM_BASE_URL

ENV NODE_ENV=production
# Uncomment the following line in case you want to disable telemetry during runtime.
# ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=build_melding_form /app/apps/melding-form/public ./apps/melding-form/public

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=build_melding_form --chown=nextjs:nodejs /app/apps/melding-form/.next/standalone ./
COPY --from=build_melding_form --chown=nextjs:nodejs /app/apps/melding-form/.next/static ./apps/melding-form/.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000

# server.js is created by next build from the standalone output
# https://nextjs.org/docs/app/api-reference/config/next-config-js/output
ENV HOSTNAME="0.0.0.0"
CMD ["node", "apps/melding-form/server.js"]


################################################
#                 BACK-OFFICE                  #
################################################
# Sourced from https://github.com/vercel/next.js/blob/canary/examples/with-docker/Dockerfile
FROM base AS back_office_meldingen
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Set runtime environment variables
ARG NEXT_INTERNAL_BACKEND_BASE_URL
ARG NEXT_PUBLIC_BACKEND_BASE_URL
ARG NEXT_PUBLIC_MELDING_FORM_BASE_URL
ENV NEXT_INTERNAL_BACKEND_BASE_URL=$NEXT_INTERNAL_BACKEND_BASE_URL
ENV NEXT_PUBLIC_BACKEND_BASE_URL=$NEXT_PUBLIC_BACKEND_BASE_URL
ENV NEXT_PUBLIC_MELDING_FORM_BASE_URL=$NEXT_PUBLIC_MELDING_FORM_BASE_URL

ENV NODE_ENV=production
# Uncomment the following line in case you want to disable telemetry during runtime.
# ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=build_back_office /app/apps/back-office/public ./apps/back-office/public

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=build_back_office --chown=nextjs:nodejs /app/apps/back-office/.next/standalone ./
COPY --from=build_back_office --chown=nextjs:nodejs /app/apps/back-office/.next/static ./apps/back-office/.next/static

USER nextjs

EXPOSE 3002

ENV PORT=3002

# server.js is created by next build from the standalone output
# https://nextjs.org/docs/app/api-reference/config/next-config-js/output
ENV HOSTNAME="0.0.0.0"
CMD ["node", "apps/back-office/server.js"]

