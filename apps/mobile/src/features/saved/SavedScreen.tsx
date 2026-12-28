/**
 * On-device reader library: Saved bookmarks and Recently viewed records and stories.
 *
 * Ledger Line layout: ScreenHeader, Segmented view switch, virtualized FlatList of flat-matte
 * LedgerRow items with hairline dividers, honest storage/cap notice banner, and accessible
 * 44pt/48dp remove/clear actions. Strictly local, no account.
 */
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';

import {
  Button,
  CHROME_MAX_FONT_SCALE,
  Divider,
  EmptyState,
  LedgerRow,
  LedgerSectionLabel,
  NavIcon,
  ScreenCanvas,
  ScreenHeader,
  Segmented,
  Text,
  radius,
  space,
  useScreenScrollInsets,
  useThemeColors,
} from '@/ui';

import {
  libraryItemKey,
  sanitizeLibraryRoute,
  useReaderLibrary,
  type LibraryItemKind,
  type RecentItem,
  type SavedItem,
} from './reader-library';

type LibraryTab = 'saved' | 'recent';
type LibraryListItem = SavedItem | RecentItem;

const LIBRARY_TABS = [
  { id: 'saved', label: 'Saved' },
  { id: 'recent', label: 'Recent' },
] as const;

function kindSlug(kind: LibraryItemKind): string {
  return kind === 'story' ? 'STORY' : 'RECORD';
}

function kindIcon(kind: LibraryItemKind) {
  return <NavIcon name={kind === 'story' ? 'stories' : 'records'} size={20} />;
}

function itemCountLabel(count: number, cap?: number): string {
  if (cap !== undefined && count >= Math.floor(cap * 0.9)) {
    return `${count} of ${cap}`;
  }
  return count === 1 ? '1 item' : `${count} items`;
}

export interface SavedScreenProps {
  /** Optional route-open override for tests or custom navigation hosts. */
  readonly onOpenRoute?: (route: string) => void;
}

