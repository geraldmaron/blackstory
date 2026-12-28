/**
 * Universal Link / deep-link landing for `/corrections`.
 * Forwards `?target=` (web convention) or `?entityId=` to `/corrections/submit` so links from
 * X/Reddit/email land cleanly on the native hand-off sheet instead of `+not-found`.
 */
import { Redirect, useLocalSearchParams } from 'expo-router';

import { parseEntityId } from '@/lib/route-params';

export default function CorrectionsIndexRedirect() {
  const params = useLocalSearchParams<{
    target?: string | string[];
    entityId?: string | string[];
  }>();
  const entityId = parseEntityId(params.entityId) ?? parseEntityId(params.target);

  if (entityId) {
    return <Redirect href={{ pathname: '/corrections/submit', params: { entityId } }} />;
  }
  return <Redirect href="/corrections/submit" />;
}
