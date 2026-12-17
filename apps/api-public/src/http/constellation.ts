import { createHash } from 'node:crypto';

export interface ConstellationQualifier {
  readonly qualifierType: string;
  readonly property: string;
  readonly startYear?: number;
  readonly endYear?: number;
  readonly datePrecision?: string;
  readonly calendarNote?: string;
}

export interface ConstellationEdge {
  readonly id: string;
  readonly fromEntityId: string;
  readonly toEntityId: string;
  readonly relationshipType: string;
  readonly hop: 1 | 2;
  readonly qualifiers: readonly ConstellationQualifier[];
}

export interface ConstellationNode {
  readonly id: string;
  readonly displayName: string;
  readonly kind: string;
  readonly hop: 0 | 1 | 2;
}

export interface ConstellationResponseV1 {
  readonly entityId: string;
  readonly depth: 1 | 2;
  readonly limit: number;
  readonly releaseWatermark: string;
  readonly etag: string;
  /** Always true: public constellation only projects attested canonical edges (P-02). */
  readonly attestedOnly: true;
  readonly nodes: readonly ConstellationNode[];
  readonly edges: readonly ConstellationEdge[];
}

export interface AttestedEdgeRecord {
  readonly id: string;
  readonly fromEntityId: string;
  readonly toEntityId: string;
  readonly relationshipType: string;
  readonly workflowStatus: string;
  readonly qualifiers?: readonly ConstellationQualifier[];
}

export interface EntityStubNodeRecord {
  readonly id: string;
  readonly displayName: string;
  readonly kind: string;
}

export const MAX_CONSTELLATION_LIMIT = 50;
export const DEFAULT_CONSTELLATION_LIMIT = 25;

export function clampConstellationParams(input: {
  readonly depth?: number;
  readonly limit?: number;
}): { readonly depth: 1 | 2; readonly limit: number } {
  const depth: 1 | 2 = input.depth === 1 ? 1 : 2;
  const rawLimit = input.limit ?? DEFAULT_CONSTELLATION_LIMIT;
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(MAX_CONSTELLATION_LIMIT, Math.floor(rawLimit)))
    : DEFAULT_CONSTELLATION_LIMIT;
  return { depth, limit };
}

/**
 * Build a bounded 1- or 2-hop constellation response strictly from accepted canonical edges.
 * Never hydrates `research.relationship_hypotheses` (P-02) and keys its ETag on `releaseWatermark`
 * so in-place corrections invalidate immediately without bloating `entities.json`.
 */
export function buildConstellationResponse(input: {
  readonly entityId: string;
  readonly releaseWatermark: string;
  readonly depth?: number;
  readonly limit?: number;
  readonly edges: readonly AttestedEdgeRecord[];
  readonly nodesById: ReadonlyMap<string, EntityStubNodeRecord>;
}): ConstellationResponseV1 {
  const { depth, limit } = clampConstellationParams({
    ...(input.depth !== undefined ? { depth: input.depth } : {}),
    ...(input.limit !== undefined ? { limit: input.limit } : {}),
  });

  const accepted = input.edges.filter((edge) => edge.workflowStatus === 'accepted');
  const selectedEdges: ConstellationEdge[] = [];
  const seenEdgeIds = new Set<string>();
  const hop1Ids = new Set<string>();

  for (const edge of accepted) {
    if (selectedEdges.length >= limit) break;
    if (edge.fromEntityId !== input.entityId && edge.toEntityId !== input.entityId) continue;
    if (seenEdgeIds.has(edge.id)) continue;
    seenEdgeIds.add(edge.id);
    const other = edge.fromEntityId === input.entityId ? edge.toEntityId : edge.fromEntityId;
    hop1Ids.add(other);
    selectedEdges.push({
      id: edge.id,
      fromEntityId: edge.fromEntityId,
      toEntityId: edge.toEntityId,
      relationshipType: edge.relationshipType,
      hop: 1,
      qualifiers: edge.qualifiers ?? [],
    });
  }

  if (depth === 2 && selectedEdges.length < limit) {
    for (const edge of accepted) {
      if (selectedEdges.length >= limit) break;
      if (seenEdgeIds.has(edge.id)) continue;
      if (!hop1Ids.has(edge.fromEntityId) && !hop1Ids.has(edge.toEntityId)) continue;
      seenEdgeIds.add(edge.id);
      selectedEdges.push({
        id: edge.id,
        fromEntityId: edge.fromEntityId,
        toEntityId: edge.toEntityId,
        relationshipType: edge.relationshipType,
        hop: 2,
        qualifiers: edge.qualifiers ?? [],
      });
    }
  }

  const nodeIds = new Map<string, 0 | 1 | 2>([[input.entityId, 0]]);
  for (const edge of selectedEdges) {
    for (const id of [edge.fromEntityId, edge.toEntityId]) {
      const existing = nodeIds.get(id);
      const nextHop: 0 | 1 | 2 = id === input.entityId ? 0 : hop1Ids.has(id) ? 1 : 2;
      if (existing === undefined || nextHop < existing) nodeIds.set(id, nextHop);
    }
  }

  const nodes: ConstellationNode[] = [];
  for (const [id, hop] of nodeIds.entries()) {
    const meta = input.nodesById.get(id);
    if (!meta) continue;
    nodes.push({ id: meta.id, displayName: meta.displayName, kind: meta.kind, hop });
  }

  const etag = `"${createHash('sha256')
    .update(
      JSON.stringify({
        entityId: input.entityId,
        releaseWatermark: input.releaseWatermark,
        depth,
        limit,
        edges: selectedEdges.map((e) => e.id),
      }),
    )
    .digest('hex')
    .slice(0, 24)}"`;

  return {
    entityId: input.entityId,
    depth,
    limit,
    releaseWatermark: input.releaseWatermark,
    etag,
    attestedOnly: true,
    nodes,
    edges: selectedEdges,
  };
}
