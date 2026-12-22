'use client';
import { createContext, useContext } from 'react';
import type { ThemeImpactPacketView } from '@repo/domain';
import type { StoryReferenceDoc } from '@repo/schemas';
import type { TagListing } from '../tags-store';
import type { RecordMeta } from '../studio/tag-suggestions';

export type RegistryFigureListing = {
  readonly id: string;
  readonly name: string;
  readonly hasPortrait: boolean;
};

export type StudioNodeContextValue = {
  readonly storyId: string;
  readonly references: readonly StoryReferenceDoc[];
  readonly packets: readonly ThemeImpactPacketView[];
  readonly figures: readonly RegistryFigureListing[];
  readonly availableTags: readonly TagListing[];
  readonly recordMeta: Readonly<Record<string, RecordMeta>>;
  readonly defaultCredit: string;
  readonly defaultRights: 'public_domain' | 'licensed' | 'fair_use';
  readonly pendingFiles: Readonly<Record<number, File>>;
  readonly clearPendingFile: (index: number) => void;
  readonly onLinkEntity?: (entityId: string, label?: string) => void;
  readonly onEditInInspector?: (index: number) => void;
};

const StudioNodeContext = createContext<StudioNodeContextValue>({
  storyId: '',
  references: [],
  packets: [],
  figures: [],
  availableTags: [],
  recordMeta: {},
  defaultCredit: '',
  defaultRights: 'public_domain',
  pendingFiles: {},
  clearPendingFile: () => {},
});

export const StudioNodeProvider = StudioNodeContext.Provider;

export function useStudioNodeContext(): StudioNodeContextValue {
  return useContext(StudioNodeContext);
}
