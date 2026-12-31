/**
 * Canonical mobile directory for all 102 federally designated HBCUs (NCES IPEDS HD2024).
 *
 * Shared single source of truth via `@repo/domain/hbcu` (reconciled with web `/hbcus`).
 * Every institution with a published BlackStory archive record links straight to `/entity/[id]`;
 * institutions not yet in the map release retain full IPEDS HD2024 metadata and official site link.
 */
import { useMemo, useState } from 'react';
import {
  FlatList,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';

import {
  HBCU_ROSTER,
  HBCU_ROSTER_PROVENANCE,
  HBCU_STATES,
  filterHbcuRoster,
  type HbcuInstitution,
} from '@repo/domain/hbcu';

import { triggerSelectionHaptic } from '@/lib/haptics';
import {
  Chip,
  MIN_TOUCH_TARGET,
  NavIcon,
  ScreenCanvas,
  Text,
  radius,
  space,
  typeScale,
  useScreenScrollInsets,
  useThemeColors,
} from '@/ui';

export function HbcuDirectoryScreen() {
  const theme = useThemeColors();
  const scrollInsets = useScreenScrollInsets();
  const [selectedState, setSelectedState] = useState<string>('ALL');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () =>
      filterHbcuRoster({
        stateCode: selectedState === 'ALL' ? null : selectedState,
        query,
      }),
    [selectedState, query],
  );

  function handleOpenInstitution(inst: HbcuInstitution) {
    triggerSelectionHaptic();
    if (inst.entityId) {
      router.push(`/entity/${encodeURIComponent(inst.entityId)}` as never);
      return;
    }
    if (inst.website) {
      void Linking.openURL(inst.website);
    }
  }

  return (
    <ScreenCanvas edges={['bottom', 'left', 'right']}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.unitId}
        keyboardShouldPersistTaps="handled"
        testID="hbcu-directory-list"
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: scrollInsets.paddingBottom + space['6'] },
        ]}
        ListHeaderComponent={
          <View style={[styles.headerBlock, { borderBottomColor: theme.borderStrong }]}>
            <View style={styles.titleBlock}>
              <Text variant="meta" colorRole="accent" style={styles.kicker}>
                REFERENCE · {HBCU_ROSTER_PROVENANCE.totalInstitutions} INSTITUTIONS
              </Text>
              <Text variant="headline" isHeading>
                Historically Black Colleges &amp; Universities
              </Text>
              <Text variant="bodySmall" colorRole="inkMuted">
                All {HBCU_ROSTER.length} federally designated HBCUs across{' '}
                {HBCU_ROSTER_PROVENANCE.jurisdictionSummary}.{' '}
                {HBCU_ROSTER_PROVENANCE.publishedArchiveMatches} open directly to BlackStory archive
                records.
              </Text>
            </View>

            <View style={styles.quickLinksRow}>
              <Pressable
                accessibilityRole="button"
                testID="hbcu-open-funding-ledger"
                onPress={() => {
                  triggerSelectionHaptic();
                  router.push('/presidents' as never);
                }}
                style={[
                  styles.quickLinkChip,
                  { backgroundColor: theme.surface, borderColor: theme.borderControl },
                ]}
              >
                <NavIcon name="institution" size={14} color={theme.accent} />
                <Text variant="caption" colorRole="accent" style={styles.quickLinkText}>
                  Federal HBCU funding ledger
                </Text>
                <Ionicons name="chevron-forward" size={13} color={theme.accent} />
              </Pressable>
            </View>

            <View
              style={[
                styles.searchWrap,
                { backgroundColor: theme.surface, borderColor: theme.borderControl },
              ]}
            >
              <Ionicons name="search" size={16} color={theme.inkMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search by school, city, or state"
                placeholderTextColor={theme.inkMuted}
                returnKeyType="search"
                clearButtonMode="while-editing"
                accessibilityLabel="Search HBCUs"
                testID="hbcu-search-input"
                style={[styles.searchInput, { color: theme.ink }]}
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.stateRail}
              testID="hbcu-state-rail"
            >
              <Chip
                label={`All (${HBCU_ROSTER.length})`}
                selected={selectedState === 'ALL'}
                testID="hbcu-state-ALL"
                onPress={() => {
                  triggerSelectionHaptic();
                  setSelectedState('ALL');
                }}
              />
              {HBCU_STATES.map((st) => (
                <Chip
                  key={st.code}
                  label={`${st.code} (${st.count})`}
                  selected={selectedState === st.code}
                  testID={`hbcu-state-${st.code}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setSelectedState(st.code);
                  }}
                />
              ))}
            </ScrollView>

            <Text variant="meta" colorRole="inkMuted" testID="hbcu-result-count">
              SHOWING {filtered.length} OF {HBCU_ROSTER.length} · NCES IPEDS HD2024
            </Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${item.city}, ${item.stateCode}`}
            testID={`hbcu-row-${item.unitId}`}
            onPress={() => handleOpenInstitution(item)}
            style={({ pressed }) => [
              styles.rowItem,
              {
                backgroundColor: pressed ? theme.surfacePressed : 'transparent',
                borderBottomWidth: index < filtered.length - 1 ? StyleSheet.hairlineWidth : 0,
                borderBottomColor: theme.border,
              },
            ]}
          >
            <View style={styles.rowHeader}>
              <Text variant="bodyEmphasis" style={styles.rowTitle}>
                {item.name}
              </Text>
              <Ionicons
                name={item.entityId ? 'chevron-forward' : 'open-outline'}
                size={15}
                color={theme.inkMuted}
              />
            </View>
            <Text variant="meta" colorRole="accent" style={styles.rowMeta}>
              {item.city}, {item.stateCode}
              {item.earliestEra ? ` · ${item.earliestEra}` : ''} · IPEDS {item.unitId}
            </Text>
            {item.archiveSummary ? (
              <Text variant="caption" colorRole="inkMuted" numberOfLines={2}>
                {item.archiveSummary}
              </Text>
            ) : (
              <Text variant="caption" colorRole="inkMuted" numberOfLines={2}>
                {item.address}, {item.city}, {item.stateCode} {item.zip}. Official NCES IPEDS HD2024
                listing; archive profile queued.
              </Text>
            )}
          </Pressable>
        )}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
            ]}
          >
            <Text variant="bodyEmphasis">No matching HBCUs</Text>
            <Text variant="caption" colorRole="inkMuted">
              Clear the search term or switch state filters to view all {HBCU_ROSTER.length}{' '}
              institutions.
            </Text>
          </View>
        }
      />
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: space['4'],
    paddingTop: space['3'],
  },
  headerBlock: {
    gap: space['3'],
    paddingBottom: space['3'],
    borderBottomWidth: 2,
  },
  titleBlock: {
    gap: space['1'],
  },
  kicker: {
    letterSpacing: 0.9,
  },
  quickLinksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
  },
  quickLinkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    paddingHorizontal: space['3'],
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  quickLinkText: {
    fontWeight: '600',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingHorizontal: space['3'],
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    fontSize: typeScale.body.size,
    paddingVertical: space['2'],
  },
  stateRail: {
    flexDirection: 'row',
    gap: space['2'],
  },
  rowItem: {
    paddingVertical: space['3'],
    gap: space['1'],
  },
  rowMeta: {
    fontVariant: ['tabular-nums'],
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  rowTitle: {
    flex: 1,
  },
  emptyCard: {
    padding: space['4'],
    marginTop: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    gap: space['1'],
  },
});
