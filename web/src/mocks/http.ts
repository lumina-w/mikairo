import { createOpenApiHttp } from 'openapi-msw';
import { env } from '@/app/env/env';
import type { ErrorCode } from '@/shared/api/problem';
import type { paths } from '@/shared/api/schema.gen';

/** MSW handlers typed with the contract: paths, params, bodies and responses. */
export const http = createOpenApiHttp<paths>({ baseUrl: env.apiBaseUrl });

/** RFC 9457 body for mock errors. */
export function problem(
  status: number,
  code: ErrorCode,
  title: string,
  errors?: Record<string, { code: string; message: string }[]>,
) {
  return {
    type: `https://kairo.co/problems/${code}`,
    title,
    status,
    code,
    ...(errors ? { errors } : {}),
  };
}
