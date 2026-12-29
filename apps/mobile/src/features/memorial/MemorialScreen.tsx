/**
 * Native Memorial: Still, flat-matte handwritten remembrance ledger on Deep Obsidian (`#0A0908`),
 * matching `/memorial` on the web identically.
 *
 * Zero repeating wallpaper tiles, zero rotating focal spotlight, zero "Hold a light" or ember
 * gimmicks, zero approximate map pins. Every documented person stands on equal footing in their
 * synchronized calm handwriting face with their year and place.
 */
import { memo, useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import {
  MIN_TOUCH_TARGET,
  Text,
  memorialHandFont,
  nightStage,
  radius,
  screenScrollInsets,
  space,
  themeColors,
  typeScale,
  useTextScaleValue,
} from '@/ui';
import { useDebouncedValue } from '@/features/search/debounce';
import { triggerLightImpact } from '@/lib/haptics';
import {
  MEMORIAL_ACTIONS,
  MEMORIAL_CONTENT_NOTE,
  MEMORIAL_HELD_MESSAGE_LINES,
  MEMORIAL_INTRO,
  MEMORIAL_LIST,
  MEMORIAL_PROVENANCE,
} from './memorial-copy';
import { filterMemorialNames, listMemorialNames } from './catalog';
import type { MemorialNameEntry } from './types';

const LEDGER = {
  bg: nightStage.ink,
  inputBg: nightStage.glassDeep,
  ink: themeColors.dark.ink,
  inkMuted: themeColors.dark.inkMuted,
  sand: nightStage.sand,
  rule: themeColors.dark.border,
  ruleStrong: themeColors.dark.borderControl,
  pressed: nightStage.glass,
} as const;

const SEARCH_DEBOUNCE_MS = 150;

export function memorialKeyboardAvoidingBehavior(
  os: typeof Platform.OS = Platform.OS,
): 'height' | undefined {
  return os === 'android' ? 'height' : undefined;
}

function memorialKeyExtractor(item: MemorialNameEntry): string {
  return item.id ?? `${item.name}|${item.year ?? ''}|${item.placeLabel ?? ''}`;
}

function LedgerRowSeparator() {
  return <View style={styles.separator} />;
}

type MemorialNameRowProps = {
  readonly row: MemorialNameEntry;
  readonly onOpenEntity: (entityId: string) => void;
};

const MemorialNameRow = memo(function MemorialNameRow({ row, onOpenEntity }: MemorialNameRowProps) {
  const textScale = useTextScaleValue();
  const entityId = row.entityId;
  const hasEntity = Boolean(entityId);
  const meta = [
    row.year !== undefined ? String(row.year) : undefined,
    row.placeLabel,
    hasEntity ? 'Archive record' : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
  const handFamily = memorialHandFont(row.name);

  const inner = (
    <View style={styles.nameRowInner}>
      <View style={styles.nameCopy}>
        <Text
          variant="editorial"
          style={[
            styles.handwrittenName,
            {
              fontFamily: handFamily,
              fontSize: Math.round(typeScale.headline.size * textScale),
              lineHeight: Math.round(typeScale.headline.lineHeight * textScale),
            },
          ]}
        >
          {row.name}
        </Text>
        {meta ? (
          <Text variant="caption" style={styles.metaText}>
            {meta}
          </Text>
        ) : null}
        {row.alternateNote ? (
          <Text variant="caption" style={styles.altText}>
            {row.alternateNote}
          </Text>
        ) : null}
      </View>
      {hasEntity ? (
        <Ionicons
          name="chevron-forward"
          size={16}
          color={LEDGER.sand}
          accessibilityElementsHidden
        />
      ) : null}
    </View>
  );

  if (entityId) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${row.name}.${meta ? ` ${meta}.` : ''} Opens linked archive record.`}
        onPress={() => {
          triggerLightImpact();
          onOpenEntity(entityId);
        }}
        style={({ pressed }) => [styles.nameRow, pressed ? styles.nameRowPressed : undefined]}
      >
        {inner}
      </Pressable>
    );
  }

  return (
    <View
      accessible
      accessibilityLabel={`${row.name}.${meta ? ` ${meta}.` : ''}`}
      style={styles.nameRow}
    >
      {inner}
    </View>
  );
});

export function MemorialScreen() {
  const [draft, setDraft] = useState('');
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

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<MemorialNameEntry>) => (
      <MemorialNameRow row={item} onOpenEntity={handleOpenEntity} />
    ),
    [handleOpenEntity],
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.header}>
        <View style={styles.opening}>
          <Text variant="display" isHeading style={styles.title}>
            {MEMORIAL_INTRO.title}
          </Text>
          <View style={styles.heldLines}>
            {MEMORIAL_HELD_MESSAGE_LINES.map((line) => (
              <Text key={line} variant="editorial" style={styles.heldLine}>
                {line}
              </Text>
            ))}
          </View>
          <View style={styles.contentNote} accessible accessibilityLabel="Content note">
            <Text variant="caption" style={styles.noteText}>
              {MEMORIAL_CONTENT_NOTE}
            </Text>
          </View>
        </View>

        <View style={styles.finderSection}>
          <View style={styles.sectionLabelRow}>
            <Text variant="meta" style={styles.sectionKicker}>
              {MEMORIAL_LIST.title}
            </Text>
            {searchMeta ? (
              <Text variant="caption" style={styles.searchMeta}>
                {searchMeta}
              </Text>
            ) : null}
          </View>
          <Text variant="caption" style={styles.ledeText}>
            {MEMORIAL_LIST.lede}
          </Text>

          <View style={styles.searchWrap}>
            <Ionicons name="search" size={16} color={LEDGER.inkMuted} accessibilityElementsHidden />
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={MEMORIAL_LIST.searchPlaceholder}
              placeholderTextColor={LEDGER.inkMuted}
              accessibilityLabel="Search memorial names"
              maxLength={120}
              autoCapitalize="words"
              returnKeyType="search"
              style={styles.searchInput}
              testID="memorial-search-input"
            />
            {draft.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => setDraft('')}
                style={styles.clearBtn}
              >
                <Ionicons name="close-circle" size={18} color={LEDGER.inkMuted} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    ),
    [draft, searchMeta],
  );

  const listEmpty = useMemo(
    () => (
      <View style={styles.emptyWrap} accessibilityRole="text">
        <Text variant="title" style={styles.emptyTitle}>
          {MEMORIAL_LIST.emptyTitle}
        </Text>
        <Text variant="bodySmall" style={styles.emptyBody}>
          {MEMORIAL_LIST.emptyBody}
        </Text>
      </View>
    ),
    [],
  );

  const listFooter = useMemo(
    () => (
      <View style={styles.footer}>
        <View style={styles.footerRule} />
        <View style={styles.footerCopy}>
          <Text variant="caption" style={styles.noteText}>
            {MEMORIAL_LIST.note}
          </Text>
          <Text variant="caption" style={styles.noteText}>
            {MEMORIAL_LIST.standaloneNote}
          </Text>
          <Text variant="caption" style={styles.provenanceText}>
            {MEMORIAL_PROVENANCE}
          </Text>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={MEMORIAL_ACTIONS.submit}
              accessibilityHint={MEMORIAL_ACTIONS.submitHint}
              onPress={() => router.push('/submit' as never)}
              style={({ pressed }) => [
                styles.ledgerPrimaryAction,
                pressed && styles.nameRowPressed,
              ]}
            >
              <Text variant="caption" style={styles.ledgerPrimaryActionText}>
                {MEMORIAL_ACTIONS.submit}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Contact the archive"
              onPress={() => router.push('/support' as never)}
              style={({ pressed }) => [styles.ledgerGhostAction, pressed && styles.nameRowPressed]}
            >
              <Text variant="caption" style={styles.ledgerGhostActionText}>
                Contact the archive
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={MEMORIAL_ACTIONS.methodology}
              onPress={() => router.push('/methodology')}
              style={({ pressed }) => [styles.ledgerGhostAction, pressed && styles.nameRowPressed]}
            >
              <Text variant="caption" style={styles.ledgerGhostActionText}>
                {MEMORIAL_ACTIONS.methodology}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    ),
    [],
  );

  return (
    <View style={styles.screenRoot} testID="memorial-ledger-root">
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
          ItemSeparatorComponent={LedgerRowSeparator}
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
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: LEDGER.bg,
  },
  keyboardAvoiding: {
    flex: 1,
  },
  content: {
    paddingHorizontal: screenScrollInsets.paddingHorizontal,
    paddingTop: screenScrollInsets.paddingTop,
    paddingBottom: screenScrollInsets.paddingBottom + space['6'],
  },
  header: {
    gap: space['5'],
    marginBottom: space['2'],
  },
  opening: {
    gap: space['4'],
    paddingTop: space['2'],
  },
  title: {
    color: LEDGER.ink,
  },
  heldLines: {
    gap: 2,
  },
  heldLine: {
    color: LEDGER.ink,
  },
  contentNote: {
    borderLeftWidth: 2,
    borderLeftColor: LEDGER.sand,
    paddingLeft: space['3'],
  },
  noteText: {
    color: LEDGER.inkMuted,
    lineHeight: 20,
  },
  ledeText: {
    color: LEDGER.inkMuted,
    lineHeight: 19,
  },
  provenanceText: {
    color: LEDGER.inkMuted,
    lineHeight: 19,
  },
  finderSection: {
    gap: space['2'],
    paddingTop: space['4'],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: LEDGER.rule,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionKicker: {
    color: LEDGER.sand,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  searchMeta: {
    color: LEDGER.sand,
  },
  searchWrap: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderWidth: 1,
    borderColor: LEDGER.ruleStrong,
    borderRadius: radius.none,
    backgroundColor: LEDGER.inputBg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    marginTop: space['1'],
  },
  searchInput: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    color: LEDGER.ink,
    fontSize: typeScale.body.size,
  },
  clearBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -space['2'],
  },
  nameRow: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingVertical: space['2'],
  },
  nameRowPressed: {
    backgroundColor: LEDGER.pressed,
  },
  nameRowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['3'],
  },
  nameCopy: {
    flex: 1,
    gap: 2,
  },
  handwrittenName: {
    color: LEDGER.ink,
    fontSize: typeScale.headline.size,
    lineHeight: typeScale.headline.lineHeight,
  },
  metaText: {
    color: LEDGER.inkMuted,
    lineHeight: 18,
  },
  altText: {
    color: LEDGER.inkMuted,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: LEDGER.rule,
  },
  emptyWrap: {
    paddingVertical: space['6'],
    gap: space['2'],
  },
  emptyTitle: {
    color: LEDGER.ink,
  },
  emptyBody: {
    color: LEDGER.inkMuted,
  },
  footer: {
    gap: space['4'],
    marginTop: space['6'],
  },
  footerRule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: LEDGER.ruleStrong,
  },
  footerCopy: {
    gap: space['3'],
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
    alignItems: 'center',
    paddingTop: space['1'],
  },
  ledgerPrimaryAction: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: LEDGER.ruleStrong,
    backgroundColor: LEDGER.inputBg,
  },
  ledgerPrimaryActionText: {
    color: LEDGER.ink,
    fontWeight: '600',
  },
  ledgerGhostAction: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['2'],
    justifyContent: 'center',
  },
  ledgerGhostActionText: {
    color: LEDGER.sand,
    fontWeight: '600',
  },
});
