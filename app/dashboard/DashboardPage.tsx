import { useSuspenseQuery } from "@tanstack/react-query";
import { meQuery } from "@api/me.api.ts";
import { EmptyState } from "@/design/EmptyState.tsx";

export const DashboardPage = () => {
  const { data: me } = useSuspenseQuery(meQuery());
  const name = me.name ?? me.defaultName ?? me.email;

  return (
    <div className="grid gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Hi, {name}</h1>
      <EmptyState title="No accounts yet" description="Accounts and transactions will show up here." />
    </div>
  );
};
