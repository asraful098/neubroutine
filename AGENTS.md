<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## NEUB Smart Routine architecture
- Catalog CSV imports revalidate server-side using the authenticated client and one transactional batch INSERT; existing RLS and unique indexes enforce scope and concurrent duplicate safety.
- Teacher contact fields remain admin-only; routine snapshots include only name, initials, designation and department, preserving historical publications.
- Announcement attachments use a private bucket and child metadata rows; signed URLs follow announcement RLS, authenticated server functions validate uploads and remove storage objects before deleting metadata/announcements to avoid leaked attachments.
- Students read routines only from `routine_versions` snapshots; `class_sessions` is the admin-only draft. Publishing/restoring goes through the `publish_routine` / `restore_routine_version` database functions so drafts never leak and history is append-only.
- Admin permissions live in `user_roles` (super_admin, dept_admin scoped by department) and are enforced by RLS via `can_manage_department`; UI gating is cosmetic only.
- Academic hierarchy is data-driven: departments → programs → semesters → sections. Never hardcode department lists.
- Courses belong to a department and optionally a program+semester; the DB trigger validate_course_scope enforces the chain and uniqueness is per department/program/semester/code, so keep course writes going through that table rather than a new one.
- Admin roles may be scoped to program+semester (user_roles.program_id/semester_id); semester-scoped admins pass can_manage_semester but not can_manage_department, and a trigger caps 2 scoped admins per combination. Grant via grant_admin_scoped RPC.

- Sitemap URLs derive from explicit route staticData decisions; the authenticated subtree is excluded so private pages cannot enter the public sitemap.
- Public informational pages use separate TanStack routes and a shared presentation shell; support interactions stay client-side so they do not alter authenticated data or collect payment credentials.
