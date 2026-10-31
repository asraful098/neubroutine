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
- Students read routines only from `routine_versions` snapshots; `class_sessions` is the admin-only draft. Publishing/restoring goes through the `publish_routine` / `restore_routine_version` database functions so drafts never leak and history is append-only.
- Admin permissions live in `user_roles` (super_admin, dept_admin scoped by department) and are enforced by RLS via `can_manage_department`; UI gating is cosmetic only.
- Academic hierarchy is data-driven: departments → programs → semesters → sections. Never hardcode department lists.
- Courses belong to a department and optionally a program+semester; the DB trigger validate_course_scope enforces the chain and uniqueness is per department/program/semester/code, so keep course writes going through that table rather than a new one.
