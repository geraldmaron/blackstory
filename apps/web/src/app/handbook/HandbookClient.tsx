'use client';

/**
 * Interactive flat-matte Handbook client view consuming `@repo/domain/handbook-facts`.
 *
 * All four sections render directly in the initial HTML for JS-off readers and search engines.
 * Client state layers topic/verdict/domain filters, copy-to-clipboard receipts with a live
 * status announcement, inline receipt-card previews, and self-paced place checks without scores,
 * streaks, or gamification (P-01, P-04).
 */
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ARGUMENT_STANCE_META,
  BASELINE_FACTS,
  DISCUSSION_BRIEFS,
  FACT_DECK_FILTERS,
  PLACE_CHECKS,
  RECORD_CHECKS,
  RECORD_CHECK_TOPICS,
  VERDICT_LANE_META,
  matchesFactDeckFilter,
  type FactDeckFilter,
  type RecordCheckTopicFilter,
  type VerdictLane,
} from '@repo/domain/handbook-facts';
import { receiptCardHrefForHandbook } from '../../lib/receipt-card/receipt-card-model';

void React;

const VERDICT_FILTERS: readonly { readonly id: 'all' | VerdictLane; readonly label: string }[] = [
  { id: 'all', label: 'All verdicts' },
  { id: 'confirmed', label: VERDICT_LANE_META.confirmed.shortLabel },
  { id: 'nuanced', label: VERDICT_LANE_META.nuanced.shortLabel },
  { id: 'contradicted', label: VERDICT_LANE_META.contradicted.shortLabel },
  { id: 'unverified_myth', label: VERDICT_LANE_META.unverified_myth.shortLabel },
];

/**
 * Normalizes mobile-authored `/data?topic=...` links onto bare `/data` on Web so readers do not
 * hit query-normalization 308 strips, and rejects `/memorial` paths defensively (P-01).
 */
export function webHrefForHandbookRoute(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return undefined;
  if (trimmed === '/memorial' || trimmed.startsWith('/memorial/')) return undefined;
  if (trimmed.startsWith('/data?')) return '/data';
  return trimmed;
}

