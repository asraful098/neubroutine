import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Download, Share, PlusSquare, MoreVertical } from "lucide-react";
import { Brand } from "@/components/Logo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/install")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Install the app — NEUB Smart Routine" },
      { name: "description", content: "Add NEUB Smart Routine to your phone's home screen on Android or iPhone." },
      { property: "og:title", content: "Install NEUB Smart Routine" },
      { property: "og:description", content: "Add your class routine to your home screen." },
    ],
  }),
  component: Install,
});

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function Install() {
  const [evt, setEvt] = useState<BIP | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setEvt(e as BIP); };
    window.addEventListener("beforeinstallprompt", h);
    window.addEventListener("appinstalled", () => setInstalled(true));
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <Link to="/"><Brand /></Link>
      <h1 className="mt-10 text-3xl font-semibold">Install NEUB Smart Routine</h1>
      <p className="mt-2 text-muted-foreground">Open your routine straight from your home screen, like any other app.</p>
      {installed ? (
        <p className="mt-6 rounded-lg bg-accent p-4 text-accent-foreground">The app is already installed on this device.</p>
      ) : evt ? (
        <Button size="lg" className="mt-6" onClick={async () => { await evt.prompt(); setEvt(null); }}>
          <Download className="mr-2 h-4 w-4" /> Install app
        </Button>
      ) : null}
      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        <div className="rounded-xl border bg-card p-6 shadow-card">
          <h2 className="font-semibold">iPhone / iPad (Safari)</h2>
          <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li className="flex gap-2"><Share className="h-4 w-4 shrink-0 text-primary" /> Tap the Share button.</li>
            <li className="flex gap-2"><PlusSquare className="h-4 w-4 shrink-0 text-primary" /> Choose "Add to Home Screen".</li>
            <li>Tap "Add".</li>
          </ol>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-card">
          <h2 className="font-semibold">Android (Chrome)</h2>
          <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li className="flex gap-2"><MoreVertical className="h-4 w-4 shrink-0 text-primary" /> Tap the ⋮ menu.</li>
            <li>Choose "Install app" or "Add to Home screen".</li>
            <li>Confirm.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
