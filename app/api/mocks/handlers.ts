import type { RequestHandler } from "msw";
import { createMe, meHandlers } from "./me.mocks.ts";

export const createHandlers = (): RequestHandler[] => [...meHandlers(createMe())];
