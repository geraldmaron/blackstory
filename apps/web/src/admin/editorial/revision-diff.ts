/** Pure structured diff between two saved StoryDraft revisions for visual editorial review. */
import type { StoryBodyBlockDoc, StoryDraft } from '@repo/schemas';
import { storyInlinePlainText } from '@repo/schemas/story-inline';

export type RevisionFieldChange = {
  readonly field: string;
  readonly label: string;
  readonly before: string;
  readonly after: string;
};

export type BlockDiffEntry =
  | {
      readonly kind: 'unchanged';
      readonly block: StoryBodyBlockDoc;
      readonly beforeIndex: number;
      readonly afterIndex: number;
    }
  | { readonly kind: 'added'; readonly block: StoryBodyBlockDoc; readonly afterIndex: number }
  | { readonly kind: 'removed'; readonly block: StoryBodyBlockDoc; readonly beforeIndex: number }
  | {
      readonly kind: 'modified';
      readonly before: StoryBodyBlockDoc;
      readonly after: StoryBodyBlockDoc;
      readonly beforeIndex: number;
      readonly afterIndex: number;
    };

export type StoryRevisionDiff = {
  readonly fieldChanges: readonly RevisionFieldChange[];
  readonly blockChanges: readonly BlockDiffEntry[];
  readonly summary: {
    readonly addedBlocks: number;
    readonly removedBlocks: number;
    readonly modifiedBlocks: number;
    readonly unchangedBlocks: number;
  };
};

export function summarizeBlockForDiff(block: StoryBodyBlockDoc): string {
  switch (block.type) {
    case 'heading':
      return `H${block.level}: ${block.text}`;
    case 'paragraph':
      return storyInlinePlainText(block.text);
    case 'pullquote':
      return `"${storyInlinePlainText(block.text)}"${block.attribution ? ` - ${block.attribution}` : ''}`;
    case 'callout':
      return `${block.title ? `${block.title}: ` : ''}${storyInlinePlainText(block.text)} [${block.tone}]`;
    case 'list':
      return block.items.map((item) => `- ${storyInlinePlainText(item)}`).join('\n');
    case 'image':
      return `[Image] ${block.image.alt || block.image.url}${block.caption ? ` (${storyInlinePlainText(block.caption)})` : ''}`;
    case 'gallery':
      return `[Gallery ${block.columns} col, ${block.items.length} images]${block.caption ? ` ${storyInlinePlainText(block.caption)}` : ''}`;
    case 'mediaText':
      return `[Media + text (${block.position})] ${block.heading ? `${block.heading}: ` : ''}${storyInlinePlainText(block.text)}`;
    case 'audio':
      return `[Audio] ${block.title}${block.speaker ? ` (${block.speaker})` : ''}`;
    case 'table':
      return `[Table: ${block.caption || 'Untitled'}] (${block.rows.length} rows)`;
    case 'video':
      return `[Video] ${block.title || `${block.provider}:${block.videoId}`}`;
    case 'mapInset':
      return `[Map] ${block.label || block.entityId}`;
    case 'figure':
      return `[Figure] ${block.caption || block.packetId}`;
    case 'stat':
      return `[Stat] ${block.packetId} / ${block.refId}`;
    case 'primaryDocument':
      return `[Primary document] ${block.packetId} / ${block.refId}`;
    case 'timeline':
      return `[Timeline] ${block.packetId}`;
    case 'dispute':
      return `[Dispute: ${block.label}] ${block.sideA.sourceLabel} vs ${block.sideB.sourceLabel}`;
    case 'divider':
      return '--- Section break ---';
  }
}

