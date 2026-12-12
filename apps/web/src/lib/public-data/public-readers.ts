/**
 * Postgres-only public projection facade. Release JSON artifacts remain a read-through cache,
 * but canonical live reads always come from `published.*`.
 */
import * as postgresReaders from './postgres-readers';

export { shouldUseLivePublicProjections } from './live-policy';
export {
  parseActiveRelease,
  parseEntityProjection,
  parseSearchProjection as parseSearchIndexDoc,
} from './projection-contracts';

export const fetchActiveRelease = postgresReaders.fetchActiveRelease;
export const fetchPublicEntityProjection = postgresReaders.fetchPublicEntityProjection;
export const listPublicEntityProjections = postgresReaders.listPublicEntityProjections;
export const fetchPublicEntityProjectionsByIds = postgresReaders.fetchPublicEntityProjectionsByIds;
export const fetchPublicEntityNeighborProjectionsByIds =
  postgresReaders.fetchPublicEntityNeighborProjectionsByIds;
export const listPublicEntityPhotoProjections = postgresReaders.listPublicEntityPhotoProjections;
export const fetchPublicEntityRedirect = postgresReaders.fetchPublicEntityRedirect;
export const listPublicSearchIndexDocs = postgresReaders.listPublicSearchIndexDocs;
export const listPublicLegalSnapshots = postgresReaders.listPublicLegalSnapshots;
export const fetchMaterializedSnapshot = postgresReaders.fetchMaterializedSnapshot;
export const listNewestPublicEntityAdditions = postgresReaders.listNewestPublicEntityAdditions;
export type { PublicEntityAddition } from './postgres-readers';
