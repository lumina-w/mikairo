# syntax=docker/dockerfile:1

# Base images pinned by digest (container dependencies standard): bump the
# digest on purpose. The install layer is reused until pnpm-lock.yaml changes;
# the pnpm store is a BuildKit cache mount, so local rebuilds skip downloads.
FROM node:22.23.5-alpine@sha256:4e5e4d771c83a7427bf92fa7706b43a3bb0e0374ff2583319a4af2e46e05e694 AS deps
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store

FROM deps AS dev
EXPOSE 5174
CMD ["pnpm", "dev", "--host", "0.0.0.0"]

FROM deps AS build
COPY . .

ARG VITE_APP_NAME=Mikairo
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_DEFAULT_LANGUAGE=es
ARG VITE_SUPPORT_EMAIL=
ARG VITE_PRIVACY_POLICY_URL=
ENV VITE_APP_NAME=$VITE_APP_NAME \
    VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_DEFAULT_LANGUAGE=$VITE_DEFAULT_LANGUAGE \
    VITE_SUPPORT_EMAIL=$VITE_SUPPORT_EMAIL \
    VITE_PRIVACY_POLICY_URL=$VITE_PRIVACY_POLICY_URL \
    VITE_MOCKS=

RUN pnpm exec vite build && pnpm run size

FROM nginx:alpine@sha256:7fc0fb4af7bf006aeb31aea88069976060f8f0a0a86b667126742cc17f4e31ae AS final
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
