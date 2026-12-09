import type { Decorator } from "@storybook/react-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { useState } from "react";
import { createAppRouter } from "../app/router.tsx";

const StoryRouter = ({ route }: { route: string }) => {
  const [router] = useState(() => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return createAppRouter(queryClient, createMemoryHistory({ initialEntries: [route] }));
  });

  return (
    <QueryClientProvider client={router.options.context.queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
};

export const routeDecorator: Decorator = (Story, { parameters, id }) =>
  typeof parameters.route === "string" ? <StoryRouter key={id} route={parameters.route} /> : <Story />;
