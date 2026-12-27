/**
 * Native Banned books browse: Ledger Line catalog with search, sort & filter controls,
 * surface plate framing, and pulse facts.
 * Stack route: canvas insets sides/bottom only (native header owns top).
 */
import { memo, useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { triggerSelectionHaptic } from '@/lib/haptics';
import {
  Chip,
  Divider,
  EmptyState,
  LedgerRow,
  LedgerSectionLabel,
  MIN_TOUCH_TARGET,
  NavIcon,
  RecordFactStrip,
  ScreenCanvas,
  ScreenHeader,
  SearchField,
  Text,
  linesForFontScale,
  radius,
  screenScrollInsets,
  space,
  useThemeColors,
} from '@/ui';
import { BOOKS_ABOUT, BOOKS_CATALOG, BOOKS_INTRO } from './books-copy';
import { catalogPulse, filterCatalogRows, listCatalogRows, loadBooksCatalog } from './catalog';
import type { BooksCatalogRow } from './types';

type BooksSortKey = 'most-challenged' | 'alpha' | 'newest';

type BooksSortOption = {
  readonly id: BooksSortKey;
  readonly label: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly activeIcon: keyof typeof Ionicons.glyphMap;
  readonly accessibilityHint: string;
};

const BOOKS_SORT_OPTIONS: readonly BooksSortOption[] = [
  {
    id: 'most-challenged',
    label: 'Most challenged',
    icon: 'flame-outline',
    activeIcon: 'flame',
    accessibilityHint: 'Sorts titles with the most reported challenges first',
  },
  {
    id: 'alpha',
    label: 'A to Z',
    icon: 'swap-vertical-outline',
    activeIcon: 'swap-vertical',
    accessibilityHint: 'Sorts titles alphabetically from A to Z',
  },
  {
    id: 'newest',
    label: 'Newest',
    icon: 'arrow-down-outline',
    activeIcon: 'arrow-down',
    accessibilityHint: 'Sorts titles from most recently published to earliest',
  },
];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function formatBooksSnapshotDate(generatedAt: string, version: string): string {
  const isoMatch = /^(\d{4})-(\d{2})/.exec(generatedAt);
  const versionMatch = /^(\d{4})-(\d{2})/.exec(version);
  const match = isoMatch ?? versionMatch;
  if (match) {
    const year = match[1];
    const monthName = MONTH_NAMES[Number(match[2]) - 1];
    if (monthName) return `${monthName} ${year}`;
  }
  return 'July 2026';
}

function parsePublishedYear(raw: string): number | null {
  const match = /\b(1[6-9]\d{2}|20\d{2})\b/.exec(raw);
  return match ? Number(match[1]) : null;
}

function decadeLabelForBook(row: BooksCatalogRow): string | null {
  const year = parsePublishedYear(row.publishedDate);
  if (year === null) return null;
  return `${Math.floor(year / 10) * 10}s`;
}

function deriveDecadeFilters(rows: readonly BooksCatalogRow[]): readonly string[] {
  const decades = new Set<string>();
  for (const row of rows) {
    const decade = decadeLabelForBook(row);
    if (decade) decades.add(decade);
  }
  return [...decades].sort((a, b) => Number(b.slice(0, 4)) - Number(a.slice(0, 4)));
}

function sortBookRows(
  rows: readonly BooksCatalogRow[],
  sort: BooksSortKey,
): readonly BooksCatalogRow[] {
  if (sort === 'alpha') {
    return [...rows].sort((a, b) => a.title.localeCompare(b.title));
  }
  if (sort === 'newest') {
    return [...rows].sort((a, b) => {
      const ya = parsePublishedYear(a.publishedDate);
      const yb = parsePublishedYear(b.publishedDate);
      if (ya !== null && yb !== null && ya !== yb) return yb - ya;
      if (ya !== null && yb === null) return -1;
      if (ya === null && yb !== null) return 1;
      return a.title.localeCompare(b.title);
    });
  }
  return [...rows].sort(
    (a, b) =>
      b.challengeCount - a.challengeCount ||
      b.stateCodes.length - a.stateCodes.length ||
      b.citationCount - a.citationCount ||
      a.title.localeCompare(b.title),
  );
}

function bookKeyExtractor(item: BooksCatalogRow): string {
  return item.id;
}

function BookRowSeparator() {
  const theme = useThemeColors();
  return (
    <View
      style={[styles.plateSeparator, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <Divider />
    </View>
  );
}

type BooksCatalogRowItemProps = {
  readonly row: BooksCatalogRow;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly onOpenBook: (slug: string) => void;
};

const BooksCatalogRowItem = memo(function BooksCatalogRowItem({
  row,
  isFirst,
  isLast,
  onOpenBook,
}: BooksCatalogRowItemProps) {
  const theme = useThemeColors();
  const challengeText =
    row.challengeCount > 0
      ? `${row.challengeCount} ${row.challengeCount === 1 ? 'challenge' : 'challenges'}`
      : 'Cited record';

  return (
    <View
      testID={`books-row-${row.slug}`}
      style={[
        styles.plateRow,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
        isFirst ? [styles.plateRowFirst, { borderTopColor: theme.ink }] : null,
        isLast ? styles.plateRowLast : null,
      ]}
    >
      <LedgerRow
        title={row.title}
        slug={`${row.authorNames} · ${row.publishedDate}`}
        summary={`${row.statesLabel} · ${challengeText} · ${row.citationCount} citations`}
        leading={
          <View
            style={[
              styles.bookTile,
              { borderColor: theme.border, backgroundColor: theme.surfaceRaised },
            ]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <NavIcon name="books" size={18} />
          </View>
        }
        showChevron
        showDivider={false}
        onPress={() => onOpenBook(row.slug)}
        accessibilityLabel={`${row.title}. ${row.authorNames}. ${row.statesLabel}. ${challengeText}.`}
      />
    </View>
  );
});

export function BooksBrowseScreen() {
  const [draft, setDraft] = useState('');
  const [sort, setSort] = useState<BooksSortKey>('most-challenged');
  const [multiStateOnly, setMultiStateOnly] = useState(false);
  const [selectedDecade, setSelectedDecade] = useState<string | null>(null);
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const chipLines = linesForFontScale(1, fontScale);
  const allRows = useMemo(() => listCatalogRows(), []);
  const decadeOptions = useMemo(() => deriveDecadeFilters(allRows), [allRows]);
  const multiStateCount = useMemo(
    () => allRows.filter((row) => row.stateCodes.length >= 2).length,
    [allRows],
  );
  const rows = useMemo(() => {
    const searched = filterCatalogRows(allRows, draft);
    const narrowed = searched.filter((row) => {
      if (multiStateOnly && row.stateCodes.length < 2) return false;
      if (selectedDecade && decadeLabelForBook(row) !== selectedDecade) return false;
      return true;
    });
    return sortBookRows(narrowed, sort);
  }, [allRows, draft, multiStateOnly, selectedDecade, sort]);
  const pulse = useMemo(() => catalogPulse(loadBooksCatalog()), []);
  const countLabel = `${rows.length} of ${allRows.length}`;
  const hasScopeFilter = multiStateOnly || selectedDecade !== null;

  const handleOpenBook = useCallback((slug: string) => {
    triggerSelectionHaptic();
    router.push(`/books/${slug}` as never);
  }, []);

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<BooksCatalogRow>) => (
      <BooksCatalogRowItem
        row={item}
        isFirst={index === 0}
        isLast={index === rows.length - 1}
        onOpenBook={handleOpenBook}
      />
    ),
    [handleOpenBook, rows.length],
  );

  // Pass React elements (not inline component functions) so FlatList reconciles
  // the SearchField in place and the TextInput keeps focus while typing.
  const listHeader = useMemo(
    () => (
      <View style={styles.header}>
        <ScreenHeader
          kicker={BOOKS_INTRO.kicker}
          title={BOOKS_INTRO.title}
          dek={BOOKS_INTRO.lede}
          compact
          dense
        />

        <View style={styles.section}>
          <LedgerSectionLabel>Catalog pulse</LedgerSectionLabel>
          <RecordFactStrip
            facts={[
              { key: 'titles', label: 'Titles', value: String(pulse.titleCount) },
              { key: 'authors', label: 'Authors', value: String(pulse.authorCount) },
              { key: 'states', label: 'States cited', value: String(pulse.stateCount) },
              {
                key: 'source',
                label: 'Source',
                value:
                  pulse.source === 'live-snapshot'
                    ? BOOKS_CATALOG.sourceLive
                    : BOOKS_CATALOG.sourceCurated,
              },
            ]}
          />
          <Text variant="caption" colorRole="inkMuted">
            {BOOKS_CATALOG.seedNote} Updated{' '}
            {formatBooksSnapshotDate(pulse.generatedAt, pulse.version)}.
          </Text>
        </View>

        <View style={styles.section}>
          <LedgerSectionLabel ruleAbove meta={countLabel}>
            {BOOKS_CATALOG.title}
          </LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {BOOKS_CATALOG.lede}
          </Text>
          <SearchField
            value={draft}
            onChangeText={setDraft}
            placeholder={BOOKS_CATALOG.searchPlaceholder}
            accessibilityLabel="Search banned books"
            maxLength={120}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sortRow}
            keyboardShouldPersistTaps="handled"
            testID="books-sort-bar"
          >
            <View
              style={styles.sortGroup}
              accessibilityRole="radiogroup"
              accessibilityLabel="Sort banned books"
            >
              {BOOKS_SORT_OPTIONS.map((option) => {
                const selected = option.id === sort;
                return (
                  <Pressable
                    key={option.id}
                    testID={`books-sort-${option.id}`}
                    accessibilityRole="radio"
                    accessibilityLabel={
                      selected ? `Sort by ${option.label}, selected` : `Sort by ${option.label}`
                    }
                    accessibilityHint={option.accessibilityHint}
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setSort(option.id);
                    }}
                    style={({ pressed }) => [
                      styles.sortPill,
                      {
                        backgroundColor: selected
                          ? theme.ink
                          : pressed
                            ? theme.surfacePressed
                            : theme.surface,
                        borderColor: selected ? theme.ink : theme.borderControl,
                        opacity: selected && pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name={selected ? option.activeIcon : option.icon}
                      size={14}
                      color={selected ? theme.inverseInk : theme.inkMuted}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    />
                    <Text
                      variant="caption"
                      colorRole={selected ? 'inverseInk' : 'ink'}
                      numberOfLines={chipLines}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
            keyboardShouldPersistTaps="handled"
            testID="books-filter-bar"
          >
            <Chip
              label="All titles"
              iconName="books"
              selected={!hasScopeFilter}
              accessibilityLabel={!hasScopeFilter ? 'All titles, selected' : 'All titles'}
              onPress={() => {
                triggerSelectionHaptic();
                setMultiStateOnly(false);
                setSelectedDecade(null);
              }}
              numberOfLines={chipLines}
              testID="books-filter-all"
            />
            {multiStateCount > 0 ? (
              <Chip
                label="Multi-state"
                iconName="place"
                selected={multiStateOnly}
                accessibilityLabel={
                  multiStateOnly ? 'Multi-state challenges, selected' : 'Multi-state challenges'
                }
                accessibilityHint="Shows titles challenged in two or more states"
                onPress={() => {
                  triggerSelectionHaptic();
                  setMultiStateOnly((prev) => !prev);
                }}
                numberOfLines={chipLines}
                testID="books-filter-multi-state"
              />
            ) : null}
            {decadeOptions.map((decade) => {
              const selected = selectedDecade === decade;
              return (
                <Chip
                  key={decade}
                  label={decade}
                  iconName="time"
                  selected={selected}
                  accessibilityLabel={
                    selected ? `Published in ${decade}, selected` : `Published in ${decade}`
                  }
                  onPress={() => {
                    triggerSelectionHaptic();
                    setSelectedDecade(selected ? null : decade);
                  }}
                  numberOfLines={chipLines}
                  testID={`books-filter-decade-${decade}`}
                />
              );
            })}
          </ScrollView>
        </View>
      </View>
    ),
    [
      chipLines,
      countLabel,
      decadeOptions,
      draft,
      hasScopeFilter,
      multiStateCount,
      multiStateOnly,
      pulse,
      selectedDecade,
      sort,
      theme.borderControl,
      theme.ink,
      theme.inkMuted,
      theme.inverseInk,
      theme.surface,
      theme.surfacePressed,
    ],
  );

  const listEmpty = useMemo(
    () => (
      <EmptyState compact title={BOOKS_CATALOG.emptyTitle} description={BOOKS_CATALOG.emptyBody} />
    ),
    [],
  );

  const listFooter = useMemo(
    () => (
      <View style={styles.footer}>
        <LedgerSectionLabel ruleAbove>{BOOKS_ABOUT.title}</LedgerSectionLabel>
        <Text variant="caption" colorRole="inkMuted">
          {BOOKS_ABOUT.lede}
        </Text>
      </View>
    ),
    [],
  );

  return (
    <ScreenCanvas edges={['left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'android' ? 'height' : undefined}
        testID="books-keyboard-avoiding"
      >
        <FlatList
          testID="books-catalog-list"
          accessibilityRole="list"
          data={rows}
          keyExtractor={bookKeyExtractor}
          renderItem={renderItem}
          ItemSeparatorComponent={BookRowSeparator}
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
  keyboardAvoid: {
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
    gap: space['2'],
    marginTop: space['3'],
  },
  section: {
    gap: space['2'],
  },
  sortRow: {
    paddingVertical: space['1'],
  },
  sortGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  sortPill: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['2'],
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  filterRow: {
    gap: space['2'],
    paddingVertical: space['1'],
  },
  plateRow: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  plateRowFirst: {
    borderTopWidth: 2,
  },
  plateRowLast: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  plateSeparator: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  bookTile: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
