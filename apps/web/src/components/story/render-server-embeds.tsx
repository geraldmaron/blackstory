/** Server-side embed bridge so `StoryBody` itself remains client-safe for instant studio Live Preview. */
import React from 'react';
import { MapInsetMoment } from '../theme-spine/MapInsetMoment';
import type { HydratedStoryMapInset } from '../../lib/stories/hydrate';

void React;

export function renderServerMapInset(block: HydratedStoryMapInset, quiet: boolean) {
  return (
    <MapInsetMoment
      entityId={block.entityId}
      label={block.label}
      lat={block.lat}
      lng={block.lng}
      precision={block.precision}
      still={quiet}
      caption={false}
    />
  );
}
