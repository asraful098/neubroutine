import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { MailCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Brand } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const search = z.object({
  mode: z.enum(["signin", "signup", "forgot"]).optional(),
  redirect: z.string().optional(),
});

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  validateSearch: search,
  head: () => ({
    meta: [
      { title: "Sign in — NEUB Smart Routine" },
      { name: "description", content: "Sign in or create your NEUB Smart Routine account." },
      { property: "og:title", content: "Sign in — NEUB Smart Routine" },
      { property: "og:description", content: "Access your personal NEUB class routine." },
    ],
  }),
  component: AuthPage,
});

const emailSchema = z.string().trim().email("Enter a valid email").max(255);
const pwSchema = z.string().min(8, "Password must be at least 8 characters").max(72);

function safeRedirect(r?: string) {
  return r && r.startsWith("/") && !r.startsWith("//") ? r : "/dashboard";
}

function AuthPage() {
  const s = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">(s.mode ?? "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<null | "verify" | "reset">(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: safeRedirect(s.redirect), replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((e, session) => {
      if (e === "SIGNED_IN" && session) navigate({ to: safeRedirect(s.redirect), replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate, s.redirect]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const em = emailSchema.safeParse(email);
    if (!em.success) return setErr(em.error.issues[0].message);
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(em.data, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setSent("reset");
        return;
      }
      const pw = pwSchema.safeParse(password);
      if (!pw.success) return setErr(pw.error.issues[0].message);
      if (mode === "signup") {
        if (name.trim().length < 2) return setErr("Enter your full name");
        const { data, error } = await supabase.auth.signUp({
          email: em.data, password: pw.data,
          options: { emailRedirectTo: `${window.location.origin}/onboarding`, data: { full_name: name.trim().slice(0, 100) } },
        });
        if (error) throw error;
        if (data.user && data.user.identities?.length === 0) {
          setErr("An account with this email already exists. Try signing in.");
          return;
        }
        setSent("verify");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: em.data, password: pw.data });
        if (error) throw error;
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (r.error) toast.error("Google sign-in failed. Please try again.");
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden bg-hero p-12 text-navy-foreground lg:flex lg:flex-col">
        <Link to="/"><Brand light /></Link>
        <div className="mt-auto">
          <h2 className="text-4xl font-semibold leading-tight">Your Classes.<br />Your Time.<br /><span className="text-cyan">Your Campus.</span></h2>
          <p className="mt-4 max-w-sm text-navy-foreground/70">Use any personal email, including Gmail.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Link to="/"><Brand /></Link></div>
          {sent ? (
            <div className="text-center">
              <MailCheck className="mx-auto h-12 w-12 text-primary" />
              <h1 className="mt-4 text-2xl font-semibold">Check your email</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {sent === "verify"
                  ? `We sent a confirmation link to ${email}. Open it to verify your account, then you'll pick your department.`
                  : `If an account exists for ${email}, a password reset link is on its way.`}
              </p>
              <Button variant="outline" className="mt-6" onClick={() => { setSent(null); setMode("signin"); }}>Back to sign in</Button>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-semibold">
                {mode === "signup" ? "Create your NEUB account" : mode === "forgot" ? "Reset your NEUB password" : "Sign in to NEUB Smart Routine"}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {mode === "signup" ? "It takes less than a minute." : mode === "forgot" ? "We'll email you a reset link." : "Sign in to see today's classes."}
              </p>
              {mode !== "forgot" && (
                <>
                  <Button type="button" variant="outline" className="mt-6 w-full" onClick={google}>Continue with Google</Button>
                  <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><div className="h-px flex-1 bg-border" />or<div className="h-px flex-1 bg-border" /></div>
                </>
              )}
              <form onSubmit={submit} className={`space-y-4 ${mode === "forgot" ? "mt-6" : ""}`} noValidate>
                {mode === "signup" && (
                  <div className="space-y-1.5"><Label htmlFor="name">Full name</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /></div>
                )}
                <div className="space-y-1.5"><Label htmlFor="email">Email</Label><Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></div>
                {mode !== "forgot" && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <Label htmlFor="pw">Password</Label>
                      {mode === "signin" && <button type="button" className="text-xs text-primary hover:underline" onClick={() => setMode("forgot")}>Forgot password?</button>}
                    </div>
                    <Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} required />
                  </div>
                )}
                {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}
                </Button>
              </form>
              <p className="mt-6 text-center text-sm text-muted-foreground">
                {mode === "signup" ? "Already have an account? " : mode === "forgot" ? "Remembered it? " : "New here? "}
                <button className="font-medium text-primary hover:underline" onClick={() => { setErr(null); setMode(mode === "signin" ? "signup" : "signin"); }}>
                  {mode === "signin" ? "Create an account" : "Sign in"}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
