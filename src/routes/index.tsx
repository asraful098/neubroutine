import { createFileRoute, Link } from "@tanstack/react-router";
import { BellRing, CalendarRange, Clock, Building2, ShieldCheck, Smartphone, MapPin } from "lucide-react";
import { Brand } from "@/components/Logo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "NEUB Smart Routine — Your Classes. Your Time. Your Campus." },
      { name: "description", content: "Personalized daily and weekly class routines for every NEUB department, updated live by your department." },
      { property: "og:title", content: "NEUB Smart Routine — Personalized live class routines" },
      { property: "og:description", content: "Your Classes. Your Time. Your Campus. Live class routines for every NEUB department." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const features = [
  { icon: Clock, title: "Today at a glance", text: "See what's next, what's live, and how long until your next class." },
  { icon: CalendarRange, title: "Full weekly routine", text: "A clean grid on desktop, a readable list on your phone." },
  { icon: Building2, title: "Every department", text: "Pick your department, program, semester and section once." },
  { icon: BellRing, title: "Live updates", text: "Room changes and cancellations appear the moment they're published." },
  { icon: ShieldCheck, title: "Official & secure", text: "Only authorized admins can publish routines for their department." },
  { icon: Smartphone, title: "Install on your phone", text: "Add it to your home screen and open it like an app." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <section className="bg-hero text-navy-foreground">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Brand light />
          <div className="flex gap-2">
            <Button asChild variant="ghost" className="text-navy-foreground hover:bg-sidebar-accent hover:text-navy-foreground">
              <Link to="/auth">Sign in</Link>
            </Button>
            <Button asChild className="bg-cyan text-navy hover:bg-cyan/90">
              <Link to="/auth" search={{ mode: "signup" }}>Get started</Link>
            </Button>
          </div>
        </header>
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-24 pt-12 lg:grid-cols-2 lg:pt-20">
          <div>
            <p className="mb-4 inline-flex rounded-full border border-sidebar-border px-3 py-1 text-xs font-medium text-cyan">
              North East University Bangladesh
            </p>
            <h1 className="text-4xl font-semibold leading-[1.05] sm:text-6xl">
              Your Classes.<br />Your Time.<br /><span className="text-cyan">Your Campus.</span>
            </h1>
            <p className="mt-6 max-w-md text-lg text-navy-foreground/75">
              Your personal NEUB class routine — always current, always in your pocket.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-cyan text-navy shadow-glow hover:bg-cyan/90">
                <Link to="/auth" search={{ mode: "signup" }}>Create free account</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-sidebar-border bg-transparent text-navy-foreground hover:bg-sidebar-accent hover:text-navy-foreground">
                <Link to="/install">Install the app</Link>
              </Button>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-sm" aria-hidden>
            <div className="rounded-[2rem] border border-sidebar-border bg-sidebar p-5 shadow-glow">
              <p className="text-xs text-navy-foreground/60">Monday</p>
              <p className="font-display text-xl font-semibold">Today's Classes</p>
              {[
                { c: "Course A", t: "9:00 AM – 10:20 AM", s: "Completed", dim: true },
                { c: "Course B", t: "10:30 AM – 11:50 AM", s: "Ongoing", live: true },
                { c: "Course C", t: "12:00 PM – 1:20 PM", s: "In 1h 05m" },
              ].map((x) => (
                <div key={x.c} className={`mt-3 rounded-xl bg-sidebar-accent p-3 ${x.dim ? "opacity-50" : ""} ${x.live ? "ring-2 ring-cyan" : ""}`}>
                  <div className="flex justify-between text-sm"><span className="font-semibold">{x.c}</span><span className={x.live ? "text-cyan" : "text-navy-foreground/60"}>{x.s}</span></div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-navy-foreground/60"><MapPin className="h-3 w-3" />{x.t}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="max-w-lg text-3xl font-semibold">Everything you need to never miss a class.</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-xl border bg-card p-6 shadow-card">
              <f.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        <p>NEUB Smart Routine · Built for NEUB students, and built by students.</p>
        <p className="mt-1">
          For any contact:{" "}
          <a
            href="mailto:sheikhasraful700@gmail.com"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            sheikhasraful700@gmail.com
          </a>
        </p>
      </footer>
    </div>
  );
}
