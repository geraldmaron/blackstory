/**
 * Native Memorial: names-forward alphabetical list with optional entity/map links.
 * Dignity first; incomplete by design. No sensational framing or score-like counters (P-01).
 */
import { memo, useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { router } from 'expo-router';
import {
  Button,
  Divider,
  EmptyState,
  LedgerRow,
  LedgerSectionLabel,
  NavIcon,
  Notice,
  ScreenCanvas,
  SearchField,
  Text,
  screenScrollInsets,
  space,
} from '@/ui';
import { openExternalMaps } from '@/features/entity/maps-handoff';
import { useDebouncedValue } from '@/features/search/debounce';
import { MEMORIAL_ACTIONS, MEMORIAL_BODY, MEMORIAL_LIST } from './memorial-copy';
import { MemorialWallBand } from './MemorialWallBand';
import { filterMemorialNames, listMemorialNames } from './catalog';
import type { MemorialNameEntry } from './types';

const SEARCH_DEBOUNCE_MS = 150;

export function memorialKeyboardAvoidingBehavior(
  os: typeof Platform.OS = Platform.OS,
): 'height' | undefined {
  return os === 'android' ? 'height' : undefined;
}

function memorialKeyExtractor(item: MemorialNameEntry): string {
  return item.name;
}

function MemorialRowSeparator() {
  return <Divider style={styles.divider} />;
}

type MemorialNameRowProps = {
  readonly row: MemorialNameEntry;
  readonly onOpenEntity: (entityId: string) => void;
  readonly onOpenMaps: (row: MemorialNameEntry) => void;
};

const MemorialNameRow = memo(function MemorialNameRow({
  row,
  onOpenEntity,
  onOpenMaps,
}: MemorialNameRowProps) {
  const entityId = row.entityId;
  const hasEntity = Boolean(entityId);
  const hasMaps =
    typeof row.lat === 'number' &&
    typeof row.lng === 'number' &&
    Number.isFinite(row.lat) &&
    Number.isFinite(row.lng);
  const meta = [row.placeLabel, hasEntity ? 'Linked record' : undefined]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.nameBlock}>
      <LedgerRow
        title={row.name}
        slug={meta || undefined}
        summary={row.locationLabel}
        leading={<NavIcon name="memorial" size={20} />}
        showChevron={hasEntity}
        showDivider={false}
        onPress={entityId ? () => onOpenEntity(entityId) : undefined}
        accessibilityLabel={
          hasEntity
            ? `${row.name}. Opens linked place record.`
            : `${row.name}. Name on the memorial list.`
        }
      />
      {hasMaps ? (
        <View style={styles.rowActions}>
          <Button
            label={MEMORIAL_ACTIONS.openMaps}
            variant="ghost"
            density="compact"
            onPress={() => onOpenMaps(row)}
            accessibilityHint="Opens the stored public-precision location in Maps"
          />
        </View>
      ) : null}
    </View>
  );
});

