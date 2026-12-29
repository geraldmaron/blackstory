/**
 * Universal Link / deep-link landing for `/corrections`.
 * Forwards `?target=` (web convention) or `?entityId=` plus validated `?targetType=` to
 * `/corrections/submit` so links from X/Reddit/email preserve the exact target type.
 */
import { Redirect, useLocalSearchParams } from 'expo-router';

import { parseEntityId } from '@/lib/route-params';

const VALID_TARGET_TYPES = new Set(['entity', 'claim', 'source', 'location']);

function parseTargetType(raw: string | string[] | undefined): string | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = value?.trim().toLowerCase();
  return trimmed && VALID_TARGET_TYPES.has(trimmed) ? trimmed : undefined;
}

export default function CorrectionsIndexRedirect() {
  const params = useLocalSearchParams<{
    target?: string | string[];
    entityId?: string | string[];
    targetType?: string | string[];
  }>();
  const entityId = parseEntityId(params.entityId) ?? parseEntityId(params.target);
  const targetType = parseTargetType(params.targetType);

  if (entityId) {
    return (
      <Redirect
        href={{
          pathname: '/corrections/submit',
          params: { entityId, ...(targetType ? { targetType } : {}) },
        }}
      />
    );
  }
  return (
    <Redirect
      href={
        targetType
          ? { pathname: '/corrections/submit', params: { targetType } }
          : '/corrections/submit'
      }
    />
  );
}
