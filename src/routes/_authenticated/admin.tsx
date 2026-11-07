import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authenticated/admin")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Admin — NEUB Smart Routine" }, { name: "description", content: "Manage departments and routines." }] }),
  component: AdminLayout,
});

const tabs = [
  { to: "/admin", label: "Overview" },
  { to: "/admin/structure", label: "Departments" },
  { to: "/admin/catalog", label: "Courses & Teachers" },
  { to: "/admin/routine", label: "Routine Editor" },
  { to: "/admin/announcements", label: "Announcements" },
  { to: "/admin/updates", label: "Class Updates" },
  { to: "/admin/logs", label: "Activity" },
] as const;

function AdminLayout() {
  const { data: me, isLoading } = useMe();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const qc = useQueryClient();
  const exists = useQuery({
    queryKey: ["admin-exists"],
    enabled: !!me && !me.isAdmin,
    queryFn: async () => (await supabase.rpc("admin_exists")).data ?? true,
  });

  if (isLoading) return <Skeleton className="h-40" />;
  if (!me?.isAdmin) {
    if (exists.data === false) {
      return (
        <div className="mx-auto max-w-lg rounded-xl border bg-card p-8 text-center shadow-card">
          <ShieldCheck className="mx-auto h-10 w-10 text-primary" />
          <h1 className="mt-4 text-2xl font-semibold">Initial administrator setup</h1>
          <p className="mt-2 text-sm text-muted-foreground">No administrator exists yet. The first account to claim this becomes the Super Admin. This option disappears once claimed.</p>
          <Button className="mt-6" onClick={async () => {
            const { data, error } = await supabase.rpc("claim_first_admin");
            if (error || !data) return toast.error(error?.message ?? "An administrator already exists");
            toast.success("You are now the Super Admin");
            qc.invalidateQueries();
          }}>Become Super Admin</Button>
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-lg rounded-xl border bg-card p-8 text-center shadow-card">
        <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
        <h1 className="mt-4 text-2xl font-semibold">Access denied</h1>
        <p className="mt-2 text-sm text-muted-foreground">This area is for authorized administrators. Ask a Super Admin to grant you access.</p>
        <Button asChild variant="outline" className="mt-6"><Link to="/dashboard">Back to my routine</Link></Button>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
        <ShieldCheck className="h-4 w-4" /> {me.isSuper ? "Super Admin" : "Department Admin"}
      </div>
      <nav className="-mx-4 mb-8 flex gap-1 overflow-x-auto border-b px-4" aria-label="Admin">
        {tabs.map((t) => {
          const active = t.to === "/admin" ? path === "/admin" : path.startsWith(t.to);
          return (
            <Link key={t.to} to={t.to} className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              {t.label}
            </Link>
          );
        })}
      </nav>
      <Outlet />
    </div>
  );
}