export function MemorialScreen() {
  const [draft, setDraft] = useState('');
  const [mapsNotice, setMapsNotice] = useState<string | undefined>(undefined);
  const allNames = useMemo(() => listMemorialNames(), []);
  const debouncedDraft = useDebouncedValue(draft, SEARCH_DEBOUNCE_MS);
  const activeQuery = draft.trim() === '' ? '' : debouncedDraft;
  const names = useMemo(() => filterMemorialNames(allNames, activeQuery), [allNames, activeQuery]);
  const searchMeta =
    activeQuery.trim().length > 0
      ? `${names.length} ${names.length === 1 ? 'match' : 'matches'}`
      : undefined;

  const handleOpenEntity = useCallback((entityId: string) => {
    router.push(`/entity/${entityId}` as never);
  }, []);

  const handleOpenMaps = useCallback((row: MemorialNameEntry) => {
    if (typeof row.lat !== 'number' || typeof row.lng !== 'number') return;
    setMapsNotice(undefined);
    void openExternalMaps({
      lat: row.lat,
      lng: row.lng,
      ...(row.locationLabel || row.name ? { label: row.locationLabel ?? row.name } : {}),
    }).then((result) => {
      if (result !== 'opened') {
        setMapsNotice('Could not open Maps. Check that a maps app is available and try again.');
      }
    });
  }, []);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<MemorialNameEntry>) => (
      <MemorialNameRow row={item} onOpenEntity={handleOpenEntity} onOpenMaps={handleOpenMaps} />
    ),
    [handleOpenEntity, handleOpenMaps],
  );

  // Pass React elements (not inline component functions) so FlatList reconciles
  // the SearchField in place and the TextInput keeps focus while typing.
  const listHeader = useMemo(
    () => (
      <View style={styles.header}>
        <MemorialWallBand names={allNames} />

        <View style={styles.section}>
          {MEMORIAL_BODY.map((paragraph) => (
            <Text key={paragraph.slice(0, 32)} variant="body" colorRole="inkMuted">
              {paragraph}
            </Text>
          ))}
          <Text variant="caption" colorRole="inkMuted">
            {MEMORIAL_LIST.seedNote}
          </Text>
        </View>

        <View style={styles.section}>
          <LedgerSectionLabel ruleAbove meta={searchMeta}>
            {MEMORIAL_LIST.title}
          </LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {MEMORIAL_LIST.lede}
          </Text>
          <SearchField
            value={draft}
            onChangeText={setDraft}
            placeholder={MEMORIAL_LIST.searchPlaceholder}
            accessibilityLabel="Search memorial names"
            maxLength={120}
            autoCapitalize="words"
          />
        </View>
      </View>
    ),
    [allNames, draft, searchMeta],
  );

  const listEmpty = useMemo(
    () => (
      <EmptyState compact title={MEMORIAL_LIST.emptyTitle} description={MEMORIAL_LIST.emptyBody} />
    ),
    [],
  );

  const listFooter = useMemo(
    () => (
      <View style={styles.footer}>
        <View style={styles.section}>
          <LedgerSectionLabel ruleAbove>Keep this list honest</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {MEMORIAL_LIST.note}
          </Text>
          <View style={styles.actions}>
            <Button
              label={MEMORIAL_ACTIONS.methodology}
              variant="secondary"
              density="compact"
              onPress={() => router.push('/methodology')}
            />
            <Button
              label={MEMORIAL_ACTIONS.submit}
              variant="ghost"
              density="compact"
              onPress={() => router.push('/submit' as never)}
              accessibilityHint={MEMORIAL_ACTIONS.submitHint}
            />
          </View>
        </View>

        {mapsNotice ? (
          <Notice tone="info" title="Maps unavailable" description={mapsNotice} />
        ) : null}
      </View>
    ),
    [mapsNotice],
  );

  return (
    <ScreenCanvas edges={['left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoiding}
        behavior={memorialKeyboardAvoidingBehavior()}
        testID="memorial-keyboard-avoiding"
      >
        <FlatList
          testID="memorial-names-list"
          accessibilityRole="list"
          data={names}
          keyExtractor={memorialKeyExtractor}
          renderItem={renderItem}
          ItemSeparatorComponent={MemorialRowSeparator}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={listEmpty}
          ListFooterComponent={listFooter}
          contentContainerStyle={styles.content}
          initialNumToRender={20}
          maxToRenderPerBatch={24}
          windowSize={9}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
        />
      </KeyboardAvoidingView>
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  keyboardAvoiding: {
    flex: 1,
  },
  content: {
    paddingHorizontal: screenScrollInsets.paddingHorizontal,
    paddingTop: screenScrollInsets.paddingTop,
    paddingBottom: screenScrollInsets.paddingBottom,
  },
  header: {
    gap: space['3'],
    marginBottom: space['2'],
  },
  footer: {
    gap: space['3'],
    marginTop: space['3'],
  },
  section: {
    gap: space['2'],
  },
  nameBlock: {
    gap: space['1'],
  },
  rowActions: {
    alignItems: 'flex-start',
    paddingLeft: 36,
  },
  divider: {
    marginVertical: space['1'],
  },
  actions: {
    gap: space['2'],
    alignItems: 'flex-start',
  },
});