export function SavedScreen({ onOpenRoute }: SavedScreenProps) {
  const theme = useThemeColors();
  const insets = useScreenScrollInsets();
  const [tab, setTab] = useState<LibraryTab>('saved');
  const { saved, recent, maxSavedItems, lastNotice, clearNotice, removeSaved, clearRecent } =
    useReaderLibrary();

  const openRoute = useCallback(
    (route: string) => {
      const target = route === '/' ? '/' : sanitizeLibraryRoute(route);
      if (!target) return;
      if (onOpenRoute) {
        onOpenRoute(target);
        return;
      }
      router.push(target as never);
    },
    [onOpenRoute],
  );

  const items: readonly LibraryListItem[] = tab === 'saved' ? saved : recent;

  const renderHeader = () => (
    <View style={styles.headerBlock}>
      <ScreenHeader
        kicker="Library"
        title="Saved & recent"
        dek="Kept on this device only. No account required."
      />

      <Segmented
        options={LIBRARY_TABS}
        value={tab}
        onChange={setTab}
        accessibilityLabel="Library view"
        testID="library-segmented"
      />

      {lastNotice ? (
        <View
          accessibilityRole="alert"
          testID="saved-notice-banner"
          style={[
            styles.noticeBanner,
            { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
          ]}
        >
          <Text variant="bodySmall" style={styles.noticeText}>
            {lastNotice}
          </Text>
          <Button
            label="Dismiss"
            variant="ghost"
            density="compact"
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
            accessibilityLabel="Dismiss library notice"
            onPress={clearNotice}
            testID="saved-notice-dismiss"
          />
        </View>
      ) : null}

      {tab === 'saved' && saved.length > 0 ? (
        <View testID="saved-items-list">
          <LedgerSectionLabel ruleAbove meta={itemCountLabel(saved.length, maxSavedItems)}>
            Saved
          </LedgerSectionLabel>
        </View>
      ) : null}

      {tab === 'recent' && recent.length > 0 ? (
        <View testID="recent-items-list">
          <Divider weight="section" style={styles.sectionRule} testID="recent-section-rule" />
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionHeaderLabel}>
              <LedgerSectionLabel meta={itemCountLabel(recent.length)}>Recent</LedgerSectionLabel>
            </View>
            <Button
              label="Clear recent"
              variant="ghost"
              density="compact"
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              accessibilityLabel="Clear recent items"
              onPress={clearRecent}
              testID="clear-recent-button"
            />
          </View>
        </View>
      ) : null}
    </View>
  );

  const renderEmpty = () =>
    tab === 'saved' ? (
      <View style={styles.emptyWrap}>
        <View
          testID="saved-empty-icon"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.emptyIconTile,
            { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
          ]}
        >
          <Ionicons name="bookmark-outline" size={22} color={theme.accent} />
        </View>
        <EmptyState
          compact
          title="Nothing saved yet"
          description="Bookmark any record or story while reading to keep it handy here."
          action={{
            label: 'Explore the archive',
            onPress: () => openRoute('/'),
          }}
        />
      </View>
    ) : (
      <View style={styles.emptyWrap}>
        <View
          testID="recent-empty-icon"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.emptyIconTile,
            { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
          ]}
        >
          <Ionicons name="time-outline" size={22} color={theme.accent} />
        </View>
        <EmptyState
          compact
          title="Nothing recent yet"
          description="Records and stories you open appear here so you can return to them."
          action={{
            label: 'Explore the archive',
            onPress: () => openRoute('/'),
          }}
        />
      </View>
    );

  return (
    <ScreenCanvas edges={['left', 'right', 'bottom']}>
      <FlatList
        testID="saved-screen-scroll"
        data={items}
        keyExtractor={(item) => libraryItemKey(item.kind, item.id)}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        initialNumToRender={16}
        maxToRenderPerBatch={16}
        windowSize={7}
        removeClippedSubviews
        contentContainerStyle={{
          paddingHorizontal: insets.paddingHorizontal,
          paddingTop: insets.paddingTop,
          paddingBottom: insets.paddingBottom,
        }}
        renderItem={({ item, index }) => {
          const key = libraryItemKey(item.kind, item.id);
          const isLast = index === items.length - 1;
          if (tab === 'saved') {
            return (
              <View testID={`saved-item-${key}`}>
                <LedgerRow
                  title={item.title}
                  slug={kindSlug(item.kind)}
                  summary={item.subtitle}
                  leading={kindIcon(item.kind)}
                  showChevron
                  showDivider={false}
                  onPress={() => openRoute(item.route)}
                />
                <View style={styles.rowAction}>
                  <Button
                    label="Remove"
                    variant="ghost"
                    density="compact"
                    maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                    accessibilityLabel={`Remove ${item.title} from saved`}
                    onPress={() => removeSaved(item.kind, item.id)}
                    testID={`remove-saved-${key}`}
                  />
                </View>
                {isLast ? null : <Divider />}
              </View>
            );
          }
          return (
            <LedgerRow
              title={item.title}
              slug={kindSlug(item.kind)}
              summary={item.subtitle}
              leading={kindIcon(item.kind)}
              showChevron
              showDivider={!isLast}
              onPress={() => openRoute(item.route)}
            />
          );
        }}
      />
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  headerBlock: {
    gap: space['4'],
    marginBottom: space['2'],
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
    paddingLeft: space['3'],
    paddingRight: space['1'],
    paddingVertical: space['2'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  noticeText: {
    flex: 1,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingTop: space['4'],
  },
  emptyIconTile: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowAction: {
    alignItems: 'flex-start',
    paddingLeft: 28 + space['2'] + space['3'],
    paddingBottom: space['1'],
  },
  sectionRule: {
    marginTop: space['3'],
    marginBottom: space['1'],
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  sectionHeaderLabel: {
    flex: 1,
  },
});
