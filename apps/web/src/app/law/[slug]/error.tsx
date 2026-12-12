'use client';

import { RouteError } from '../../../components/page/RouteError';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      title="This entry did not load"
      back={{ href: '/law', label: 'Back to law' }}
    >
      The law and its history are kept, only this page failed to read them.
    </RouteError>
  );
}
