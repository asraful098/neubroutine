import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Brand } from "@/components/Logo";
import { Button } from "@/components/ui/button";

export function InfoPageLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Link to="/" aria-label="NEUB Smart Routine home" className="w-fit">
            <Brand />
          </Link>
          <nav aria-label="Information pages" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <Link to="/about" className="font-medium text-muted-foreground transition-colors hover:text-foreground">About Us</Link>
            <Link to="/privacy" className="font-medium text-muted-foreground transition-colors hover:text-foreground">Privacy</Link>
            <Link to="/buy-me-a-coffee" className="font-medium text-muted-foreground transition-colors hover:text-foreground">Support</Link>
            <Button asChild size="sm" variant="outline">
              <Link to="/auth">Sign in</Link>
            </Button>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">{children}</main>
      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-sm text-muted-foreground sm:px-6">
          <p>NEUB Smart Routine · Built for NEUB students, and built by students.</p>
          <p>
            For any contact: <a className="font-medium text-primary underline-offset-4 hover:underline" href="mailto:sheikhasraful700@gmail.com">sheikhasraful700@gmail.com</a>
          </p>
        </div>
      </footer>
    </div>
  );
}