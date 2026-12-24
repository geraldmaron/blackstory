/**
 * Entity detail — canonical mobile counterpart of web's `/entity/[id]` (`apps/web/src/app/entity/[id]`),
 * reachable as a stack push from Explore, Search, Learn, or More. This is also the universal-link
 * target for `https://blackstory.app/entity/{id}` (see app.config.ts's `associatedDomains`/
 * `intentFilters`); an app-not-installed open of that same URL falls through to the web route,
 * which is the correct, inherent Universal Links / App Links behavior (no mobile-side code
 * needed for that fallback — see apps/mobile/public/.well-known/README.md).
 *
 * The `id` path param is validated through the shared parser before anything else happens
 * (MOB-008). An invalid, oversized, or unsafe id (see threat-model T4 and
 * `_lib/route-params.test.ts`'s fuzz corpus) never reaches a fetch/render — the screen redirects
 * to the safe default (Explore) instead of crashing or attempting to interpret the raw string.
 *
 * Real entity data (evidence, timeline, media — MOB-014) is owned by `src/features/entity/**`;
 * this file only wires that feature's hook into the route: resolve+validate the id, fetch
 * through `useEntityDetail`/`createRuntimeEntityDataDeps` (MOB-009's cache/transport), and pass
 * the resulting state into `EntityDetailScreen`. Navigating to a related-entity neighbor pushes
 * a NEW instance of this same route (`router.push`), never an inline expansion — the withdrawn/
 * not-found state is exercised identically whichever way this route is entered.
 */
import { useEffect, useLayoutEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useLocalSearchParams, useNavigation } from 'expo-router';

import { triggerLightImpact, triggerSuccessHaptic } from '@/lib/haptics';
import { parseEntityId } from '@/lib/route-params';
import {
  createRuntimeEntityDataDeps,
  EntityDetailScreen,
  EntitySessionNavHost,
  shareEntity,
  useEntityDetail,
  useOrderedEntityIds,
  type EntityDataDeps,
} from '@/features/entity';
import { useReaderLibrary } from '@/features/saved';
import { useEditionStackBack } from '@/shell/use-edition-stack-back';
import {
  CHROME_MAX_FONT_SCALE,
  MIN_TOUCH_TARGET,
  ScreenCanvas,
  Text,
  radius,
  space,
  useThemeColors,
  useThemeName,
} from '@/ui';

function compactHeaderTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length <= 36) return trimmed;
  return `${trimmed.slice(0, 33).trimEnd()}…`;
}

