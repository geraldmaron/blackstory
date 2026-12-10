'use client';

import { RouteError } from '../../../components/page/RouteError';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      title="This story did not load"
      back={{ href: '/stories', label: 'Back to stories' }}
    >
      The chapter is kept, only this page failed to read it.
    </RouteError>
  );
}
