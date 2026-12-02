import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type T = Database["public"]["Tables"];
export type Department = T["departments"]["Row"];
export type Program = T["programs"]["Row"];
export type Semester = T["semesters"]["Row"];
export type Section = T["sections"]["Row"];
export type Course = T["courses"]["Row"];
export type Teacher = T["teachers"]["Row"];
export type Profile = T["profiles"]["Row"];
export type ClassSession = T["class_sessions"]["Row"];
export type Announcement = T["announcements"]["Row"];
export type RoutineVersion = T["routine_versions"]["Row"];

export type SnapshotItem = {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room: string;
  notes: string | null;
  status: "scheduled" | "cancelled";
  course_id: string;
  course_code: string;
  course_title: string;
  teacher_id: string | null;
  teacher_name: string | null;
  teacher_initials: string | null;
  teacher_designation?: string | null;
  teacher_department?: string | null;
};

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const user = u.user;
      if (!user) return null;
      const [{ data: profile }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("user_roles").select("*").eq("user_id", user.id),
      ]);
      const r = roles ?? [];
      const isSuper = r.some((x) => x.role === "super_admin");
      const adminDepts = r.filter((x) => x.role === "dept_admin").map((x) => x.department_id!);
      return { user, profile, roles: r, isSuper, isAdmin: r.length > 0, adminDepts };
    },
  });
}

export function canManageDept(me: ReturnType<typeof useMe>["data"], deptId: string | null | undefined) {
  if (!me) return false;
  if (me.isSuper) return true;
  return !!deptId && me.adminDepts.includes(deptId);
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data } = await supabase.from("app_settings").select("*").eq("id", 1).maybeSingle();
      return {
        timezone: data?.timezone ?? "Asia/Dhaka",
        time_format: (data?.time_format ?? "12h") as "12h" | "24h",
      };
    },
    staleTime: 60_000,
  });
}

export function useStructure() {
  return useQuery({
    queryKey: ["structure"],
    queryFn: async () => {
      const [d, p, s, x] = await Promise.all([
        supabase.from("departments").select("*").order("name"),
        supabase.from("programs").select("*").order("name"),
        supabase.from("semesters").select("*").order("sort_order").order("label"),
        supabase.from("sections").select("*").order("name"),
      ]);
      const err = d.error || p.error || s.error || x.error;
      if (err) throw err;
      return { departments: d.data!, programs: p.data!, semesters: s.data!, sections: x.data! };
    },
  });
}

export function useCatalog(departmentId?: string | null) {
  return useQuery({
    queryKey: ["catalog", departmentId ?? "all"],
    queryFn: async () => {
      let cq = supabase.from("courses").select("*").order("code");
      let tq = supabase.from("teachers").select("*").order("name");
      if (departmentId) {
        cq = cq.eq("department_id", departmentId);
        tq = tq.or(`department_id.eq.${departmentId},department_id.is.null`);
      }
      const [c, t] = await Promise.all([cq, tq]);
      if (c.error) throw c.error;
      if (t.error) throw t.error;
      return { courses: c.data, teachers: t.data };
    },
  });
}

/** Latest published routine for a section, auto-refreshed via realtime. */
export function usePublishedRoutine(sectionId: string | null | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!sectionId) return;
    const ch = supabase
      .channel(`routine-${sectionId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "routine_versions", filter: `section_id=eq.${sectionId}` },
        () => qc.invalidateQueries({ queryKey: ["published", sectionId] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [sectionId, qc]);

  return useQuery({
    queryKey: ["published", sectionId],
    enabled: !!sectionId,
    refetchInterval: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("routine_versions")
        .select("*")
        .eq("section_id", sectionId!)
        .order("version_no", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return { ...data, items: (data.snapshot as unknown as SnapshotItem[]) ?? [] };
    },
  });
}

export function useMyAnnouncements(enabled = true) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const ch = supabase
      .channel(`ann-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "announcements" }, () =>
        qc.invalidateQueries({ queryKey: ["announcements", "mine"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [enabled, qc]);
  return useQuery({
    queryKey: ["announcements", "mine"],
    enabled,
    queryFn: async () => {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from("announcements")
        .select("*")
        .eq("is_published", true)
        .lte("publish_at", now)
        .or(`expires_at.is.null,expires_at.gt.${now}`)
        .order("publish_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });
}

export async function logAction(action: string, entity: string, departmentId: string | null, details: object = {}) {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;
  await supabase.from("admin_activity_logs").insert({
    actor_id: data.user.id, action, entity, department_id: departmentId, details: details as never,
  });
}

export function groupLabel(
  s: { departments: Department[]; programs: Program[]; semesters: Semester[]; sections: Section[] } | undefined,
  sectionId: string | null | undefined,
) {
  if (!s || !sectionId) return null;
  const sec = s.sections.find((x) => x.id === sectionId);
  const sem = s.semesters.find((x) => x.id === sec?.semester_id);
  const prog = s.programs.find((x) => x.id === sem?.program_id);
  const dept = s.departments.find((x) => x.id === prog?.department_id);
  return { dept, prog, sem, sec };
}
