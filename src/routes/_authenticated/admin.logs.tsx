import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState } from "@/components/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authenticated/admin/logs")({
  staticData: { sitemap: false },
  component: Logs,
});

function Logs() {
  const { data, isLoading } = useQuery({
    queryKey: ["logs"],
    queryFn: async () => (await supabase.from("admin_activity_logs").select("*").order("created_at", { ascending: false }).limit(200)).data ?? [],
  });
  if (isLoading) return <Skeleton className="h-60" />;
  if (!data?.length) return <EmptyState title="No activity yet" />;
  return (
    <div className="overflow-x-auto rounded-xl border bg-card shadow-card">
      <table className="w-full text-sm">
        <thead className="bg-muted text-left"><tr><th className="p-3">When</th><th className="p-3">Action</th><th className="p-3">Details</th></tr></thead>
        <tbody>
          {data.map((l) => (
            <tr key={l.id} className="border-t">
              <td className="whitespace-nowrap p-3 text-muted-foreground">{new Date(l.created_at).toLocaleString()}</td>
              <td className="p-3 font-medium">{l.action.replace(/_/g, " ")}</td>
              <td className="p-3 font-mono text-xs text-muted-foreground">{JSON.stringify(l.details)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
