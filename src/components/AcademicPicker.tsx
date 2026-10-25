import { useStructure } from "@/lib/data";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

export type AcademicValue = {
  department_id: string | null;
  program_id: string | null;
  semester_id: string | null;
  section_id: string | null;
};
export const emptyAcademic: AcademicValue = { department_id: null, program_id: null, semester_id: null, section_id: null };

const ANY = "__any__";

export function AcademicPicker({
  value, onChange, allowAny = false, activeOnly = true, departmentFilter, compact = false,
}: {
  value: AcademicValue;
  onChange: (v: AcademicValue) => void;
  allowAny?: boolean;
  activeOnly?: boolean;
  departmentFilter?: (id: string) => boolean;
  compact?: boolean;
}) {
  const { data, isLoading } = useStructure();
  if (isLoading || !data) return <div className="grid gap-3 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</div>;

  const act = <X extends { is_active: boolean }>(a: X[]) => (activeOnly ? a.filter((x) => x.is_active) : a);
  const depts = act(data.departments).filter((d) => !departmentFilter || departmentFilter(d.id));
  const progs = act(data.programs).filter((p) => p.department_id === value.department_id);
  const sems = act(data.semesters).filter((s) => s.program_id === value.program_id);
  const secs = act(data.sections).filter((s) => s.semester_id === value.semester_id);

  const field = (
    label: string, v: string | null, opts: { id: string; name: string }[], disabled: boolean,
    set: (id: string | null) => void,
  ) => (
    <div className="space-y-1.5">
      {!compact && <Label>{label}</Label>}
      <Select value={v ?? (allowAny ? ANY : "")} onValueChange={(x) => set(x === ANY ? null : x)} disabled={disabled}>
        <SelectTrigger aria-label={label}><SelectValue placeholder={opts.length ? `Select ${label.toLowerCase()}` : `No ${label.toLowerCase()} yet`} /></SelectTrigger>
        <SelectContent>
          {allowAny && <SelectItem value={ANY}>All</SelectItem>}
          {opts.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {field("Department", value.department_id, depts.map((d) => ({ id: d.id, name: `${d.code} — ${d.name}` })), false,
        (id) => onChange({ department_id: id, program_id: null, semester_id: null, section_id: null }))}
      {field("Program", value.program_id, progs.map((p) => ({ id: p.id, name: p.name })), !value.department_id,
        (id) => onChange({ ...value, program_id: id, semester_id: null, section_id: null }))}
      {field("Semester", value.semester_id, sems.map((s) => ({ id: s.id, name: s.label })), !value.program_id,
        (id) => onChange({ ...value, semester_id: id, section_id: null }))}
      {field("Section", value.section_id, secs.map((s) => ({ id: s.id, name: s.name })), !value.semester_id,
        (id) => onChange({ ...value, section_id: id }))}
    </div>
  );
}
