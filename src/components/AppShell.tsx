import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import {
  CalendarDays, Clock, BookOpen, Megaphone, User, Shield, LogOut, Menu, X, WifiOff,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/data";
import { unreadUpdateCount, useClassUpdates } from "@/lib/class-updates";
import { Brand } from "./Logo";
import { Button } from "@/components/ui/button";
import { useOnline } from "@/hooks/use-online";

const studentNav = [
  { to: "/dashboard", label: "Today", icon: Clock },
  { to: "/timetable", label: "Weekly", icon: CalendarDays },
  { to: "/courses", label: "Courses", icon: BookOpen },
  { to: "/announcements", label: "Notices", icon: Megaphone },
  { to: "/profile", label: "Profile", icon: User },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const online = useOnline();
  const updates = useClassUpdates(!!me?.profile?.section_id);
  const unread = path === "/dashboard" ? 0 : unreadUpdateCount(updates.data);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const linkCls = (active: boolean) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      active ? "bg-sidebar-accent text-sidebar-primary" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
    }`;

  const nav = (
    <nav className="flex flex-col gap-1" aria-label="Main">
      {studentNav.map((n) => (
        <Link key={n.to} to={n.to} className={linkCls(path === n.to)} onClick={() => setOpen(false)}>
          <n.icon className="h-4 w-4" /> {n.label}
          {n.to === "/dashboard" && unread > 0 && (
            <span className="ml-auto rounded-full bg-sidebar-primary px-1.5 py-0.5 text-[10px] font-bold text-sidebar">{unread}</span>
          )}
        </Link>
      ))}
      <div className="my-3 h-px bg-sidebar-border" />
      <Link to="/admin" className={linkCls(path.startsWith("/admin"))} onClick={() => setOpen(false)}>
        <Shield className="h-4 w-4" /> {me?.isAdmin ? "Admin dashboard" : "Admin access"}
      </Link>
    </nav>
  );

  return (
    <div className="min-h-screen bg-background lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar p-4 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="mb-8 px-2 pt-2"><Brand light /></div>
        {nav}
        <div className="mt-auto rounded-lg bg-sidebar-accent p-3">
          <p className="truncate text-sm font-medium text-sidebar-foreground">{me?.profile?.full_name || "Student"}</p>
          <p className="truncate text-xs text-sidebar-foreground/60">{me?.user.email}</p>
          <button onClick={signOut} className="mt-2 flex items-center gap-2 text-xs font-medium text-sidebar-primary hover:underline">
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-sidebar px-4 py-3 lg:hidden">
        <Brand light />
        <Button variant="ghost" size="icon" className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground" onClick={() => setOpen(!open)} aria-label="Toggle menu">
          {open ? <X /> : <Menu />}
        </Button>
      </header>
      {open && (
        <div className="fixed inset-x-0 top-14 z-20 bg-sidebar p-4 shadow-card lg:hidden">
          {nav}
          <Button variant="ghost" className="mt-2 w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground" onClick={signOut}>
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </div>
      )}

      <main className="min-w-0 flex-1 pb-24 lg:pb-8">
        {!online && (
          <div role="status" className="flex items-center gap-2 bg-warning px-4 py-2 text-sm font-medium text-warning-foreground">
            <WifiOff className="h-4 w-4" /> You're offline. The timetable shown may be out of date.
          </div>
        )}
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">{children}</div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card lg:hidden" aria-label="Quick">
        {studentNav.map((n) => (
          <Link key={n.to} to={n.to} className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${path === n.to ? "text-primary" : "text-muted-foreground"}`}>
            <n.icon className="h-5 w-5" /> {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