export default function EntityDetailRoute() {
  const navigation = useNavigation();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const entityId = parseEntityId(id);

  useEditionStackBack({
    fallbackHref: '/archive',
    accessibilityHint: 'Returns to the Archive when there is no previous screen',
  });

  const [deps, setDeps] = useState<EntityDataDeps | undefined>(undefined);
  useEffect(() => {
    let canceled = false;
    createRuntimeEntityDataDeps()
      .then((resolved) => {
        if (!canceled) setDeps(resolved);
      })
      .catch(() => {
        // Leave `deps` undefined — the screen shows its own loading state indefinitely only if
        // this genuinely never resolves, which would itself indicate a platform-level failure
        // outside this route's scope (e.g. no SQLite at all); MOB-018 observability is the
        // place to eventually surface that, not a client-side crash here.
      });
    return () => {
      canceled = true;
    };
  }, []);

  const { state, retry } = useEntityDetail(entityId, deps);
  const [shareBusy, setShareBusy] = useState(false);
  const readyEntity = deps && state.kind === 'ready' ? state.result.entity : undefined;
  const headerTitle = readyEntity ? compactHeaderTitle(readyEntity.displayName) : 'Record';
  const orderedIds = useOrderedEntityIds(entityId ?? '', deps, readyEntity);
  const { isSaved, toggleSaved, recordRecent } = useReaderLibrary();
  const theme = useThemeColors();
  const themeName = useThemeName();

  const readyEntityId = readyEntity?.id;
  const readyEntityName = readyEntity?.displayName;
  const readyEntitySubtitle = readyEntity
    ? readyEntity.locationLabel || readyEntity.jurisdictionLabel || undefined
    : undefined;
  const saved = readyEntityId ? isSaved('entity', readyEntityId) : false;

  useEffect(() => {
    if (!readyEntityId || !readyEntityName) return;
    recordRecent({
      id: readyEntityId,
      kind: 'entity',
      title: readyEntityName,
      subtitle: readyEntitySubtitle,
      route: `/entity/${readyEntityId}`,
    });
  }, [readyEntityId, readyEntityName, readyEntitySubtitle, recordRecent]);

  useLayoutEffect(() => {
    // Bookmark and Share live in the stack header as persistent affordances.
    const headerRight = readyEntity
      ? () => (
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={saved ? 'Remove saved record' : 'Save record'}
              accessibilityState={{ selected: saved }}
              onPress={() => {
                if (saved) {
                  triggerLightImpact();
                } else {
                  triggerSuccessHaptic();
                }
                toggleSaved({
                  id: readyEntity.id,
                  kind: 'entity',
                  title: readyEntity.displayName,
                  subtitle: readyEntity.locationLabel || readyEntity.jurisdictionLabel || undefined,
                  route: `/entity/${readyEntity.id}`,
                });
              }}
              style={({ pressed }) => [
                styles.bookmarkButton,
                pressed ? { backgroundColor: theme.surfacePressed } : undefined,
              ]}
              testID="entity-save-button"
            >
              <Ionicons
                name={saved ? 'bookmark' : 'bookmark-outline'}
                size={22}
                color={saved ? theme.accent : theme.ink}
                accessibilityElementsHidden
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Share ${readyEntity.displayName}`}
              accessibilityState={{ busy: shareBusy, disabled: shareBusy }}
              disabled={shareBusy}
              hitSlop={8}
              onPress={() => {
                setShareBusy(true);
                void shareEntity(readyEntity.id, readyEntity.displayName).finally(() =>
                  setShareBusy(false),
                );
              }}
              style={({ pressed }) => [
                styles.shareButton,
                pressed ? { backgroundColor: theme.surfacePressed } : undefined,
                shareBusy ? { opacity: 0.5 } : undefined,
              ]}
            >
              <Text
                variant="bodySmall"
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                style={{ color: themeName === 'dark' ? theme.ink : theme.accent }}
              >
                Share
              </Text>
            </Pressable>
          </View>
        )
      : undefined;
    navigation.setOptions({
      title: headerTitle,
      headerTitle: '',
      headerBackTitle: 'Back',
      headerLargeTitle: false,
      headerBackButtonDisplayMode: 'minimal',
      headerRight,
    });
  }, [
    navigation,
    headerTitle,
    readyEntity,
    shareBusy,
    saved,
    toggleSaved,
    theme.accent,
    theme.ink,
    theme.surfacePressed,
    themeName,
  ]);

  if (!entityId) {
    // Unknown/malformed/unsafe id — safe-default fallback, never a raw render of the input.
    return <Redirect href="/archive" />;
  }

  return (
    <ScreenCanvas edges={['left', 'right', 'bottom']}>
      <EntityDetailScreen
        state={deps ? state : { kind: 'loading' }}
        onRetry={retry}
        onBackToExplore={() => router.replace('/archive')}
        onBackToMap={(selectedId) =>
          router.replace({ pathname: '/archive', params: { selected: selectedId } })
        }
        onOpenEntity={(neighborId) => router.push(`/entity/${neighborId}`)}
        onOpenStory={(slug) => router.push(`/stories/${slug}`)}
        onMethodologyPress={() => router.push('/methodology')}
        onReportCorrection={(targetId) =>
          router.push({ pathname: '/corrections/submit', params: { entityId: targetId } })
        }
        onContactSupport={() => router.push('/support')}
        sessionNav={
          entityId && readyEntity ? (
            <EntitySessionNavHost currentId={entityId} orderedIds={orderedIds} />
          ) : null
        }
      />
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  bookmarkButton: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareButton: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
