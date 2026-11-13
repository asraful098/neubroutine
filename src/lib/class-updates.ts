import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type ClassUpdate = Database["public"]["Tables"]["class_updates"]["Row"];

export type UpdateType =
  | "class_test" | "cancelled" | "time_changed" | "room_changed"
  | "extra_class" | "assignment" | "exam_quiz" | "general";

export const UPDATE_TYPES: { value: UpdateType; label: string }[] = [
  { value: "class_test", label: "Class Test" },
  { value: "cancelled", label: "Class Cancelled" },
  { value: "time_changed", label: "Time Changed" },
  { value: "room_changed", label: "Room Changed" },
  { value: "extra_class", label: "Extra Class" },
  { value: "assignment", label: "Assignment" },
  { value: "exam_quiz", label: "Exam / Quiz" },
  { value: "general", label: "General Notice" },
];

export const updateTypeLabel = (t: string) => UPDATE_TYPES.find((x) => x.value === t)?.label ?? t;

/** Visual style per update type (semantic tokens only). */
export const updateTypeStyle: Record<UpdateType, string> = {
  class_test: "bg-cyan text-navy",
  cancelled: "bg-destructive text-destructive-foreground",
  time_changed: "bg-warning text-warning-foreground",
  room_changed: "bg-warning text-warning-foreground",
  extra_class: "bg-success text-success-foreground",
  assignment: "bg-accent text-accent-foreground",
  exam_quiz: "bg-primary text-primary-foreground",
  general: "bg-muted text-muted-foreground",
};

/** Types highlighted in the "next 7 days" strip. */
export const UPCOMING_TYPES: UpdateType[] = ["class_test", "exam_quiz", "cancelled", "extra_class"];

/** Published, non-expired updates visible to the signed-in student (RLS scopes to their sections). */
export function useClassUpdates(enabled = true) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const ch = supabase
      .channel(`class-updates-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "class_updates" }, () =>
        qc.invalidateQueries({ queryKey: ["class-updates"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [enabled, qc]);

  return useQuery({
    queryKey: ["class-updates"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("class_updates")
        .select("*")
        .order("class_date", { ascending: true })
        .limit(100);
      if (error) throw error;
      return data.filter(notExpired);
    },
  });
}

/** All updates the signed-in admin can manage (RLS scopes to their departments/semesters). */
export function useAdminClassUpdates(enabled = true) {
  return useQuery({
    queryKey: ["admin-class-updates"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("class_updates")
        .select("*")
        .order("class_date", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data.filter(notExpired);
    },
  });
}

/** Expired updates disappear immediately; the database removes them hourly. */
export const notExpired = (u: { expires_at: string | null }) => !u.expires_at || new Date(u.expires_at).getTime() > Date.now();

const SEEN_KEY = "class-updates-seen";

export function getUpdatesSeenAt(): string {
  try {
    return localStorage.getItem(SEEN_KEY) ?? "1970-01-01T00:00:00Z";
  } catch {
    return "1970-01-01T00:00:00Z";
  }
}

export function markUpdatesSeen() {
  try {
    localStorage.setItem(SEEN_KEY, new Date().toISOString());
  } catch {
    /* ignore */
  }
}

export function unreadUpdateCount(updates: ClassUpdate[] | undefined): number {
  if (!updates) return 0;
  const seen = getUpdatesSeenAt();
  return updates.filter((u) => u.created_at > seen || u.updated_at > seen).length;
}
