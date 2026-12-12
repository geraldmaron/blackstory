import React from 'react';
import { joinList } from './archive-opening';

void React;

/** The opening under the unfiltered Archive's count. `rest` is null when places are not largest. */
export function ArchiveOpening({ rest }: { readonly rest: readonly string[] | null }) {
  return (
    <div className="ds-opening">
      {rest ? (
        <p className="ds-opening__lede">
          Most of what’s here is places, some as small as one church or one house on a named street.
          {rest.length > 0 ? ` The rest are ${joinList(rest)}.` : ''}
        </p>
      ) : null}
      <p>
        Every record sits where its sources put it and says how exact that spot is, so a record
        known only to a county is not drawn on a street corner. Each one has its own page with what
        happened, what else it’s tied to, and the source for each line.
      </p>
    </div>
  );
}
