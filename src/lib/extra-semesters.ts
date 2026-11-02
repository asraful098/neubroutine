import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { SnapshotItem } from "@/lib/data";

export type ExtraSemester = Database["public"]["Tables"]["student_extra_semesters"]["Row"];
export type ExtraLabel = "retake" | "improvement" | "other";

export const EXTRA_LABELS: Record<ExtraLabel, string> = {
  retake: "Retake / Backlog",
  improvement: "Improvement",
  other: "Other",
};

/** The signed-in student's additional semester selections. */
export function useExtraSemesters(enabled = true) {
  return useQuery({
    queryKey: ["extra-semesters"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_extra_semesters")
        .select("*")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
}

export function useAddExtraSemester() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ sectionId, label }: { sectionId: string; label: ExtraLabel }) => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Not signed in");
      const { error } = await supabase
        .from("student_extra_semesters")
        .insert({ user_id: u.user.id, section_id: sectionId, label });
      if (error) {
        if (error.code === "23505") throw new Error("You already added that semester.");
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["extra-semesters"] });
      toast.success("Semester added to your routine");
    },
    onError: (e) => toast.error(e.message),
  });
}

export function useUpdateExtraSemester() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, label }: { id: string; label: ExtraLabel }) => {
      const { error } = await supabase.from("student_extra_semesters").update({ label }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["extra-semesters"] }),
    onError: (e) => toast.error(e.message),
  });
}

export function useRemoveExtraSemester() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("student_extra_semesters").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["extra-semesters"] });
      toast.success("Semester removed");
    },
    onError: (e) => toast.error(e.message),
  });
}

export type RoutineGroup = {
  key: string;
  sectionId: string;
  semesterLabel: string;
  sectionName: string;
  isMain: boolean;
  extraLabel?: ExtraLabel;
  versionNo: number | null;
  items: SnapshotItem[];
};

/**
 * Latest published routine for each of the given sections, in one query.
 * Returns a map of sectionId -> latest version row with parsed items.
 */
export function useRoutinesForSections(sectionIds: string[]) {
  const key = sectionIds.slice().sort().join(",");
  return useQuery({
    queryKey: ["routines-multi", key],
    enabled: sectionIds.length > 0,
    refetchInterval: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("routine_versions")
        .select("*")
        .in("section_id", sectionIds)
        .order("version_no", { ascending: false });
      if (error) throw error;
      const latest = new Map<string, { versionNo: number; items: SnapshotItem[] }>();
      for (const row of data ?? []) {
        if (!latest.has(row.section_id)) {
          latest.set(row.section_id, {
            versionNo: row.version_no,
            items: (row.snapshot as unknown as SnapshotItem[]) ?? [],
          });
        }
      }
      return latest;
    },
  });
}
