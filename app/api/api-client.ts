import { hc } from "hono/client";
import type { AppType } from "../../worker/index.ts";
import { fetchThroughAccess } from "./accessSession.ts";

export const apiClient = hc<AppType>("/", { fetch: fetchThroughAccess });
