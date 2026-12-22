'use client';

/**
 * Choosing a survivor and confirming a merge.
 *
 * The survivor is a radio, not a dropdown, because the weight of each record — claims,
 * relationships, identifiers — has to be visible next to the choice. Picking the wrong survivor is
 * the expensive mistake here, and it is not recoverable by editing afterwards; it needs an
 * un-merge.
 */
import { FormInput, FormButton } from '../../../../admin/design-system/fields';
import { useActionState, useId, useState } from 'react';
import Link from 'next/link';
import { AdminBadge } from '@repo/ui/admin';
import { mergeEntities } from './actions';
import { MERGE_INITIAL } from './merge-state';
import type { MergeCandidate } from '../../../../admin/lib/entity-merge';

function weight(candidate: MergeCandidate): string {
  return [
    `${candidate.claimCount} claims`,
    `${candidate.relationshipCount} relationships`,
    `${candidate.identifierCount} identifiers`,
    `${candidate.locationCount} locations`,
  ].join(' · ');
}

export function MergeForm({
  candidates,
  defaultSurvivorId,
}: {
  readonly candidates: readonly MergeCandidate[];
  readonly defaultSurvivorId: string;
}) {
  const [state, formAction, pending] = useActionState(mergeEntities, MERGE_INITIAL);
  const [survivorId, setSurvivorId] = useState(defaultSurvivorId);
  const [reason, setReason] = useState('');
  const hintId = useId();
  const needsReason = !reason.trim();
  const survivorName =
    candidates.find((candidate) => candidate.id === survivorId)?.displayName ?? 'this record';

  if (state.status === 'ok') {
    return (
      <div className="entity-merge__done">
        <p className="story-review__notice" role="status">
          {state.message}
        </p>
        <p>
          <Link href={`/admin/catalog/${encodeURIComponent(state.survivorId ?? survivorId)}`}>
            Open the surviving record →
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="entity-merge__form">
      {candidates.map((candidate) => (
        <input key={candidate.id} type="hidden" name="candidateId" value={candidate.id} />
      ))}

      <fieldset className="entity-merge__choices">
        <legend>Which record survives?</legend>
        {candidates.map((candidate) => (
          <label key={candidate.id} className="entity-merge__choice">
            <input
              type="radio"
              name="survivorId"
              value={candidate.id}
              checked={survivorId === candidate.id}
              onChange={() => setSurvivorId(candidate.id)}
              disabled={Boolean(candidate.absorbedBy)}
            />
            <span>
              <strong>{candidate.displayName}</strong>{' '}
              <AdminBadge tone="default">{candidate.kind.replaceAll('_', ' ')}</AdminBadge>
              <span className="ds-mono entity-merge__choice-id">{candidate.id}</span>
              <span className="entity-edit__hint">{weight(candidate)}</span>
              {candidate.absorbedBy ? (
                <span className="entity-edit__error">
                  <AdminBadge tone="danger">Absorbed</AdminBadge> Already absorbed by{' '}
                  {candidate.absorbedBy}; it cannot survive or be merged again.
                </span>
              ) : null}
            </span>
          </label>
        ))}
      </fieldset>

      <label className="story-review__field">
        <span>Reason for this merge</span>
        <FormInput
          type="text"
          name="reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="What shows these are the same thing?"
          required
        />
      </label>

      {state.status === 'error' ? (
        <p className="entity-edit__error" role="alert">
          {state.message}
        </p>
      ) : null}

      <div className="entity-edit__actions">
        <FormButton
          type="submit"
          className="ds-button"
          disabled={pending || needsReason}
          {...(needsReason ? { 'aria-describedby': hintId } : {})}
        >
          {pending ? 'Merging…' : `Merge ${candidates.length - 1} into ${survivorName}`}
        </FormButton>
        {needsReason ? (
          <span className="entity-edit__hint" id={hintId}>
            Enter a reason to enable the merge.
          </span>
        ) : null}
        <Link href="/admin/catalog" className="entity-merge__cancel">
          Cancel
        </Link>
      </div>
    </form>
  );
}
