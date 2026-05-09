-- =====================================================================
-- Phase 4 hardening: enforce idempotency on attendance_records by
-- client_logged_id (partial — null IDs are still allowed for legacy rows).
--
-- The (session_id, student_id) unique constraint already prevents the
-- common "same student, same session" duplicate. This new index closes
-- the spec gap (FR-4.6) where the *same* offline-queued scan could be
-- replayed: the client UUID stays stable across retries, so the second
-- send hits ON CONFLICT and is silently counted as a duplicate.
-- =====================================================================

create unique index if not exists attendance_records_client_logged_id_uidx
  on public.attendance_records (client_logged_id)
  where client_logged_id is not null;
