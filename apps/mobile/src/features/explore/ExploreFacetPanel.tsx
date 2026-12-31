/**
 * Collapsible flat-matte facet filter drawer rendered inside PocketExploreScreen's bottom sheet.
 *
 * Keeps reading-surface discipline: solid canvas/surface grounds, hairline borders, no shadows or
 * glass. Server-filterable facets (`kind`, `era`, `status`, `state`) drive real `/v1/search`
 * requests; the remaining three facets returned by `/v1/search` (`theme`, `recordMaturity`,
 * `researchCoverage`) are rendered strictly as read-only breakdown counts (never fake no-op
 * filter chips).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BROWSE_CATEGORIES, labelForEntityKind, type SearchFacetCountsV1 } from '@/features/search';
import { MIN_TOUCH_TARGET, Text, radius, space, useThemeColors } from '@/ui';

import type { ExploreFeature } from './explore-feature';

export type ExploreFacetPanelProps = {
  readonly allFeatures: readonly ExploreFeature[];
  readonly serverFacets?: SearchFacetCountsV1;
  readonly selectedKind?: string;
  readonly selectedEra?: string;
  readonly selectedStatus?: string;
  readonly selectedState?: string;
  readonly onSelectKind: (kind: string | undefined) => void;
  readonly onSelectEra: (era: string | undefined) => void;
  readonly onSelectStatus: (status: string | undefined) => void;
  readonly onSelectState: (state: string | undefined) => void;
  readonly onResetAll: () => void;
  readonly onClose: () => void;
};

type CountEntry = readonly [string, number];

function sortEntries(
  record: Readonly<Record<string, number>> | undefined,
  mode: 'count' | 'era' = 'count',
  limit = 16,
): readonly CountEntry[] {
  if (!record) return [];
  const entries = Object.entries(record).filter(([key, count]) => key.length > 0 && count > 0);
  if (mode === 'era') {
    entries.sort((a, b) => a[0].localeCompare(b[0]));
  } else {
    entries.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }
  return entries.slice(0, limit);
}

function humanizeFacetValue(raw: string): string {
  return raw
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function buildLocalFacetCounts(features: readonly ExploreFeature[]): SearchFacetCountsV1 {
  const kind: Record<string, number> = {};
  const status: Record<string, number> = {};
  const era: Record<string, number> = {};
  const theme: Record<string, number> = {};
  const state: Record<string, number> = {};

  for (const feature of features) {
    kind[feature.kind] = (kind[feature.kind] ?? 0) + 1;
    const rawStatus = feature.properties.status?.trim();
    if (rawStatus) status[rawStatus] = (status[rawStatus] ?? 0) + 1;
    const rawState = feature.properties.stateName?.trim();
    if (rawState) state[rawState] = (state[rawState] ?? 0) + 1;
    for (const bucket of feature.properties.eraBuckets ?? []) {
      if (bucket) era[bucket] = (era[bucket] ?? 0) + 1;
    }
    for (const topicId of feature.properties.topicIds ?? feature.properties.topicTags ?? []) {
      if (topicId) theme[topicId] = (theme[topicId] ?? 0) + 1;
    }
  }

  return {
    kind,
    status,
    era,
    theme,
    state,
    recordMaturity: {},
    researchCoverage: {},
  };
}

function FacetChip({
  label,
  count,
  selected,
  onPress,
  testID,
}: {
  readonly label: string;
  readonly count?: number;
  readonly selected: boolean;
  readonly onPress: () => void;
  readonly testID: string;
}) {
  const theme = useThemeColors();
  const display = count !== undefined ? `${label} (${count.toLocaleString('en-US')})` : label;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={count !== undefined ? `${label}, ${count} records` : label}
      testID={testID}
      hitSlop={7}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.accent : theme.surface,
          borderColor: selected ? theme.accent : theme.border,
        },
      ]}
    >
      <Text
        variant="meta"
        style={{
          color: selected ? theme.inverseInk : theme.ink,
          fontWeight: selected ? '700' : '500',
        }}
      >
        {display}
      </Text>
    </Pressable>
  );
}

function BreakdownRow({
  label,
  entries,
}: {
  readonly label: string;
  readonly entries: readonly CountEntry[];
}) {
  const theme = useThemeColors();
  if (entries.length === 0) return null;
  return (
    <View style={styles.breakdownGroup}>
      <Text variant="meta" colorRole="inkMuted" style={styles.groupLabel}>
        {label}
      </Text>
      <View style={styles.breakdownList}>
        {entries.map(([key, count]) => (
          <View
            key={key}
            style={[
              styles.breakdownBadge,
              { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
            ]}
          >
            <Text variant="meta" colorRole="inkMuted">
              {humanizeFacetValue(key)}: {count.toLocaleString('en-US')}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function ExploreFacetPanel({
  allFeatures,
  serverFacets,
  selectedKind,
  selectedEra,
  selectedStatus,
  selectedState,
  onSelectKind,
  onSelectEra,
  onSelectStatus,
  onSelectState,
  onResetAll,
  onClose,
}: ExploreFacetPanelProps) {
  const theme = useThemeColors();
  const localFacets = useMemo(() => buildLocalFacetCounts(allFeatures), [allFeatures]);
  const facets = serverFacets ?? localFacets;

  const eraEntries = useMemo(() => sortEntries(facets.era, 'era', 24), [facets.era]);
  const statusEntries = useMemo(() => sortEntries(facets.status, 'count', 12), [facets.status]);
  const stateEntries = useMemo(() => sortEntries(facets.state, 'count', 18), [facets.state]);
  const totalStateKeys = useMemo(
    () => Object.entries(facets.state).filter(([key, count]) => key.length > 0 && count > 0).length,
    [facets.state],
  );
  const themeEntries = useMemo(() => sortEntries(facets.theme, 'count', 8), [facets.theme]);
  const maturityEntries = useMemo(
    () => sortEntries(facets.recordMaturity, 'count', 6),
    [facets.recordMaturity],
  );
  const coverageEntries = useMemo(
    () => sortEntries(facets.researchCoverage, 'count', 6),
    [facets.researchCoverage],
  );

  const hasReadOnlyBreakdown =
    themeEntries.length > 0 || maturityEntries.length > 0 || coverageEntries.length > 0;
  const hasAnyActive = Boolean(selectedKind || selectedEra || selectedStatus || selectedState);

  return (
    <View
      testID="explore-facet-panel"
      style={[styles.panel, { backgroundColor: theme.canvas, borderBottomColor: theme.border }]}
    >
      <View style={styles.panelHeader}>
        <Text variant="bodyEmphasis" isHeading>
          Filter archive
        </Text>
        <View style={styles.panelHeaderActions}>
          {hasAnyActive ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear all filters"
              testID="explore-facets-reset"
              onPress={onResetAll}
              style={styles.headerActionBtn}
            >
              <Text variant="caption" colorRole="accent" style={styles.headerActionText}>
                Reset
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close filter panel"
            testID="explore-facets-close"
            onPress={onClose}
            style={styles.headerActionBtn}
          >
            <Ionicons name="close" size={18} color={theme.ink} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.panelScroll}
        contentContainerStyle={styles.panelScrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.group}>
          <Text variant="meta" colorRole="inkMuted" style={styles.groupLabel}>
            KIND (ALL {BROWSE_CATEGORIES.length})
          </Text>
          <View style={styles.chipWrap}>
            <FacetChip
              label="All kinds"
              selected={!selectedKind}
              onPress={() => onSelectKind(undefined)}
              testID="facet-kind-all"
            />
            {BROWSE_CATEGORIES.map((category) => (
              <FacetChip
                key={category.kind}
                label={category.label}
                count={facets.kind[category.kind]}
                selected={selectedKind === category.kind}
                onPress={() =>
                  onSelectKind(selectedKind === category.kind ? undefined : category.kind)
                }
                testID={`facet-kind-${category.kind}`}
              />
            ))}
            {selectedKind && !BROWSE_CATEGORIES.some((c) => c.kind === selectedKind) ? (
              <FacetChip
                label={labelForEntityKind(selectedKind)}
                count={facets.kind[selectedKind]}
                selected
                onPress={() => onSelectKind(undefined)}
                testID={`facet-kind-${selectedKind}`}
              />
            ) : null}
          </View>
        </View>

        {eraEntries.length > 0 || selectedEra ? (
          <View style={styles.group}>
            <Text variant="meta" colorRole="inkMuted" style={styles.groupLabel}>
              ERA
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalChips}
            >
              {selectedEra && !eraEntries.some(([era]) => era === selectedEra) ? (
                <FacetChip
                  label={selectedEra}
                  count={facets.era[selectedEra]}
                  selected
                  onPress={() => onSelectEra(undefined)}
                  testID={`facet-era-${selectedEra}`}
                />
              ) : null}
              {eraEntries.map(([era, count]) => (
                <FacetChip
                  key={era}
                  label={era}
                  count={count}
                  selected={selectedEra === era}
                  onPress={() => onSelectEra(selectedEra === era ? undefined : era)}
                  testID={`facet-era-${era}`}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {statusEntries.length > 0 || selectedStatus ? (
          <View style={styles.group}>
            <Text variant="meta" colorRole="inkMuted" style={styles.groupLabel}>
              STATUS
            </Text>
            <View style={styles.chipWrap}>
              {selectedStatus && !statusEntries.some(([status]) => status === selectedStatus) ? (
                <FacetChip
                  label={humanizeFacetValue(selectedStatus)}
                  count={facets.status[selectedStatus]}
                  selected
                  onPress={() => onSelectStatus(undefined)}
                  testID={`facet-status-${selectedStatus}`}
                />
              ) : null}
              {statusEntries.map(([status, count]) => (
                <FacetChip
                  key={status}
                  label={humanizeFacetValue(status)}
                  count={count}
                  selected={selectedStatus === status}
                  onPress={() => onSelectStatus(selectedStatus === status ? undefined : status)}
                  testID={`facet-status-${status}`}
                />
              ))}
            </View>
          </View>
        ) : null}

        {stateEntries.length > 0 || selectedState ? (
          <View style={styles.group}>
            <Text variant="meta" colorRole="inkMuted" style={styles.groupLabel}>
              {totalStateKeys > stateEntries.length
                ? `STATE / PLACE (TOP ${stateEntries.length} OF ${totalStateKeys})`
                : 'STATE / PLACE'}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalChips}
            >
              {selectedState && !stateEntries.some(([sv]) => sv === selectedState) ? (
                <FacetChip
                  label={selectedState}
                  count={facets.state[selectedState]}
                  selected
                  onPress={() => onSelectState(undefined)}
                  testID={`facet-state-${selectedState}`}
                />
              ) : null}
              {stateEntries.map(([stateValue, count]) => (
                <FacetChip
                  key={stateValue}
                  label={stateValue}
                  count={count}
                  selected={selectedState === stateValue}
                  onPress={() =>
                    onSelectState(selectedState === stateValue ? undefined : stateValue)
                  }
                  testID={`facet-state-${stateValue}`}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {hasReadOnlyBreakdown ? (
          <View
            testID="explore-facets-breakdown"
            style={[styles.breakdownBox, { borderTopColor: theme.border }]}
          >
            <Text variant="meta" colorRole="inkMuted">
              {serverFacets
                ? 'Archive breakdown (counts across current filter universe)'
                : 'Archive theme counts (map snapshot)'}
            </Text>
            <BreakdownRow label="THEMES" entries={themeEntries} />
            <BreakdownRow label="RECORD MATURITY" entries={maturityEntries} />
            <BreakdownRow label="RESEARCH COVERAGE" entries={coverageEntries} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    maxHeight: 280,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space['4'],
    paddingTop: space['2'],
    paddingBottom: space['2'],
  },
  panelHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  headerActionBtn: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space['2'],
  },
  headerActionText: {
    fontWeight: '600',
  },
  panelScroll: {
    flexGrow: 0,
  },
  panelScrollContent: {
    paddingHorizontal: space['4'],
    paddingBottom: space['3'],
    gap: space['3'],
  },
  group: {
    gap: space['1'],
  },
  groupLabel: {
    letterSpacing: 0.7,
    fontWeight: '600',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
  },
  horizontalChips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingRight: space['4'],
  },
  chip: {
    minHeight: 34,
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
  breakdownBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space['2'],
    gap: space['2'],
  },
  breakdownGroup: {
    gap: space['1'],
  },
  breakdownList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['1'],
  },
  breakdownBadge: {
    paddingHorizontal: space['2'],
    paddingVertical: 2,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
