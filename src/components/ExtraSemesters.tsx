import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Department, Program, Section, Semester } from "@/lib/data";
import {
  EXTRA_LABELS,
  useAddExtraSemester,
  useExtraSemesters,
  useRemoveExtraSemester,
  useUpdateExtraSemester,
  type ExtraLabel,
} from "@/lib/extra-semesters";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

type Structure = { departments: Department[]; programs: Program[]; semesters: Semester[]; sections: Section[] };

export function semLabel(s: Structure | undefined, semesterId: string | null | undefined) {
  return s?.semesters.find((x) => x.id === semesterId)?.label ?? "—";
}
export function secName(s: Structure | undefined, sectionId: string | null | undefined) {
  return s?.sections.find((x) => x.id === sectionId)?.name ?? "—";
}

export function ExtraSemesters({
  structure,
  programId,
  mainSemesterId,
  mainSectionId,
}: {
  structure: Structure | undefined;
  programId: string | null | undefined;
  mainSemesterId: string | null | undefined;
  mainSectionId: string | null | undefined;
}) {
  const extras = useExtraSemesters(!!mainSectionId);
  const add = useAddExtraSemester();
  const update = useUpdateExtraSemester();
  const remove = useRemoveExtraSemester();
  const [open, setOpen] = useState(false);
  const [semId, setSemId] = useState("");
  const [secId, setSecId] = useState("");
  const [label, setLabel] = useState<ExtraLabel>("retake");

  const takenSemesterIds = useMemo(() => {
    const ids = new Set((extras.data ?? []).map((e) => structure?.sections.find((x) => x.id === e.section_id)?.semester_id));
    if (mainSemesterId) ids.add(mainSemesterId);
    return ids;
  }, [extras.data, structure, mainSemesterId]);

  const availableSemesters = useMemo(
    () =>
      (structure?.semesters ?? []).filter(
        (sm) => sm.program_id === programId && sm.is_active && !takenSemesterIds.has(sm.id),
      ),
    [structure, programId, takenSemesterIds],
  );
  const availableSections = useMemo(
    () => (structure?.sections ?? []).filter((sc) => sc.semester_id === semId && sc.is_active),
    [structure, semId],
  );

  function submit() {
    if (!secId) return;
    add.mutate(
      { sectionId: secId, label },
      { onSuccess: () => { setOpen(false); setSemId(""); setSecId(""); setLabel("retake"); } },
    );
  }

  return (
    <section className="rounded-xl border bg-card p-6 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">My Semesters</h2>
          <p className="text-sm text-muted-foreground">
            Taking a retake or improvement course? Add that semester's routine alongside your own.
          </p>
        </div>
        {!open && (
          <Button variant="outline" size="sm" onClick={() => setOpen(true)} disabled={availableSemesters.length === 0}>
            <Plus className="mr-1.5 h-4 w-4" /> Add Another Semester
          </Button>
        )}
      </div>

      <div className="mt-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-accent/50 px-3 py-2 text-sm">
          <Badge className="border-0 bg-cyan text-navy">My Main Semester</Badge>
          <span className="font-medium">{semLabel(structure, mainSemesterId)}</span>
          <span className="text-muted-foreground">· Section {secName(structure, mainSectionId)}</span>
        </div>
        {(extras.data ?? []).map((e) => {
          const sec = structure?.sections.find((x) => x.id === e.section_id);
          return (
            <div key={e.id} className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm">
              <Badge variant="secondary">{EXTRA_LABELS[e.label as ExtraLabel] ?? e.label}</Badge>
              <span className="font-medium">{semLabel(structure, sec?.semester_id)}</span>
              <span className="text-muted-foreground">· Section {sec?.name ?? "—"}</span>
              <div className="ml-auto flex items-center gap-2">
                <Select value={e.label} onValueChange={(v) => update.mutate({ id: e.id, label: v as ExtraLabel })}>
                  <SelectTrigger className="h-8 w-40" aria-label="Label"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(EXTRA_LABELS).map(([v, l]) => (
                      <SelectItem key={v} value={v}>{l}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="ghost" size="icon" className="h-8 w-8 text-destructive"
                  aria-label="Remove semester"
                  onClick={() => remove.mutate(e.id)}
                  disabled={remove.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          );
        })}
        {extras.data?.length === 0 && !open && (
          <p className="text-sm text-muted-foreground">No additional semesters yet.</p>
        )}
      </div>

      {open && (
        <div className="mt-4 space-y-3 rounded-lg border border-dashed p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Semester</Label>
              <Select value={semId} onValueChange={(v) => { setSemId(v); setSecId(""); }}>
                <SelectTrigger aria-label="Semester"><SelectValue placeholder="Pick a semester" /></SelectTrigger>
                <SelectContent>
                  {availableSemesters.map((sm) => (
                    <SelectItem key={sm.id} value={sm.id}>{sm.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Section</Label>
              <Select value={secId} onValueChange={setSecId} disabled={!semId}>
                <SelectTrigger aria-label="Section"><SelectValue placeholder="Pick a section" /></SelectTrigger>
                <SelectContent>
                  {availableSections.map((sc) => (
                    <SelectItem key={sc.id} value={sc.id}>Section {sc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Reason</Label>
              <Select value={label} onValueChange={(v) => setLabel(v as ExtraLabel)}>
                <SelectTrigger aria-label="Reason"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(EXTRA_LABELS).map(([v, l]) => (
                    <SelectItem key={v} value={v}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={submit} disabled={!secId || add.isPending}>Add semester</Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </section>
  );
}
