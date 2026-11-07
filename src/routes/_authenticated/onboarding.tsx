import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe, useStructure } from "@/lib/data";
import { AcademicPicker, emptyAcademic, type AcademicValue } from "@/components/AcademicPicker";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/onboarding")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Set up your routine — NEUB Smart Routine" }, { name: "description", content: "Choose your department, semester and section." }] }),
  component: Onboarding,
});

function Onboarding() {
  const { data: me } = useMe();
  const { data: s } = useStructure();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [lang, setLang] = useState("en");
  const [v, setV] = useState<AcademicValue>(emptyAcademic);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me?.profile) {
      setName(me.profile.full_name);
      setLang(me.profile.preferred_language);
      setV({ department_id: me.profile.department_id, program_id: me.profile.program_id, semester_id: me.profile.semester_id, section_id: me.profile.section_id });
    }
  }, [me?.profile]);

  async function save() {
    if (name.trim().length < 2) return toast.error("Enter your full name");
    if (!v.section_id) return toast.error("Select your section to continue");
    setBusy(true);
    const { error } = await supabase.from("profiles").update({ full_name: name.trim(), preferred_language: lang, ...v }).eq("id", me!.user.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["me"] });
    toast.success("Your routine is ready");
    navigate({ to: "/dashboard" });
  }

  const noData = s && s.sections.filter((x) => x.is_active).length === 0;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Set up your routine" subtitle="Tell us where you study. You can change this anytime from your profile." />
      {noData ? (
        <EmptyState title="No academic groups are available yet">
          Your department hasn't been set up yet. Please check back once an administrator adds it.
        </EmptyState>
      ) : (
        <div className="space-y-6 rounded-xl border bg-card p-6 shadow-card">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="fn">Full name</Label><Input id="fn" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Email</Label><Input value={me?.user.email ?? ""} disabled /></div>
          </div>
          <AcademicPicker value={v} onChange={setV} />
          <div className="max-w-xs space-y-1.5">
            <Label>Preferred language</Label>
            <Select value={lang} onValueChange={setLang}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="en">English</SelectItem><SelectItem value="bn">বাংলা (Bangla)</SelectItem></SelectContent>
            </Select>
          </div>
          <Button onClick={save} disabled={busy} size="lg">{busy ? "Saving…" : "Save and continue"}</Button>
        </div>
      )}
    </div>
  );
}
