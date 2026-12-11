-- Drop the retired unkeyed backup table and add covering btree indexes for the
-- 16 unindexed foreign keys flagged by Supabase Performance Advisor.
-- Composite indexes on (result_artifact_id, run_id) and (work_id, version)
-- also cover the single-column foreign keys on their leading columns.

BEGIN;

DROP TABLE IF EXISTS canonical.status_history_backup_repo_rlq1;

-- evidence.capture_disposals
CREATE INDEX IF NOT EXISTS capture_disposals_source_item_id_idx
  ON evidence.capture_disposals (source_item_id);

-- reference.editorial_media
CREATE INDEX IF NOT EXISTS editorial_media_created_by_idx
  ON reference.editorial_media (created_by);
CREATE INDEX IF NOT EXISTS editorial_media_story_id_idx
  ON reference.editorial_media (story_id);

-- reference.story_publications
CREATE INDEX IF NOT EXISTS story_publications_actor_id_idx
  ON reference.story_publications (actor_id);
CREATE INDEX IF NOT EXISTS story_publications_previous_release_id_idx
  ON reference.story_publications (previous_release_id);
CREATE INDEX IF NOT EXISTS story_publications_release_id_idx
  ON reference.story_publications (release_id);
CREATE INDEX IF NOT EXISTS story_publications_story_id_revision_idx
  ON reference.story_publications (story_id, revision);

-- reference.story_reviews
CREATE INDEX IF NOT EXISTS story_reviews_reviewer_id_idx
  ON reference.story_reviews (reviewer_id);

-- research.frontier_task_dependencies
CREATE INDEX IF NOT EXISTS frontier_task_dependencies_depends_on_task_id_run_id_idx
  ON research.frontier_task_dependencies (depends_on_task_id, run_id);
CREATE INDEX IF NOT EXISTS frontier_task_dependencies_task_id_run_id_idx
  ON research.frontier_task_dependencies (task_id, run_id);

-- research.frontier_tasks (covers both frontier_result_same_run and frontier_tasks_result_artifact_id_fkey)
CREATE INDEX IF NOT EXISTS frontier_tasks_result_artifact_id_run_id_idx
  ON research.frontier_tasks (result_artifact_id, run_id);

-- research.management_delegations
CREATE INDEX IF NOT EXISTS management_delegations_owner_id_idx
  ON research.management_delegations (owner_id);

-- research.management_work_decisions (work_id, version covers both composite and work_id-only FKs)
CREATE INDEX IF NOT EXISTS management_work_decisions_delegation_id_idx
  ON research.management_work_decisions (delegation_id);
CREATE INDEX IF NOT EXISTS management_work_decisions_work_id_version_idx
  ON research.management_work_decisions (work_id, version);

COMMIT;
