/**
 * On-device reader library: Saved bookmarks and Recently viewed records and stories.
 *
 * Ledger Line layout: ScreenHeader, Segmented view switch, flat-matte LedgerRow items with
 * hairline dividers, and accessible 44pt/48dp remove/clear actions. Strictly local, no account.
 */
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
  radius,
  space,
  useScreenScrollInsets,
  useThemeColors,
} from '@/ui';

import { libraryItemKey, useReaderLibrary, type LibraryItemKind } from './reader-library';

type LibraryTab = 'saved' | 'recent';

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

function itemCountLabel(count: number): string {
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
  const { saved, recent, removeSaved, clearRecent } = useReaderLibrary();

  const openRoute = (route: string) => {
    if (onOpenRoute) {
      onOpenRoute(route);
      return;
    }
    router.push(route as never);
  };

  return (
    <ScreenCanvas edges={['left', 'right', 'bottom']}>
      <ScrollView
        testID="saved-screen-scroll"
        contentContainerStyle={{
          paddingHorizontal: insets.paddingHorizontal,
          paddingTop: insets.paddingTop,
          paddingBottom: insets.paddingBottom,
          gap: space['4'],
        }}
      >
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

        {tab === 'saved' ? (
          saved.length === 0 ? (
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
                  onPress: () => openRoute('/archive'),
                }}
              />
            </View>
          ) : (
            <View testID="saved-items-list">
              <LedgerSectionLabel ruleAbove meta={itemCountLabel(saved.length)}>
                Saved
              </LedgerSectionLabel>
              {saved.map((item, index) => {
                const key = libraryItemKey(item.kind, item.id);
                const isLast = index === saved.length - 1;
                return (
                  <View key={key} testID={`saved-item-${key}`}>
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
              })}
            </View>
          )
        ) : recent.length === 0 ? (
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
                onPress: () => openRoute('/archive'),
              }}
            />
          </View>
        ) : (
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
            {recent.map((item, index) => {
              const key = libraryItemKey(item.kind, item.id);
              const isLast = index === recent.length - 1;
              return (
                <LedgerRow
                  key={key}
                  title={item.title}
                  slug={kindSlug(item.kind)}
                  summary={item.subtitle}
                  leading={kindIcon(item.kind)}
                  showChevron
                  showDivider={!isLast}
                  onPress={() => openRoute(item.route)}
                />
              );
            })}
          </View>
        )}
      </ScrollView>
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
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
