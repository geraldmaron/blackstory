/**
 * `/explore` is retired into the Archive's map view. The proxy answers `/explore` (with its
 * filters preserved) with a permanent 308; this fallback keeps direct hits permanent too.
 * `/explore/api` is unchanged.
 */
import { permanentRedirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function ExplorePage() {
  permanentRedirect('/archive#map');
}
