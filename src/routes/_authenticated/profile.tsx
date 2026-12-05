import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Coffee, Info, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe, useStructure, groupLabel } from "@/lib/data";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/profile")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Profile — NEUB Smart Routine" }, { name: "description", content: "Your profile and settings." }] }),
  component: Profile,
});

function Profile() {
  const { data: me } = useMe();
  const { data: s } = useStructure();
  const g = groupLabel(s, me?.profile?.section_id);
  const [dark, setDark] = useState(false);
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);

  function toggleDark(v: boolean) {
    setDark(v);
    document.documentElement.classList.toggle("dark", v);
    localStorage.setItem("theme", v ? "dark" : "light");
  }

  async function changePw(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return toast.error("New password must be at least 8 characters");
    const { error } = await supabase.auth.updateUser({ password: pw, current_password: cur } as never);
    if (error) return toast.error(error.message);
    setCur(""); setPw("");
    toast.success("Password changed");
  }

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Profile & Settings" />
      <section className="rounded-xl border bg-card p-6 shadow-card">
        <h2 className="font-semibold">{me?.profile?.full_name}</h2>
        <p className="text-sm text-muted-foreground">{me?.user.email}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-muted-foreground">Department</dt><dd className="font-medium">{g?.dept?.name ?? "—"}</dd></div>
          <div><dt className="text-muted-foreground">Program</dt><dd className="font-medium">{g?.prog?.name ?? "—"}</dd></div>
          <div><dt className="text-muted-foreground">Semester</dt><dd className="font-medium">{g?.sem?.label ?? "—"}</dd></div>
          <div><dt className="text-muted-foreground">Section</dt><dd className="font-medium">{g?.sec?.name ?? "—"}</dd></div>
        </dl>
        <Button asChild variant="outline" className="mt-4"><Link to="/onboarding">Change academic info</Link></Button>
      </section>
      <section className="flex items-center justify-between rounded-xl border bg-card p-6 shadow-card">
        <div><h2 className="font-semibold">Dark mode</h2><p className="text-sm text-muted-foreground">Easier on the eyes at night.</p></div>
        <Switch checked={dark} onCheckedChange={toggleDark} aria-label="Dark mode" />
      </section>
      <section className="rounded-xl border bg-card p-6 shadow-card">
        <h2 className="font-semibold">Install on your phone</h2>
        <p className="text-sm text-muted-foreground">Add the app to your home screen.</p>
        <Button asChild variant="outline" className="mt-3"><Link to="/install">Installation guide</Link></Button>
      </section>
      <form onSubmit={changePw} className="space-y-3 rounded-xl border bg-card p-6 shadow-card">
        <h2 className="font-semibold">Change password</h2>
        <div className="space-y-1.5"><Label htmlFor="cur">Current password</Label><Input id="cur" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></div>
        <div className="space-y-1.5"><Label htmlFor="np">New password</Label><Input id="np" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
        <Button type="submit">Update password</Button>
      </form>
      <nav aria-label="About and support" className="overflow-hidden rounded-xl border bg-card shadow-card">
        <Link to="/about" className="flex min-h-12 items-center gap-3 px-4 py-3 text-sm font-medium transition-colors hover:bg-muted/70">
          <Info className="h-4 w-4 text-primary" aria-hidden="true" /> About Us
        </Link>
        <div className="h-px bg-border" />
        <Link to="/privacy" className="flex min-h-12 items-center gap-3 px-4 py-3 text-sm font-medium transition-colors hover:bg-muted/70">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" /> Privacy Policy
        </Link>
        <div className="h-px bg-border" />
        <Link to="/buy-me-a-coffee" className="flex min-h-12 items-center gap-3 px-4 py-3 text-sm font-medium transition-colors hover:bg-muted/70">
          <Coffee className="h-4 w-4 text-primary" aria-hidden="true" /> Buy Me a Coffee
        </Link>
      </nav>
    </div>
  );
}
