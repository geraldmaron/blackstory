/**
 * One submission's detail view: structured metadata, payload highlights, raw JSON, and while
 * still quarantined, the promote/reject/spam decision and agent handoff.
 */
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminBadge } from '@repo/ui/admin';
import { DeskTitleBar, Panel } from '../../../../admin/design-system/ui';
import { readVerifiedAdminIdentity } from '../../../../admin/auth/supabase-server';
import { staffRoleHasPermission } from '../../../../admin/auth/staff-permissions';
import {
  findResearchCaseIdForSubmission,
  getIntakeItemDetail,
  SUBMISSION_DECISION_PERMISSION,
  submissionDecisionOptions,
  submissionHasReceipt,
  submissionOutcomeEmailsSubmitter,
  submissionWorkRequest,
  type SubmissionDecision,
} from '../../../../admin/lib/postgres-submissions';
import {
  extractPayloadHighlights,
  formatWaitAge,
  submissionKindTone,
  submissionStatusTone,
  submissionWaitTone,
} from '../submission-badges';
import { HandToAgentButton } from './HandToAgentButton';
import { SubmissionDecisionForm } from './SubmissionDecisionForm';
import '../submissions.css';

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function titleCase(value: string): string {
  return value.replace(/_/g, ' ').replace(/^./, (character) => character.toUpperCase());
}

export default async function SubmissionDetailPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ readonly id: string }>;
  /** `do` comes from the quick links in the owner alert email: it only preselects, never acts. */
  readonly searchParams: Promise<{ readonly do?: string }>;
}) {
  const [{ id }, { do: quick }] = await Promise.all([params, searchParams]);
  const [submission, identity, maybeLinkedCaseId] = await Promise.all([
    getIntakeItemDetail(id),
    readVerifiedAdminIdentity(),
    findResearchCaseIdForSubmission(id),
  ]);

  if (!submission) {
    notFound();
  }

  const canDecide = identity
    ? staffRoleHasPermission(identity.role, SUBMISSION_DECISION_PERMISSION)
    : false;

  const decisions = submissionDecisionOptions(submission);
  const payload = submission.payload as Record<string, unknown> | null;
  const closure = payload?.closureReason;
  const displayStatus = closure === 'resolved' ? 'resolved' : submission.status;
  const linkedCaseId = submission.status !== 'quarantined' ? maybeLinkedCaseId : null;
  const payloadHighlights = extractPayloadHighlights(submission.payload);
  const now = new Date();

  return (
    <main className="ds-container ds-page" id="main">
      <DeskTitleBar
        eyebrow="Intake"
        title={submission.title}
        meta={
          <>
            <AdminBadge tone={submissionStatusTone(displayStatus)}>
              {titleCase(displayStatus)}
            </AdminBadge>
            <AdminBadge tone={submissionKindTone(submission.kind)}>
              {submission.kind ? titleCase(submission.kind) : 'Unspecified kind'}
            </AdminBadge>
            {submission.status === 'quarantined' ? (
              <AdminBadge tone={submissionWaitTone(submission.createdAt, now)}>
                Waiting {formatWaitAge(submission.createdAt, now)}
              </AdminBadge>
            ) : null}
          </>
        }
        description={`Submitted ${formatWhen(submission.createdAt)}`}
        actions={
          <Link className="ds-button ds-button--secondary" href="/admin/submissions">
            Back to submissions
          </Link>
        }
      />

      <div className="submissions__detail-grid">
        <div>
          <Panel title="Submission metadata">
            <dl className="admin-base-facts">
              <div>
                <dt>Submission ID</dt>
                <dd className="ds-mono">{submission.id}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <AdminBadge tone={submissionStatusTone(displayStatus)}>
                    {titleCase(displayStatus)}
                  </AdminBadge>
                </dd>
              </div>
              <div>
                <dt>Kind</dt>
                <dd>
                  <AdminBadge tone={submissionKindTone(submission.kind)}>
                    {submission.kind ? titleCase(submission.kind) : 'Unspecified'}
                  </AdminBadge>
                </dd>
              </div>
              <div>
                <dt>Submitted by</dt>
                <dd className="ds-mono">{submission.createdBy}</dd>
              </div>
              <div>
                <dt>Submitted at</dt>
                <dd className="ds-mono">{formatWhen(submission.createdAt)}</dd>
              </div>
              {submission.sourceUrl ? (
                <div>
                  <dt>Source URL</dt>
                  <dd>
                    <a href={submission.sourceUrl} rel="noopener noreferrer" target="_blank">
                      {submission.sourceUrl}
                    </a>
                  </dd>
                </div>
              ) : null}
              {linkedCaseId ? (
                <div>
                  <dt>Linked research case</dt>
                  <dd>
                    <Link className="ds-mono" href={`/admin/cases/${linkedCaseId}`}>
                      {linkedCaseId}
                    </Link>
                  </dd>
                </div>
              ) : null}
            </dl>
          </Panel>

          <Panel
            title="Submitted payload"
            description="Normalized fields extracted from the intake submission. Inspect raw JSON below for complete provenance."
          >
            {payloadHighlights.length > 0 ? (
              <dl className="submissions__payload-list">
                {payloadHighlights.map((item) => (
                  <div key={item.label} className="submissions__payload-item">
                    <dt>{item.label}</dt>
                    <dd className={item.mono ? 'ds-mono' : undefined}>{item.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="ds-sans">No structured summary fields detected in this payload.</p>
            )}

            <details className="submissions__raw-details">
              <summary>Raw payload (JSON)</summary>
              <pre className="submissions__raw-pre">
                {JSON.stringify(submission.payload, null, 2)}
              </pre>
            </details>
          </Panel>
        </div>

        <Panel
          title="Action posture"
          description={
            decisions.length > 0
              ? 'Decisions update receipt status and open a research case on promotion; nothing publishes directly.'
              : 'This submission has already been decided and is now read-only.'
          }
          actions={
            <AdminBadge tone={decisions.length > 0 ? 'accent' : 'muted'}>
              {decisions.length > 0 ? 'Open for decision' : titleCase(displayStatus)}
            </AdminBadge>
          }
        >
          {decisions.length > 0 ? (
            canDecide ? (
              <div className="submissions__posture-stack">
                <SubmissionDecisionForm
                  key={decisions.join(',')}
                  intakeItemId={submission.id}
                  title={submission.title}
                  emailsSubmitter={submissionOutcomeEmailsSubmitter(submission)}
                  decisions={decisions}
                  needsPublicReason={
                    decisions.includes('reject') && submissionHasReceipt(submission)
                  }
                  {...(decisions.includes(quick as SubmissionDecision)
                    ? { initialDecision: quick as SubmissionDecision }
                    : {})}
                />
                {submission.status === 'quarantined' ? (
                  <div className="submissions__posture-divider">
                    <HandToAgentButton
                      intakeItemId={submission.id}
                      request={submissionWorkRequest(submission)}
                      focusOnLoad={quick === 'agent'}
                    />
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="ds-adm-alert" role="status">
                Your role cannot decide submissions. This needs{' '}
                <span className="ds-mono">{SUBMISSION_DECISION_PERMISSION}</span>.
              </p>
            )
          ) : (
            <p className="ds-adm-alert" role="status">
              Already decided: {titleCase(displayStatus)}.
              {linkedCaseId ? (
                <>
                  {' '}
                  <Link href={`/admin/cases/${linkedCaseId}`}>Open research case</Link>.
                </>
              ) : null}
            </p>
          )}
        </Panel>
      </div>
    </main>
  );
}
