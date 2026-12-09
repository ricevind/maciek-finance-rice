import { Link, Outlet } from "@tanstack/react-router";
import { Toaster } from "@/design/ui/sonner.tsx";
import { TooltipProvider } from "@/design/ui/tooltip.tsx";

export const AppLayout = () => (
  <TooltipProvider>
    <div className="min-h-dvh">
      <header className="border-b">
        <nav className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link to="/" className="font-semibold">
            Maciek Finance
          </Link>
          <Link
            to="/"
            className="text-sm text-muted-foreground data-[status=active]:text-foreground"
            activeOptions={{ exact: true }}
          >
            Dashboard
          </Link>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
    <Toaster position="top-right" />
  </TooltipProvider>
);