function stableJson(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function blockKey(block: StoryBodyBlockDoc): string {
  return stableJson(block);
}

function blockIdentityMatch(a: StoryBodyBlockDoc, b: StoryBodyBlockDoc): boolean {
  if (a.type !== b.type) return false;
  if ('packetId' in a && 'packetId' in b && a.packetId && a.packetId === b.packetId) return true;
  if (a.type === 'mapInset' && b.type === 'mapInset' && a.entityId && a.entityId === b.entityId)
    return true;
  if (a.type === 'heading' && b.type === 'heading' && a.level === b.level) return true;
  if (a.type === 'paragraph' && b.type === 'paragraph') {
    const wa = new Set(
      a.text
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 3),
    );
    const wb = new Set(
      b.text
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 3),
    );
    if (wa.size === 0 || wb.size === 0) return false;
    let overlap = 0;
    for (const w of wa) if (wb.has(w)) overlap += 1;
    return overlap / Math.max(wa.size, wb.size) >= 0.45;
  }
  return true;
}

export function diffStoryRevisions(before: StoryDraft, after: StoryDraft): StoryRevisionDiff {
  const fields: readonly [keyof StoryDraft, string, (v: unknown) => string][] = [
    ['title', 'Title', (v) => String(v ?? '')],
    ['summary', 'Summary', (v) => String(v ?? '')],
    ['slug', 'URL slug', (v) => String(v ?? '')],
    [
      'layout',
      'Layout template',
      (v) => String(v ?? (after.format === 'entry' ? 'entry' : 'chapter')),
    ],
    ['format', 'Story contract format', (v) => String(v ?? 'chapter')],
    ['layoutConfig', 'Layout options', (v) => (v ? JSON.stringify(v) : 'Default')],
    ['eraLabel', 'Period / dates', (v) => String(v ?? '')],
    ['placeLabel', 'Place', (v) => String(v ?? '')],
    ['themeId', 'Theme', (v) => String(v ?? 'None')],
    ['tags', 'Tags', (v) => (Array.isArray(v) ? v.join(', ') : '')],
    [
      'contributors',
      'Contributors',
      (v) =>
        Array.isArray(v)
          ? v
              .map((c: { name: string; roles: string[] }) => `${c.name} (${c.roles.join(', ')})`)
              .join('; ')
          : '',
    ],
    [
      'heroImage',
      'Cover image',
      (v) => {
        if (!v || typeof v !== 'object') return 'None';
        const img = v as { url?: string; alt?: string };
        return img.alt ? `${img.alt} (${img.url ?? ''})` : String(img.url ?? '');
      },
    ],
    [
      'references',
      'References',
      (v) =>
        Array.isArray(v)
          ? v.map((r: { id: string; label: string }) => `[${r.id}] ${r.label}`).join('\n')
          : '',
    ],
    ['relatedEntityIds', 'Linked archive records', (v) => (Array.isArray(v) ? v.join(', ') : '')],
  ];

  const fieldChanges: RevisionFieldChange[] = [];
  for (const [key, label, format] of fields) {
    const rawA = before[key];
    const rawB = after[key];
    if (stableJson(rawA) !== stableJson(rawB)) {
      fieldChanges.push({ field: String(key), label, before: format(rawA), after: format(rawB) });
    }
  }

  // Exact LCS over body blocks to align untouched blocks reliably.
  const n = before.body.length;
  const m = after.body.length;
  const beforeKeys = before.body.map(blockKey);
  const afterKeys = after.body.map(blockKey);
  const lcs: number[][] = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      lcs[i]![j] =
        beforeKeys[i] === afterKeys[j]
          ? (lcs[i + 1]![j + 1] ?? 0) + 1
          : Math.max(lcs[i + 1]![j] ?? 0, lcs[i]![j + 1] ?? 0);
    }
  }

  const rawOps: BlockDiffEntry[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (beforeKeys[i] === afterKeys[j]) {
      rawOps.push({ kind: 'unchanged', block: after.body[j]!, beforeIndex: i, afterIndex: j });
      i += 1;
      j += 1;
    } else if ((lcs[i + 1]![j] ?? 0) >= (lcs[i]![j + 1] ?? 0)) {
      rawOps.push({ kind: 'removed', block: before.body[i]!, beforeIndex: i });
      i += 1;
    } else {
      rawOps.push({ kind: 'added', block: after.body[j]!, afterIndex: j });
      j += 1;
    }
  }
  while (i < n) {
    rawOps.push({ kind: 'removed', block: before.body[i]!, beforeIndex: i });
    i += 1;
  }
  while (j < m) {
    rawOps.push({ kind: 'added', block: after.body[j]!, afterIndex: j });
    j += 1;
  }

  // Process non-matching gaps between unchanged anchors so modified blocks pair reliably.
  const blockChanges: BlockDiffEntry[] = [];
  let gapStart = 0;
  const flushGap = (
    removed: { block: StoryBodyBlockDoc; beforeIndex: number }[],
    added: { block: StoryBodyBlockDoc; afterIndex: number }[],
  ) => {
    const usedAdded = new Set<number>();
    const paired: { rIdx: number; aIdx: number }[] = [];
    for (let rIdx = 0; rIdx < removed.length; rIdx += 1) {
      const rem = removed[rIdx]!;
      const aIdx = added.findIndex(
        (add, idx) => !usedAdded.has(idx) && blockIdentityMatch(rem.block, add.block),
      );
      if (aIdx >= 0) {
        usedAdded.add(aIdx);
        paired.push({ rIdx, aIdx });
      }
    }
    const pairByR = new Map(paired.map((p) => [p.rIdx, p.aIdx]));
    let nextAdded = 0;
    for (let rIdx = 0; rIdx < removed.length; rIdx += 1) {
      const pairedAdded = pairByR.get(rIdx);
      if (pairedAdded !== undefined) {
        while (nextAdded < pairedAdded) {
          if (!usedAdded.has(nextAdded)) {
            blockChanges.push({
              kind: 'added',
              block: added[nextAdded]!.block,
              afterIndex: added[nextAdded]!.afterIndex,
            });
          }
          nextAdded += 1;
        }
        blockChanges.push({
          kind: 'modified',
          before: removed[rIdx]!.block,
          after: added[pairedAdded]!.block,
          beforeIndex: removed[rIdx]!.beforeIndex,
          afterIndex: added[pairedAdded]!.afterIndex,
        });
        if (nextAdded === pairedAdded) nextAdded += 1;
      } else {
        blockChanges.push({
          kind: 'removed',
          block: removed[rIdx]!.block,
          beforeIndex: removed[rIdx]!.beforeIndex,
        });
      }
    }
    for (let aIdx = 0; aIdx < added.length; aIdx += 1) {
      if (!usedAdded.has(aIdx) && aIdx >= nextAdded) {
        blockChanges.push({
          kind: 'added',
          block: added[aIdx]!.block,
          afterIndex: added[aIdx]!.afterIndex,
        });
      }
    }
    for (let aIdx = 0; aIdx < nextAdded; aIdx += 1) {
      // already emitted above if unused
      void aIdx;
    }
  };
  while (gapStart < rawOps.length) {
    const cur = rawOps[gapStart]!;
    if (cur.kind === 'unchanged') {
      blockChanges.push(cur);
      gapStart += 1;
      continue;
    }
    const removed: { block: StoryBodyBlockDoc; beforeIndex: number }[] = [];
    const added: { block: StoryBodyBlockDoc; afterIndex: number }[] = [];
    while (gapStart < rawOps.length && rawOps[gapStart]!.kind !== 'unchanged') {
      const op = rawOps[gapStart]!;
      if (op.kind === 'removed') removed.push({ block: op.block, beforeIndex: op.beforeIndex });
      else if (op.kind === 'added') added.push({ block: op.block, afterIndex: op.afterIndex });
      gapStart += 1;
    }
    flushGap(removed, added);
  }

  let addedBlocks = 0;
  let removedBlocks = 0;
  let modifiedBlocks = 0;
  let unchangedBlocks = 0;
  for (const entry of blockChanges) {
    if (entry.kind === 'added') addedBlocks += 1;
    else if (entry.kind === 'removed') removedBlocks += 1;
    else if (entry.kind === 'modified') modifiedBlocks += 1;
    else unchangedBlocks += 1;
  }

  return {
    fieldChanges,
    blockChanges,
    summary: { addedBlocks, removedBlocks, modifiedBlocks, unchangedBlocks },
  };
}
