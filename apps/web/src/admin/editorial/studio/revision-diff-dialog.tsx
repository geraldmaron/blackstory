'use client';
import { useEffect, useState } from 'react';
import { AdminBadge, AdminButton, AdminDialog } from '@repo/ui/admin';
import type { StoryDraft } from '@repo/schemas';
import { useAdminAuth } from '@/admin/auth/AdminAuthProvider';
import { summarizeBlockForDiff, type StoryRevisionDiff } from '../revision-diff';

type RevisionMeta = {
  readonly revision: number;
  readonly actorId: string;
  readonly reason: string;
  readonly createdAt: string;
  readonly draft: StoryDraft;
};

export function RevisionDiffDialog({
  open,
  onOpenChange,
  storyId,
  revisions,
  initialAfterRevision,
  canRestore,
  busy,
  onRestore,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly storyId: string;
  readonly revisions: readonly {
    readonly revision: number;
    readonly reason: string;
    readonly createdAt: string;
  }[];
  readonly initialAfterRevision: number;
  readonly canRestore: boolean;
  readonly busy: boolean;
  readonly onRestore: (revision: number) => Promise<void>;
}) {
  const { getIdToken } = useAdminAuth();
  const [afterRev, setAfterRev] = useState(initialAfterRevision);
  const [beforeRev, setBeforeRev] = useState(Math.max(1, initialAfterRevision - 1));
  const [showUnchanged, setShowUnchanged] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    readonly before: RevisionMeta;
    readonly after: RevisionMeta;
    readonly diff: StoryRevisionDiff;
  } | null>(null);

  useEffect(() => {
    setAfterRev(initialAfterRevision);
    setBeforeRev(Math.max(1, initialAfterRevision - 1));
  }, [initialAfterRevision]);

  useEffect(() => {
    if (!open || !storyId || afterRev < 1 || beforeRev < 1) return;
    let canceled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) throw new Error('Sign in again to compare revisions.');
        const res = await fetch(
          `/admin/api/stories/${encodeURIComponent(storyId)}/revisions?revision=${afterRev}&compare=${beforeRev}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Could not load revision diff.');
        if (!canceled) setResult(data);
      } catch (err) {
        if (!canceled) setError(err instanceof Error ? err.message : 'Failed to load diff.');
      } finally {
        if (!canceled) setLoading(false);
      }
    })();
    return () => {
      canceled = true;
    };
  }, [open, storyId, afterRev, beforeRev, getIdToken]);

  const sortedRevs = [...revisions].sort((a, b) => b.revision - a.revision);

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Compare story revisions"
      description="Inspect field updates and body block additions, edits, or removals between saved revisions."
      width="880px"
      footer={
        <>
          <AdminButton variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </AdminButton>
          {canRestore && result ? (
            <AdminButton
              variant="secondary"
              disabled={busy}
              onClick={async () => {
                await onRestore(beforeRev);
                onOpenChange(false);
              }}
            >
              Restore revision {beforeRev}
            </AdminButton>
          ) : null}
        </>
      }
    >
      <div className="ds-diff-section">
        <div className="ds-adm-grid-2">
          <div className="ds-adm-field">
            <label className="ds-adm-field__label" htmlFor="diff-before-rev">
              Baseline revision (before)
            </label>
            <select
              id="diff-before-rev"
              className="ds-adm-select"
              value={String(beforeRev)}
              onChange={(e) => setBeforeRev(Number(e.target.value))}
            >
              {sortedRevs.map((r) => (
                <option key={r.revision} value={String(r.revision)}>
                  Revision {r.revision} · {r.reason || 'Draft save'}
                </option>
              ))}
            </select>
          </div>
          <div className="ds-adm-field">
            <label className="ds-adm-field__label" htmlFor="diff-after-rev">
              Target revision (after)
            </label>
            <select
              id="diff-after-rev"
              className="ds-adm-select"
              value={String(afterRev)}
              onChange={(e) => setAfterRev(Number(e.target.value))}
            >
              {sortedRevs.map((r) => (
                <option key={r.revision} value={String(r.revision)}>
                  Revision {r.revision} · {r.reason || 'Draft save'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <p role="status">
            Comparing revision {beforeRev} to {afterRev}…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="ds-adm-alert ds-adm-alert--error">
            {error}
          </p>
        ) : null}

        {result && !loading ? (
          <>
            <div className="ds-adm-row" style={{ justifyContent: 'space-between' }}>
              <div className="ds-adm-row" style={{ gap: 6 }}>
                <AdminBadge tone="accent">+{result.diff.summary.addedBlocks} added</AdminBadge>
                <AdminBadge tone="warning">
                  {result.diff.summary.modifiedBlocks} modified
                </AdminBadge>
                <AdminBadge tone="danger">-{result.diff.summary.removedBlocks} removed</AdminBadge>
                <AdminBadge tone="muted">
                  {result.diff.summary.unchangedBlocks} unchanged
                </AdminBadge>
              </div>
              <label className="ds-adm-check">
                <input
                  type="checkbox"
                  checked={showUnchanged}
                  onChange={(e) => setShowUnchanged(e.target.checked)}
                />
                <span>Show unchanged blocks</span>
              </label>
            </div>

            {result.diff.fieldChanges.length > 0 ? (
              <div className="ds-adm-stack" style={{ gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: 'var(--ds-text-subtitle)' }}>Metadata changes</h3>
                {result.diff.fieldChanges.map((change) => (
                  <div key={change.field} className="ds-diff-block ds-diff-block--modified">
                    <div className="ds-diff-block__meta">
                      <strong>{change.label}</strong>
                    </div>
                    <div className="ds-diff-block__columns">
                      <div className="ds-diff-pane">{change.before || 'Empty'}</div>
                      <div className="ds-diff-pane">{change.after || 'Empty'}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="ds-adm-stack" style={{ gap: 10 }}>
              <h3 style={{ margin: 0, fontSize: 'var(--ds-text-subtitle)' }}>Body blocks</h3>
              {result.diff.blockChanges
                .filter((entry) => showUnchanged || entry.kind !== 'unchanged')
                .map((entry, idx) => {
                  if (entry.kind === 'unchanged') {
                    return (
                      <div key={idx} className="ds-diff-block">
                        <div className="ds-diff-block__meta">
                          <span className="ds-adm-field__hint">
                            Block {entry.afterIndex + 1} · {entry.block.type}
                          </span>
                          <AdminBadge tone="muted">Unchanged</AdminBadge>
                        </div>
                        <div className="ds-diff-pane">{summarizeBlockForDiff(entry.block)}</div>
                      </div>
                    );
                  }
                  if (entry.kind === 'added') {
                    return (
                      <div key={idx} className="ds-diff-block ds-diff-block--added">
                        <div className="ds-diff-block__meta">
                          <strong>
                            Block {entry.afterIndex + 1} · {entry.block.type}
                          </strong>
                          <AdminBadge tone="accent">Added</AdminBadge>
                        </div>
                        <div className="ds-diff-pane">{summarizeBlockForDiff(entry.block)}</div>
                      </div>
                    );
                  }
                  if (entry.kind === 'removed') {
                    return (
                      <div key={idx} className="ds-diff-block ds-diff-block--removed">
                        <div className="ds-diff-block__meta">
                          <strong>
                            Block {entry.beforeIndex + 1} · {entry.block.type}
                          </strong>
                          <AdminBadge tone="danger">Removed</AdminBadge>
                        </div>
                        <div className="ds-diff-pane">{summarizeBlockForDiff(entry.block)}</div>
                      </div>
                    );
                  }
                  return (
                    <div key={idx} className="ds-diff-block ds-diff-block--modified">
                      <div className="ds-diff-block__meta">
                        <strong>
                          Block {entry.beforeIndex + 1} → {entry.afterIndex + 1} ·{' '}
                          {entry.after.type}
                        </strong>
                        <AdminBadge tone="warning">Modified</AdminBadge>
                      </div>
                      <div className="ds-diff-block__columns">
                        <div className="ds-diff-pane">{summarizeBlockForDiff(entry.before)}</div>
                        <div className="ds-diff-pane">{summarizeBlockForDiff(entry.after)}</div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </>
        ) : null}
      </div>
    </AdminDialog>
  );
}
