/**
 * Compact horizontal shelf for resuming reading on browse surfaces.
 *
 * Shows up to 5 most recent items, falling back to saved bookmarks when recent is empty.
 * Renders nothing (`null`) when both lists are empty so first-time readers see zero clutter.
 */
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import {
  Divider,
  LedgerSectionLabel,
  NavIcon,
  SectionActionPill,
  Text,
  radius,
  space,
  useThemeColors,
} from '@/ui';

import {
  libraryItemKey,
  useReaderLibrary,
  type LibraryItemKind,
  type RecentItem,
  type SavedItem,
} from './reader-library';

const MAX_SHELF_ITEMS = 5;

export interface ContinueReadingShelfProps {
  readonly onOpenRoute?: (route: string) => void;
  readonly onOpenSaved?: () => void;
}

function kindLabel(kind: LibraryItemKind): string {
  return kind === 'story' ? 'Story' : 'Record';
}

export function ContinueReadingShelf({ onOpenRoute, onOpenSaved }: ContinueReadingShelfProps) {
  const theme = useThemeColors();
  const { recent, saved } = useReaderLibrary();

  const items: readonly (RecentItem | SavedItem)[] = (recent.length > 0 ? recent : saved).slice(
    0,
    MAX_SHELF_ITEMS,
  );

  if (items.length === 0) return null;

  const handleOpenRoute = (route: string) => {
    if (onOpenRoute) {
      onOpenRoute(route);
      return;
    }
    router.push(route as never);
  };

  const handleOpenSaved = () => {
    if (onOpenSaved) {
      onOpenSaved();
      return;
    }
    router.push('/saved' as never);
  };

  return (
    <View style={styles.section} testID="continue-reading-shelf">
      <Divider weight="section" style={styles.rule} testID="continue-reading-rule" />
      <View style={styles.headerRow}>
        <View style={styles.headerLabel}>
          <LedgerSectionLabel>Continue reading</LedgerSectionLabel>
        </View>
        <SectionActionPill
          icon="books"
          label="Library"
          accessibilityLabel="Open saved and recent library"
          accessibilityHint="Opens saved and recent records and stories"
          onPress={handleOpenSaved}
          testID="continue-reading-library-button"
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rail}
      >
        {items.map((item) => {
          const key = libraryItemKey(item.kind, item.id);
          const kindText = kindLabel(item.kind);
          const caption = item.subtitle ?? kindText;
          const a11yLabel = item.subtitle
            ? `${item.title}. ${kindText}. ${item.subtitle}`
            : `${item.title}. ${kindText}`;

          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={a11yLabel}
              onPress={() => handleOpenRoute(item.route)}
              android_ripple={{ color: theme.border }}
              testID={`continue-reading-card-${key}`}
              style={({ pressed }) => [
                styles.card,
                {
                  borderColor: theme.border,
                  backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                },
              ]}
            >
              <View
                style={[
                  styles.iconBadge,
                  { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
                ]}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <NavIcon
                  name={item.kind === 'story' ? 'stories' : 'records'}
                  size={14}
                  color={theme.accent}
                />
              </View>
              <View style={styles.cardBody}>
                <Text variant="bodyEmphasis" numberOfLines={2} style={styles.cardTitle}>
                  {item.title}
                </Text>
                <Text
                  variant="caption"
                  colorRole="inkMuted"
                  numberOfLines={1}
                  style={styles.cardCaption}
                >
                  {caption}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: space['2'],
  },
  rule: {
    marginTop: space['3'],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  headerLabel: {
    flex: 1,
  },
  rail: {
    gap: space['2'],
    paddingVertical: space['1'],
  },
  card: {
    width: 184,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'space-between',
    gap: 4,
  },
  cardTitle: {
    fontSize: 13,
    lineHeight: 17,
  },
  cardCaption: {
    fontSize: 11,
    lineHeight: 14,
  },
});
