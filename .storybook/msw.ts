import type { LoaderFunction } from "@storybook/react-vite";
import { isCommonAssetRequest } from "msw";
import { setupWorker } from "msw/browser";
import { mswLoader } from "msw-storybook-addon/csf3";
import { createHandlers } from "../app/api/mocks/handlers.ts";

const startWorker = async () => {
  const worker = setupWorker();
  await worker.start({
    quiet: true,
    onUnhandledRequest(request, print) {
      if (isCommonAssetRequest(request)) return;
      if (new URL(request.url).pathname.startsWith("/api/")) print.error();
    },
  });
  return worker;
};

const installHandlers = mswLoader(startWorker);

export const apiMockLoader: LoaderFunction = async (context) => {
  if (typeof context.parameters.route !== "string") return {};
  await installHandlers({
    ...context,
    parameters: { ...context.parameters, msw: { handlers: createHandlers() } },
  });
  return {};
};
