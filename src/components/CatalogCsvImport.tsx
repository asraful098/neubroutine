import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Upload, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { processCatalogCsv } from "@/lib/catalog-import.functions";
import { COURSE_TEMPLATE, TEACHER_TEMPLATE, downloadText } from "@/lib/catalog-import";

export function CatalogCsvImport({ kind }: { kind: "courses" | "teachers" }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof processCatalogCsv>> | null>(null);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const process = useServerFn(processCatalogCsv);
  const qc = useQueryClient();
  const label = kind === "courses" ? "Courses" : "Teachers";
  const load = async (file: File | undefined) => {
    if (!file || busy) return;
    setError(""); setResult(null); setText(""); setName(file.name);
    if (!file.name.toLowerCase().endsWith(".csv")) { setError("Please select a .csv file."); return; }
    if (file.size > 2 * 1024 * 1024) { setError("The file must be smaller than 2 MB."); return; }
    setBusy(true);
    try { const content = await file.text(); setText(content); setResult(await process({ data: { kind, text: content, confirm: false } })); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not read this file."); }
    finally { setBusy(false); }
  };
  const count = result?.rows.filter((r) => r.status === "valid").length ?? 0;
  return <>
    <Button type="button" variant="outline" onClick={() => { setOpen(true); setResult(null); setText(""); setName(""); setError(""); }}><Upload className="mr-2 h-4 w-4" />Import {label} from CSV</Button>
    <Dialog open={open} onOpenChange={(v) => { if (!busy) setOpen(v); }}>
      <DialogContent className="block w-[calc(100%-2rem)] max-h-[85dvh] space-y-4 overflow-y-auto sm:max-w-3xl" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Import {label} from CSV</DialogTitle></DialogHeader>
        <Button type="button" variant="outline" className="w-fit" onClick={() => downloadText(`${kind}-template.csv`, kind === "courses" ? COURSE_TEMPLATE : TEACHER_TEMPLATE)}><Download className="mr-2 h-4 w-4" />Download sample template</Button>
        <div className="rounded-md border border-dashed p-5 text-center" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void load(e.dataTransfer.files[0]); }}>
          <input ref={fileInput} type="file" accept=".csv,text/csv" className="sr-only" aria-label={`${label} CSV file`} disabled={busy} onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ""; }} />
          <Button type="button" variant="secondary" disabled={busy} onClick={() => fileInput.current?.click()}><Upload className="mr-2 h-4 w-4" />Choose CSV file</Button>
          <p className="mt-2 break-all text-sm text-muted-foreground">{name || "Drop CSV here · Up to 1,000 records · 2 MB"}</p>
        </div>
        {busy && <p className="flex items-center gap-2 text-sm" role="status"><Loader2 className="h-4 w-4 animate-spin" />{result ? `Saving ${count} records…` : "Checking records…"}</p>}
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        {result && <>
          <p className="text-sm" role="status">{count} ready · {result.rows.filter((r) => r.status === "duplicate").length} duplicates · {result.rows.filter((r) => r.status === "error").length} invalid</p>
          <div className="max-h-72 overflow-auto rounded-md border">
            <table className="w-full text-left text-sm"><thead className="bg-muted"><tr><th className="p-2">Row</th><th className="p-2">Record</th><th className="p-2">Department</th><th className="p-2">Status</th></tr></thead>
              <tbody>{result.rows.map((r) => <tr key={r.line} className="border-t"><td className="p-2">{r.line}</td><td className="min-w-40 p-2">{"code" in r ? `${r.code} · ${r.title}` : r.name}<span className="block text-xs text-muted-foreground">{"code" in r ? `${r.program} · ${r.semester} · ${r.credit} cr · Theory` : `${r.email} · ${r.designation} · ${r.phone}`}</span></td><td className="p-2">{r.department}</td><td className={`min-w-40 p-2 ${r.status === "error" ? "text-destructive" : "text-muted-foreground"}`}>{r.errors.join("; ") || "Ready"}</td></tr>)}</tbody>
            </table>
          </div>
          {result.summary && <Alert><AlertDescription><strong>{result.summary.successful} successful · {result.summary.skipped} skipped · {result.summary.failed} failed</strong><p>{result.summary.message}</p></AlertDescription></Alert>}
        </>}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>Close</Button>
          <Button disabled={busy || !count || !!result?.summary} onClick={async () => {
            if (!window.confirm(`Import ${count} new ${kind}? Invalid and duplicate rows will not be imported.`)) return;
            setBusy(true); setError("");
            try { const next = await process({ data: { kind, text, confirm: true } }); setResult(next); await qc.invalidateQueries({ queryKey: ["catalog"] }); if (next.summary?.successful) toast.success(`${next.summary.successful} ${kind} imported`); }
            catch (e) { setError(e instanceof Error ? e.message : "Import failed."); }
            finally { setBusy(false); }
          }}>Confirm import ({count})</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}