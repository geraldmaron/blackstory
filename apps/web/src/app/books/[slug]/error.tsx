'use client';

import { RouteError } from '../../../components/page/RouteError';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      title="This book did not load"
      back={{ href: '/books', label: 'Back to banned books' }}
    >
      The title and its report are kept, only this page failed to read them.
    </RouteError>
  );
}
