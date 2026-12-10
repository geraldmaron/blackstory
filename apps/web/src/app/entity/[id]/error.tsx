'use client';

import { RouteError } from '../../../components/page/RouteError';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      title="This record did not load"
      back={{ href: '/archive', label: 'Back to the archive' }}
    >
      The record is kept, only this page failed to read it.
    </RouteError>
  );
}
