import type { RequestHandler } from "msw";
import { financeHandlers } from "./finance.mocks.ts";
import { createMe, meHandlers } from "./me.mocks.ts";

export const createHandlers = (): RequestHandler[] => [...meHandlers(createMe()), ...financeHandlers()];