export function HandbookClient() {
  const [recordTopic, setRecordTopic] = useState<RecordCheckTopicFilter>('all');
  const [verdictFilter, setVerdictFilter] = useState<'all' | VerdictLane>('all');
  const [briefTopic, setBriefTopic] = useState<RecordCheckTopicFilter>('all');
  const [factDomain, setFactDomain] = useState<FactDeckFilter>('all');
  const [selectedPlaces, setSelectedPlaces] = useState<Readonly<Record<string, string>>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const filteredChecks = useMemo(
    () =>
      RECORD_CHECKS.filter((item) => {
        if (recordTopic !== 'all' && item.topic !== recordTopic) return false;
        if (verdictFilter !== 'all' && item.verdictLane !== verdictFilter) return false;
        return true;
      }),
    [recordTopic, verdictFilter],
  );

  const filteredBriefs = useMemo(
    () =>
      briefTopic === 'all'
        ? DISCUSSION_BRIEFS
        : DISCUSSION_BRIEFS.filter((brief) => brief.topic === briefTopic),
    [briefTopic],
  );

  const filteredFacts = useMemo(
    () => BASELINE_FACTS.filter((fact) => matchesFactDeckFilter(fact, factDomain)),
    [factDomain],
  );

  async function handleCopy(id: string, text: string, label: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setAnnouncement(`${label} copied to clipboard.`);
    } catch {
      setCopiedId(null);
      setAnnouncement('Unable to copy automatically. Select and copy the text directly.');
    }
  }

  return (
    <div>
      <p className="bs-hb-status" role="status" aria-live="polite">
        {announcement}
      </p>

      <section id="ask-and-check" className="bs-hb-section" aria-labelledby="ask-and-check-heading">
        <div className="bs-hb-section__head">
          <h2 id="ask-and-check-heading" className="bs-hb-section__title">
            Ask &amp; check
          </h2>
          <span className="bs-hb-section__count">
            Showing {filteredChecks.length} of {RECORD_CHECKS.length} checks
          </span>
        </div>
        <p className="bs-hb-section__lede">
          Common claims and pushbacks tested against primary agency tables, statutes, and patent
          grants. Every entry names its verdict lane and states what the source does not prove.
        </p>

        <div className="bs-hb-filters" role="group" aria-label="Filter claim checks by topic">
          {RECORD_CHECK_TOPICS.map((topic) => (
            <button
              key={topic.id}
              type="button"
              className="bs-hb-chip"
              aria-pressed={recordTopic === topic.id}
              onClick={() => setRecordTopic(topic.id)}
            >
              {topic.label}
            </button>
          ))}
        </div>

        <div
          className="bs-hb-filters bs-hb-filters--secondary"
          role="group"
          aria-label="Filter claim checks by verdict lane"
        >
          {VERDICT_FILTERS.map((lane) => (
            <button
              key={lane.id}
              type="button"
              className="bs-hb-chip"
              aria-pressed={verdictFilter === lane.id}
              onClick={() => setVerdictFilter(lane.id)}
            >
              {lane.label}
            </button>
          ))}
        </div>

        {filteredChecks.length === 0 ? (
          <p className="bs-hb-empty">
            No claim checks match both filters. Choose &ldquo;All topics&rdquo; or &ldquo;All
            verdicts&rdquo; to broaden the list.
          </p>
        ) : (
          <ul className="bs-hb-list">
            {filteredChecks.map((item) => {
              const laneMeta = VERDICT_LANE_META[item.verdictLane];
              const stanceMeta = ARGUMENT_STANCE_META[item.stance];
              const safeRoute = webHrefForHandbookRoute(item.routeTarget);
              const cardHref = receiptCardHrefForHandbook(item.id);
              return (
                <li
                  key={item.id}
                  id={item.id}
                  className={`bs-hb-card bs-hb-card--${item.verdictLane}`}
                >
                  <div className="bs-hb-meta">
                    <span className="bs-hb-badge bs-hb-badge--accent">{laneMeta.label}</span>
                    <span className="bs-hb-badge">{stanceMeta.shortLabel}</span>
                  </div>
                  <p className="bs-hb-claim">
                    <strong>Claim:</strong> {item.assumption}
                  </p>
                  <p className="bs-hb-verdict">{item.verdict}</p>
                  <p className="bs-hb-limit">
                    <strong>What this does not prove:</strong> {item.whatItDoesNotProve}
                  </p>
                  <p className="bs-hb-source">Source: {item.source}</p>

                  <details className="bs-hb-details">
                    <summary className="bs-hb-details__summary">
                      Read full context &amp; data
                    </summary>
                    <p className="bs-hb-details__body">{item.detail}</p>
                  </details>

                  <details className="bs-hb-details">
                    <summary className="bs-hb-details__summary">Preview receipt card</summary>
                    {/* eslint-disable-next-line @next/next/no-img-element -- Direct /receipt-card PNG endpoint; images.unoptimized is true in next.config.mjs. */}
                    <img
                      src={cardHref}
                      width={1200}
                      height={630}
                      loading="lazy"
                      alt={`Archival receipt card for: ${item.assumption}`}
                      className="bs-hb-preview-img"
                    />
                  </details>

                  <div className="bs-hb-actions">
                    <button
                      type="button"
                      className="bs-hb-action"
                      onClick={() => handleCopy(item.id, item.shareReceipt, 'Receipt')}
                    >
                      {copiedId === item.id ? 'Copied receipt' : 'Copy receipt'}
                    </button>
                    <a
                      href={cardHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bs-hb-action"
                    >
                      Open receipt card PNG
                    </a>
                    {safeRoute ? (
                      <Link href={safeRoute} prefetch={false} className="bs-hb-action">
                        {item.routeLabel ?? 'Open source page'}
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section
        id="discussion-briefs"
        className="bs-hb-section"
        aria-labelledby="discussion-briefs-heading"
      >
        <div className="bs-hb-section__head">
          <h2 id="discussion-briefs-heading" className="bs-hb-section__title">
            Discussion briefs
          </h2>
          <span className="bs-hb-section__count">
            Showing {filteredBriefs.length} of {DISCUSSION_BRIEFS.length} briefs
          </span>
        </div>
        <p className="bs-hb-section__lede">
          Two-minute readings built around one lead figure, primary citations, the exact point where
          debates talk past each other, and open questions for classrooms or tables.
        </p>

        <div className="bs-hb-filters" role="group" aria-label="Filter discussion briefs by topic">
          {RECORD_CHECK_TOPICS.map((topic) => (
            <button
              key={topic.id}
              type="button"
              className="bs-hb-chip"
              aria-pressed={briefTopic === topic.id}
              onClick={() => setBriefTopic(topic.id)}
            >
              {topic.label}
            </button>
          ))}
        </div>

        <ul className="bs-hb-list">
          {filteredBriefs.map((brief) => {
            const safeRoute = webHrefForHandbookRoute(brief.relatedRoute);
            return (
              <li key={brief.id} id={brief.id} className="bs-hb-card">
                <div className="bs-hb-meta">
                  <span className="bs-hb-kicker">{brief.tag}</span>
                  <span className="bs-hb-badge">{brief.readTime}</span>
                </div>
                <h3 className="bs-hb-card__title">{brief.title}</h3>
                <div className="bs-hb-stat">
                  <span className="bs-hb-stat__value">{brief.leadStat}</span>
                  <span className="bs-hb-stat__label">{brief.leadStatLabel}</span>
                </div>
                <ul className="bs-hb-bullets">
                  {brief.points.map((point, idx) => (
                    <li key={`${brief.id}-p-${idx}`}>{point}</li>
                  ))}
                </ul>
                <p className="bs-hb-limit">
                  <strong>Where people talk past each other:</strong>{' '}
                  {brief.wherePeopleTalkPastEachOther}
                </p>
                <p className="bs-hb-source">Source: {brief.statSource}</p>
                <details className="bs-hb-details">
                  <summary className="bs-hb-details__summary">Discussion questions</summary>
                  <ul className="bs-hb-bullets" style={{ marginTop: 'var(--ds-space-2)' }}>
                    {brief.questions.map((question, idx) => (
                      <li key={`${brief.id}-q-${idx}`}>{question}</li>
                    ))}
                  </ul>
                </details>
                {safeRoute ? (
                  <div className="bs-hb-actions">
                    <Link href={safeRoute} prefetch={false} className="bs-hb-action">
                      {brief.relatedRouteLabel ?? 'Read related page'}
                    </Link>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <section id="curated-facts" className="bs-hb-section" aria-labelledby="curated-facts-heading">
        <div className="bs-hb-section__head">
          <h2 id="curated-facts-heading" className="bs-hb-section__title">
            Curated facts
          </h2>
          <span className="bs-hb-section__count">
            Showing {filteredFacts.length} of {BASELINE_FACTS.length} facts
          </span>
        </div>
        <p className="bs-hb-section__lede">
          Primary-sourced records across ten domains, preserving exact USPTO patent claims,
          co-inventors, and archival bounds. Harm-adjacent, Memorial, and living-person records are
          excluded.
        </p>

        <div className="bs-hb-filters" role="group" aria-label="Filter curated facts by domain">
          {FACT_DECK_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className="bs-hb-chip"
              aria-pressed={factDomain === filter.id}
              onClick={() => setFactDomain(filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <ul className="bs-hb-grid">
          {filteredFacts.map((fact) => {
            const cardHref = receiptCardHrefForHandbook(fact.id);
            return (
              <li key={fact.id} id={fact.id} className="bs-hb-card">
                <p className="bs-hb-kicker">{fact.kicker}</p>
                <h3 className="bs-hb-card__title">{fact.headline}</h3>
                <p className="bs-hb-verdict">{fact.body}</p>
                <p className="bs-hb-source">Source: {fact.source}</p>
                <div className="bs-hb-actions">
                  <button
                    type="button"
                    className="bs-hb-action"
                    onClick={() => handleCopy(fact.id, fact.shareText, 'Fact receipt')}
                  >
                    {copiedId === fact.id ? 'Copied fact' : 'Copy fact'}
                  </button>
                  <a
                    href={cardHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bs-hb-action"
                  >
                    Receipt card PNG
                  </a>
                  {fact.entityId ? (
                    <Link
                      href={`/entity/${encodeURIComponent(fact.entityId)}`}
                      prefetch={false}
                      className="bs-hb-action"
                    >
                      Open record
                    </Link>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section id="place-checks" className="bs-hb-section" aria-labelledby="place-checks-heading">
        <div className="bs-hb-section__head">
          <h2 id="place-checks-heading" className="bs-hb-section__title">
            Place checks
          </h2>
          <span className="bs-hb-section__count">{PLACE_CHECKS.length} self-paced prompts</span>
        </div>
        <p className="bs-hb-section__lede">
          Match documented clues to their places. No scores, streaks, or unlocks: pick a choice to
          reveal the historical note and primary source.
        </p>

        <ul className="bs-hb-grid">
          {PLACE_CHECKS.map((item) => {
            const picked = selectedPlaces[item.id];
            const revealed = picked !== undefined;
            const matched = picked === item.answer;
            return (
              <li key={item.id} id={item.id} className="bs-hb-card">
                <p className="bs-hb-kicker">Where did this happen?</p>
                <p className="bs-hb-verdict">{item.clue}</p>
                <div className="bs-hb-choices" role="group" aria-label={`Choices for ${item.id}`}>
                  {item.choices.map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      className="bs-hb-choice"
                      aria-pressed={picked === choice}
                      onClick={() => {
                        setSelectedPlaces((prev) => ({ ...prev, [item.id]: choice }));
                        setAnnouncement(
                          choice === item.answer
                            ? `${choice} matches the record: ${item.answer}.`
                            : `${choice} is not the documented place. The record places this in ${item.answer}.`,
                        );
                      }}
                    >
                      {choice}
                    </button>
                  ))}
                </div>
                {revealed ? (
                  <>
                    <p className="bs-hb-limit">
                      <strong>
                        {matched
                          ? `Matches the record: ${item.answer}.`
                          : `Record: ${item.answer}.`}
                      </strong>{' '}
                      {item.explanation}
                    </p>
                    <p className="bs-hb-source">Source: {item.source}</p>
                    {item.entityId ? (
                      <div className="bs-hb-actions">
                        <Link
                          href={`/entity/${encodeURIComponent(item.entityId)}`}
                          prefetch={false}
                          className="bs-hb-action"
                        >
                          Open archive record
                        </Link>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <p className="bs-hb-source">Select a city above to inspect the cited answer.</p>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
