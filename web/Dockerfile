# syntax=docker/dockerfile:1

# Base images pinned by digest (container dependencies standard): bump the
# digest on purpose. The install layer is reused until pnpm-lock.yaml changes;
# the pnpm store is a BuildKit cache mount, so local rebuilds skip downloads.
FROM node:24-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS build
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@11.29.0 --activate

# Built from the repository root (docker build --file web/Dockerfile .): the
# workspace lockfile lives there. web/Dockerfile.dockerignore keeps every
# other component out of the context.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY web/package.json web/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "web..." --store-dir /pnpm/store

COPY web/ web/
WORKDIR /app/web

ARG VITE_APP_NAME="Mi Kairo"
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
COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/web/dist /usr/share/nginx/html

EXPOSE 80
