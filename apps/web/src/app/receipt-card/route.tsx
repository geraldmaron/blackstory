/**
 * `GET /receipt-card`: flat-matte, typographic 1200x630 Archival Receipt PNG cards.
 *
 * Strictly honors PROTECTED-EXPERIENCES.md (P-01..P-06):
 * - Hard-excludes `/memorial`, `type=memorial`, all 54 `MEMORIAL_ENTITY_LINKS` entity IDs, and
 *   `lynching_*` IDs (HTTP 403, `Cache-Control: private, no-store`).
 * - Flat matte brand palette only: zero shadows, zero gradients, zero blur, square corners.
 * - Zero remote photos (eliminates SSRF, timeouts, and rights leaks).
 * - Official lockup raster artwork loaded from `public/brand/` with exact 16:9 aspect ratio.
 * - Publicly accessible without an account (P-05).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { ImageResponse } from 'next/og';
import { NextResponse } from 'next/server';

void React;
import { loadInventionRecord } from '../invention/invention-record';
import { loadPlaceRecord } from '../place/place-record';
import { buildLawDetailViewModel, canonicalEntityIdOf } from '../law/law-view-model';
import { jurisdictionLabel } from '../law/LawBrowseSections';
import { buildBooksDetailViewModel } from '../books/books-view-model';
import { resolveMapTone } from '../../lib/map-experience/kind-encoding';
import { isExtraQuietHarmText } from '../../lib/receipt-card/receipt-card-model';
import { isQuietRecord } from '../entity/[id]/adapters';
import { resolvePublicEntityView } from '../../lib/public-data/source';
import { loadLegalCatalog } from '../../lib/legal/public-source';
import { loadBannedBooksListing } from '../../lib/banned-books/public-source';
import {
  RECEIPT_CARD_MEMORIAL_ERROR,
  buildBookReceiptCard,
  buildEntityReceiptCard,
  buildHandbookCheckReceiptCard,
  buildHandbookFactReceiptCard,
  buildLawReceiptCard,
  findHandbookReceiptEntry,
  isMemorialEntityId,
  parseReceiptCardRequest,
  type ReceiptCardData,
  type ReceiptCardTheme,
} from '../../lib/receipt-card/receipt-card-model';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const IMAGE_WIDTH = 1200;
const IMAGE_HEIGHT = 630;
const CACHE_OK = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';
const CACHE_ERR = 'private, no-store';

let cachedFont: ArrayBuffer | null | undefined;
const cachedLockups: Partial<Record<ReceiptCardTheme, string | null>> = {};

function readFirstExisting(relativeCandidates: readonly string[]): Buffer | null {
  for (const rel of relativeCandidates) {
    try {
      return readFileSync(join(process.cwd(), rel));
    } catch {
      continue;
    }
  }
  return null;
}

function loadOutfitFont(): ArrayBuffer | null {
  if (cachedFont !== undefined) return cachedFont;
  const buf = readFirstExisting([
    '../../brand/fonts/Outfit-Regular.ttf',
    'brand/fonts/Outfit-Regular.ttf',
  ]);
  const font = buf ? new Uint8Array(buf).buffer : null;
  cachedFont = font;
  return font;
}

function loadLockupDataUri(theme: ReceiptCardTheme): string | null {
  if (cachedLockups[theme] !== undefined) return cachedLockups[theme] ?? null;
  const file = theme === 'dark' ? 'lockup-dark.png' : 'lockup-light.png';
  const buf = readFirstExisting([`public/brand/${file}`, `apps/web/public/brand/${file}`]);
  const uri = buf ? `data:image/png;base64,${buf.toString('base64')}` : null;
  cachedLockups[theme] = uri;
  return uri;
}

function jsonError(status: 400 | 403 | 404 | 500, message: string): NextResponse {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        'Cache-Control': CACHE_ERR,
        'X-Content-Type-Options': 'nosniff',
      },
    },
  );
}

function paletteFor(theme: ReceiptCardTheme, quiet: boolean) {
  if (theme === 'dark') {
    return {
      canvas: '#0C0C0C',
      plate: '#151210',
      ink: '#F7F3EE',
      muted: '#C9C1B6',
      rule: '#3B342E',
      accentText: quiet ? '#C9C1B6' : '#E9BF85',
      bar: quiet ? '#5E564D' : '#D68149',
      badgeBorder: quiet ? '#5E564D' : '#E9BF85',
    };
  }
  return {
    canvas: '#F7F3EE',
    plate: '#FBF8F3',
    ink: '#0C0C0C',
    muted: '#4E4740',
    rule: '#D7CFC2',
    accentText: quiet ? '#4E4740' : '#8E4F2A',
    bar: quiet ? '#4E4740' : '#8E4F2A',
    badgeBorder: quiet ? '#4E4740' : '#8E4F2A',
  };
}

function ReceiptCardSurface({
  card,
  lockupUri,
}: {
  readonly card: ReceiptCardData;
  readonly lockupUri: string | null;
}) {
  const colors = paletteFor(card.theme, card.quiet);
  const titleSize =
    card.title.length > 150
      ? 24
      : card.title.length > 115
        ? 28
        : card.title.length > 80
          ? 32
          : card.title.length > 48
            ? 38
            : 46;
  const excerptSize = card.excerpt.length > 260 ? 17 : card.excerpt.length > 180 ? 19 : 21;
  const limitSize = (card.limitLine?.length ?? 0) > 240 ? 13 : 14;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: colors.canvas,
        color: colors.ink,
        fontFamily: 'Outfit, sans-serif',
        fontWeight: 400,
        padding: 28,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          backgroundColor: colors.plate,
          border: `1px solid ${colors.rule}`,
          borderTop: `6px solid ${colors.bar}`,
          padding: '22px 34px 24px 34px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            gap: 20,
            paddingBottom: 12,
            borderBottom: `1px solid ${colors.rule}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', minWidth: 0, maxWidth: 880 }}>
            <span
              style={{
                fontSize: 14,
                letterSpacing: '0.13em',
                color: colors.accentText,
              }}
            >
              {card.kicker}
            </span>
          </div>
          {lockupUri ? (
            // eslint-disable-next-line @next/next/no-img-element -- Satori ImageResponse renders static base64 data URI directly.
            <img
              src={lockupUri}
              width={124}
              height={70}
              alt="BlackStory"
              style={{ objectFit: 'contain', flexShrink: 0 }}
            />
          ) : (
            <span
              style={{
                fontSize: 15,
                letterSpacing: '0.08em',
                color: colors.ink,
                flexShrink: 0,
              }}
            >
              BLACKSTORY
            </span>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            paddingTop: 12,
            paddingBottom: 12,
            flexGrow: 1,
            justifyContent: 'center',
          }}
        >
          {card.verdictLabel ? (
            <div style={{ display: 'flex' }}>
              <span
                style={{
                  fontSize: 13,
                  letterSpacing: '0.12em',
                  color: colors.accentText,
                  border: `1px solid ${colors.badgeBorder}`,
                  padding: '5px 10px',
                }}
              >
                {card.verdictLabel}
              </span>
            </div>
          ) : null}

          <div
            style={{
              fontSize: titleSize,
              lineHeight: 1.14,
              letterSpacing: '-0.02em',
              color: colors.ink,
              fontWeight: 400,
            }}
          >
            {card.title}
          </div>

          <div
            style={{
              fontSize: excerptSize,
              lineHeight: 1.38,
              color: colors.muted,
              fontWeight: 400,
            }}
          >
            {card.excerpt}
          </div>

          {card.limitLine ? (
            <div
              style={{
                fontSize: limitSize,
                lineHeight: 1.36,
                color: colors.muted,
                borderLeft: `2px solid ${colors.rule}`,
                paddingLeft: 12,
              }}
            >
              {card.limitLine}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            paddingTop: 12,
            borderTop: `1px solid ${colors.rule}`,
          }}
        >
          <div style={{ display: 'flex', fontSize: 13, color: colors.muted }}>
            SOURCE: {card.sourceLine}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 13,
              color: colors.accentText,
              letterSpacing: '0.02em',
            }}
          >
            <span>{card.canonicalLabel}</span>
            <span style={{ color: colors.muted }}>
              Archival Receipt · History, pinned to place.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const parsed = parseReceiptCardRequest(url.searchParams);
  if (!parsed.ok) {
    return jsonError(parsed.status, parsed.error);
  }

  const { target, theme } = parsed;
  let card: ReceiptCardData | null = null;

  try {
    if (target.type === 'handbook') {
      const entry = findHandbookReceiptEntry(target.id);
      if (!entry) return jsonError(404, 'Handbook receipt entry not found.');
      card =
        entry.kind === 'check'
          ? buildHandbookCheckReceiptCard(entry.item, theme)
          : buildHandbookFactReceiptCard(entry.item, theme);
    } else if (target.type === 'entity' || target.type === 'place' || target.type === 'invention') {
      const entity =
        target.type === 'entity'
          ? (await resolvePublicEntityView(target.id)).data
          : target.type === 'place'
            ? await loadPlaceRecord(target.slug)
            : await loadInventionRecord(target.slug);
      if (!entity) return jsonError(404, 'Archive record not found.');
      if (isMemorialEntityId(entity.id)) {
        return jsonError(403, RECEIPT_CARD_MEMORIAL_ERROR);
      }
      const canonicalPath =
        target.type === 'place'
          ? String(entity.kind) === 'invention'
            ? `/invention/${target.slug}`
            : `/place/${target.slug}`
          : target.type === 'invention'
            ? String(entity.kind) === 'invention'
              ? `/invention/${target.slug}`
              : `/place/${target.slug}`
            : `/entity/${entity.id}`;
      const derivedTone = resolveMapTone({
        topicTags: [...(entity.topicIds ?? []), ...(entity.topicTags ?? [])],
        displayName: entity.displayName,
      });
      const claimsText = (entity.claims ?? []).map((claim) => claim.object).join(' ');
      const redactSummary =
        Boolean(entity.sensitivity) ||
        derivedTone === 'massacre' ||
        derivedTone === 'plantation' ||
        isExtraQuietHarmText(`${entity.displayName} ${entity.summary ?? ''} ${claimsText}`);
      card = buildEntityReceiptCard({
        id: entity.id,
        displayName: entity.displayName,
        kind: String(entity.kind),
        summary: entity.summary,
        ...(entity.jurisdictionLabel ? { place: entity.jurisdictionLabel } : {}),
        ...((entity.era ?? entity.eraBuckets?.[0])
          ? { era: entity.era ?? entity.eraBuckets?.[0] }
          : {}),
        sourceCount: entity.claims?.length ?? 0,
        canonicalPath,
        quiet: isQuietRecord(entity),
        redactSummary,
        theme,
      });
    } else if (target.type === 'law') {
      const view = buildLawDetailViewModel(target.slug, await loadLegalCatalog());
      if (view.kind !== 'ok') return jsonError(404, 'Law record not found.');
      const canonicalId = canonicalEntityIdOf(view.snapshot);
      if (isMemorialEntityId(canonicalId)) {
        return jsonError(403, RECEIPT_CARD_MEMORIAL_ERROR);
      }
      card = buildLawReceiptCard({
        slug: view.snapshot.slug,
        title: view.snapshot.title,
        jurisdiction: jurisdictionLabel(view.snapshot.jurisdictionId),
        ...(view.snapshot.effectiveYear ? { effectiveYear: view.snapshot.effectiveYear } : {}),
        summary: view.explainer?.whatItSays ?? view.snapshot.citation.canonicalCitation,
        citation: view.snapshot.citation.canonicalCitation,
        sourceCount: view.explainer?.primarySources.length ?? 1,
        theme,
      });
    } else if (target.type === 'book') {
      const snapshot = await loadBannedBooksListing();
      const view = buildBooksDetailViewModel(snapshot, target.slug);
      if (view.kind !== 'ok') return jsonError(404, 'Book record not found.');
      if (isMemorialEntityId(view.book.canonicalEntityId)) {
        return jsonError(403, RECEIPT_CARD_MEMORIAL_ERROR);
      }
      card = buildBookReceiptCard({
        slug: view.book.slug,
        title: view.book.title,
        authors: view.book.authors.map((a) => a.name).join(', '),
        description: view.book.description,
        stateCount: view.states.length,
        citationCount: view.book.citations.length,
        theme,
      });
    }
  } catch {
    return jsonError(500, 'Unable to render archival receipt card.');
  }

  if (!card) return jsonError(404, 'Receipt card not found.');

  const fontData = loadOutfitFont();
  const lockupUri = loadLockupDataUri(theme);

  const response = new ImageResponse(<ReceiptCardSurface card={card} lockupUri={lockupUri} />, {
    width: IMAGE_WIDTH,
    height: IMAGE_HEIGHT,
    ...(fontData
      ? {
          fonts: [
            {
              name: 'Outfit',
              data: fontData,
              weight: 400,
              style: 'normal' as const,
            },
          ],
        }
      : {}),
    headers: {
      'Cache-Control': CACHE_OK,
      'Content-Disposition': `inline; filename="${card.filename}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    },
  });

  return response;
}
