# syntax=docker/dockerfile:1

FROM node:22.23.4-alpine AS deps
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS dev
EXPOSE 5173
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

FROM nginx:alpine AS final
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
