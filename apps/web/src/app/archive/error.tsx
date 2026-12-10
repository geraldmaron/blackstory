'use client';

import { RouteError } from '../../components/page/RouteError';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      title="The archive did not load"
      back={{ href: '/', label: 'Back to the front page' }}
    >
      The records are kept, only this page failed to read them.
    </RouteError>
  );
}
