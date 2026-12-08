import { setupServer } from 'msw/node';
import { allHandlers } from '@/mocks/handlers';

/** MSW server for component and hook tests (every module mocked). */
export const server = setupServer(...allHandlers());
