/**
 * Native iOS Home experience (`/`): BlackStory's true front door.
 *
 * Introduces anyone to BlackStory immediately on an Obsidian Ink exhibition hero band
 * ("History, pinned to place." + official lockup artwork + 1-tap "Near me" + "Watch the
 * opening" + quick search), then dissolves cleanly onto the active ground with:
 * - "Start with one place" curated field walk rising above the fold beneath the hero
 * - Continue reading shelf (shown only for returning readers)
 * - Lead Story spotlight
 * - Inventions & Models vitrine shelf
 * - Presidents, Collections, Methodology, and quiet Memorial rows (P-01 / P-04)
 * - Quiet footer colophon with About, Methodology, and Contact links
 */
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image as RNImage,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Accent,
  ApiStatusBanner,
  Button,
  Divider,
  LedgerRow,
  LedgerSectionLabel,
  Logo,
  MIN_TOUCH_TARGET,
  NavIcon,
  ScreenCanvas,
  SectionActionPill,
  Text,
  brandCore,
  classifyLayoutSize,
  linesForFontScale,
  navIconForEntityKind,
  radius,
  space,
  themeColors,
  useScreenScrollInsets,
  useThemeColors,
} from '@/ui';
import { useThemeName } from '@/ui/tokens';
import { ARCHIVE_LIST_HREF } from '@/shell/mobile-nav';
import { parseEntityId } from '@/lib/route-params';
import { openInAppWeb } from '@/lib/in-app-browser';
import { triggerLightImpact, triggerSelectionHaptic, triggerWarningHaptic } from '@/lib/haptics';
import { evidenceLabel } from '@/lib/evidence-words';
import {
  formatDistanceAccessibility,
  formatDistanceMiles,
  hydrateSpatialIfGranted,
  locateNearMe,
  partitionFeaturesByAnchor,
  useSpatialState,
} from '@/lib/spatial';
import { featureSubtitle, toExploreFeatures } from '@/features/explore/explore-feature';
import { useExploreMapSource } from '@/features/explore/useExploreMapSource';
import { FeaturedExhibitsShelf } from '@/features/exhibits';
import { recordEraLabel, recordKindLabel } from '@/features/record-facts/record-facts';
import { ContinueReadingShelf } from '@/features/saved';
import {
  FeaturedStoryCard,
  listedOnStories,
  pickFeaturedStory,
  storyHref,
} from '@/features/stories';
import { useStoryList } from '@/features/stories/use-stories';
import { selectHomeWalk, type HomeWalkStop } from './home-walk';

const GD_MARK = {
  light: require('../../../assets/maker/gd-mark-light.png') as number,
  dark: require('../../../assets/maker/gd-mark-dark.png') as number,
};
const MAKER_URL = 'https://geralddagher.com';

function WalkCard({
  stop,
  onPress,
}: {
  readonly stop: HomeWalkStop;
  readonly onPress: () => void;
}) {
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const { feature } = stop;
  const kindLabel = recordKindLabel(feature.kind);
  const eraLabel = recordEraLabel({ eraBuckets: feature.properties.eraBuckets });
  const metaLine = [stop.stepLabel, eraLabel !== 'Undated' ? eraLabel : kindLabel]
    .filter(Boolean)
    .join(' · ');
  const sourceSummary = feature.properties.confidenceTier
    ? evidenceLabel(feature.properties.confidenceTier, feature.properties.evidenceCount)
    : typeof feature.properties.evidenceCount === 'number' && feature.properties.evidenceCount > 0
      ? `${feature.properties.evidenceCount} ${feature.properties.evidenceCount === 1 ? 'source' : 'sources'}`
      : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${feature.label}. ${metaLine}. ${feature.properties.oneLineStory}`}
      accessibilityHint="Opens the sourced historical record"
      onPress={() => {
        triggerLightImpact();
        onPress();
      }}
      testID={`home-walk-card-${feature.entityId}`}
      style={({ pressed }) => [
        styles.walkCard,
        {
          backgroundColor: pressed ? theme.surfacePressed : theme.surface,
          borderColor: theme.border,
          borderTopColor: theme.ink,
        },
      ]}
    >
      <View style={styles.walkCardTop}>
        <View
          style={[
            styles.walkEmblem,
            { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
          ]}
        >
          <NavIcon name={navIconForEntityKind(feature.kind)} size={15} selected />
        </View>
        <Text variant="meta" colorRole="inkMuted" numberOfLines={1} style={styles.walkKicker}>
          {metaLine}
        </Text>
      </View>

      <Text
        variant="bodyEmphasis"
        numberOfLines={linesForFontScale(2, fontScale, 3)}
        style={styles.walkTitle}
      >
        {feature.label}
      </Text>

      <Text
        variant="bodySmall"
        colorRole="inkMuted"
        numberOfLines={linesForFontScale(2, fontScale, 3)}
        style={styles.walkSummary}
      >
        {feature.properties.oneLineStory}
      </Text>

      <View style={[styles.walkFooter, { borderTopColor: theme.border }]}>
        {sourceSummary ? (
          <View style={styles.walkSourceLine}>
            <Ionicons
              name="document-text-outline"
              size={12}
              color={theme.inkMuted}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
            <Text
              variant="caption"
              colorRole="inkMuted"
              numberOfLines={1}
              style={styles.walkSourceText}
            >
              {sourceSummary}
            </Text>
          </View>
        ) : (
          <View />
        )}
        <View style={styles.walkOpenCue}>
          <Text variant="caption" colorRole="accent">
            Open
          </Text>
          <Ionicons
            name="chevron-forward"
            size={13}
            color={theme.accent}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        </View>
      </View>
    </Pressable>
  );
}

export function HomeScreen() {
  const theme = useThemeColors();
  const themeName = useThemeName();
  const isFocused = useIsFocused();
  const safeInsets = useSafeAreaInsets();
  const scrollInsets = useScreenScrollInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const layout = classifyLayoutSize({ width, height });
  const isWide = layout.supportsTwoPane;

  const mapSource = useExploreMapSource();
  const storyList = useStoryList();
  const spatial = useSpatialState();
  const [locatingError, setLocatingError] = useState<string | null>(null);
  const [heroHeight, setHeroHeight] = useState(340);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    void hydrateSpatialIfGranted();
  }, []);

  const totalPinned = mapSource.source.features.length;
  const walk = useMemo(() => selectHomeWalk(mapSource.source), [mapSource.source]);
  const nearbySited = useMemo(() => {
    if (spatial.anchor === null || mapSource.source.features.length === 0) {
      return [];
    }
    return partitionFeaturesByAnchor(
      toExploreFeatures(mapSource.source),
      spatial.anchor,
      '25',
    ).nearbySited.slice(0, 3);
  }, [mapSource.source, spatial.anchor]);

  const featuredStory = useMemo(() => {
    if (storyList.state.kind !== 'ready') return undefined;
    return pickFeaturedStory(storyList.state.result.value.stories.filter(listedOnStories));
  }, [storyList.state]);

  const isRefreshing = mapSource.loadState.kind === 'loading' || storyList.state.kind === 'loading';

  const isLocating = spatial.status === 'locating';

  async function handleNearMe() {
    triggerLightImpact();
    setLocatingError(null);
    const result = await locateNearMe();
    if (result.kind === 'ok') {
      router.push('/archive');
    } else {
      triggerWarningHaptic();
      setLocatingError(result.message);
    }
  }

  function handleRefresh() {
    mapSource.retry();
    void storyList.retry();
  }

  const heroHorizontalPad = isWide ? space['6'] : scrollInsets.paddingHorizontal;
  const statusBarStyle =
    isFocused && scrollY < Math.max(80, heroHeight - 56)
      ? 'light'
      : themeName === 'dark'
        ? 'light'
        : 'dark';

  return (
    <ScreenCanvas edges={['left', 'right']}>
      <StatusBar style={statusBarStyle} />
      <ScrollView
        testID="home-screen-scroll"
        onScroll={(event) => setScrollY(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={32}
        contentContainerStyle={{ paddingBottom: scrollInsets.paddingBottom }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={brandCore.copperPin}
            colors={[brandCore.copperPin]}
          />
        }
      >
        {/* Full-bleed Obsidian Ink exhibition hero plate, echoing Web's `/` front door */}
        <View
          onLayout={(event) => {
            const nextHeight = event.nativeEvent.layout.height;
            if (nextHeight > 0) setHeroHeight(nextHeight);
          }}
          style={[
            styles.heroBand,
            {
              backgroundColor: brandCore.ebonyInk,
              paddingTop: Math.max(safeInsets.top, space['4']) + space['3'],
              paddingHorizontal: heroHorizontalPad,
              borderBottomColor: brandCore.copperPin,
            },
          ]}
          testID="home-hero-band"
        >
          <View style={isWide ? styles.wideColumn : undefined}>
            <View style={styles.heroLogoRow}>
              <Logo variant="lockup" size={144} forceScheme="dark" />
            </View>

            <View style={styles.heroKickerRow}>
              <View style={[styles.kickerTick, { backgroundColor: brandCore.copperPin }]} />
              <Text
                variant="meta"
                style={[styles.heroKickerText, { color: themeColors.dark.accent }]}
              >
                People · Places · Evidence · Context
              </Text>
            </View>

            <Text
              variant="display"
              isHeading
              accessibilityLabel="History, pinned to place."
              style={[styles.heroHeadline, { color: brandCore.archivePaper }]}
              testID="home-hero-headline"
            >
              History, pinned to <Accent onInk>place.</Accent>
            </Text>

            <Text variant="bodySmall" style={[styles.heroDek, { color: HERO_MUTED_INK }]}>
              A sourced archive of Black American history across the United States. Every record
              traces to primary documents and holds its real precision.
            </Text>

            {totalPinned > 0 ? (
              <View style={styles.heroLedgerLine} testID="home-ledger-count">
                <NavIcon name="collection" size={16} color={brandCore.copperPin} />
                <Text variant="caption" style={{ color: brandCore.archivePaper }}>
                  {totalPinned.toLocaleString('en-US')} mapped records across the United States
                </Text>
              </View>
            ) : null}

            <View style={styles.heroActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  isLocating
                    ? 'Finding documented history near you'
                    : 'Near me: find documented history around your location'
                }
                accessibilityHint="Uses your device location on this phone only and opens the Archive map nearby"
                disabled={isLocating}
                onPress={() => void handleNearMe()}
                testID="home-near-me-button"
                style={({ pressed }) => [
                  styles.heroPrimaryBtn,
                  {
                    backgroundColor: pressed ? HERO_COPPER_PRESSED : brandCore.copperPin,
                  },
                ]}
              >
                {isLocating ? (
                  <ActivityIndicator size="small" color={brandCore.ebonyInk} />
                ) : (
                  <Ionicons
                    name="locate"
                    size={18}
                    color={brandCore.ebonyInk}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  />
                )}
                <Text variant="bodyEmphasis" style={{ color: brandCore.ebonyInk }}>
                  {isLocating ? 'Locating...' : 'Near me'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Watch the opening: six words from History to BlackStory"
                onPress={() => {
                  triggerLightImpact();
                  router.push('/opening' as never);
                }}
                testID="home-opening-button"
                style={({ pressed }) => [
                  styles.heroSecondaryBtn,
                  {
                    backgroundColor: pressed ? HERO_SURFACE_PRESSED : HERO_SURFACE,
                    borderColor: HERO_BORDER,
                  },
                ]}
              >
                <Ionicons
                  name="play-outline"
                  size={17}
                  color={brandCore.archivePaper}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                />
                <Text variant="bodySmall" style={{ color: brandCore.archivePaper }}>
                  Watch opening
                </Text>
              </Pressable>
            </View>

            {locatingError ? (
              <View
                style={[
                  styles.heroAlert,
                  { borderColor: HERO_BORDER, backgroundColor: HERO_SURFACE },
                ]}
                accessibilityRole="alert"
                testID="home-location-error"
              >
                <Text variant="caption" style={{ color: brandCore.archivePaper }}>
                  {locatingError}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Search by town instead"
                  onPress={() => {
                    triggerSelectionHaptic();
                    router.push(ARCHIVE_LIST_HREF);
                  }}
                  testID="home-search-by-town"
                  style={styles.heroAlertAction}
                >
                  <Text variant="caption" style={{ color: themeColors.dark.accent }}>
                    Search by town
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="search"
              accessibilityLabel="Search a town, ZIP, person, or place"
              accessibilityHint="Opens the searchable Archive list"
              onPress={() => {
                triggerSelectionHaptic();
                router.push(ARCHIVE_LIST_HREF);
              }}
              testID="home-search-door"
              style={({ pressed }) => [
                styles.heroSearchDoor,
                {
                  backgroundColor: pressed ? HERO_SURFACE_PRESSED : HERO_SURFACE,
                  borderColor: HERO_BORDER,
                },
              ]}
            >
              <NavIcon name="search" size={18} color={HERO_MUTED_INK} />
              <Text
                variant="bodySmall"
                numberOfLines={1}
                style={[styles.heroSearchPlaceholder, { color: HERO_MUTED_INK }]}
              >
                Search a town, ZIP, person, or place...
              </Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={HERO_MUTED_INK}
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
            </Pressable>
          </View>
        </View>

        {/* Reading & discovery sections on the active ground */}
        <View
          style={[
            styles.body,
            {
              paddingHorizontal: heroHorizontalPad,
            },
            isWide ? styles.wideColumn : undefined,
          ]}
        >
          <ApiStatusBanner compact />

          {/* Live nearby sited records strip when an anchor is active (P-02 / P-03) */}
          {spatial.anchor !== null && nearbySited.length > 0 ? (
            <View style={styles.section} testID="home-around-you">
              <LedgerSectionLabel meta={spatial.anchor.label}>
                Around you right now
              </LedgerSectionLabel>
              <View
                style={[
                  styles.aroundYouPlate,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderTopColor: theme.ink,
                  },
                ]}
                accessibilityRole="list"
              >
                {nearbySited.map((item, index) => {
                  const mileage = formatDistanceMiles(item.distanceMiles);
                  const summary =
                    item.feature.properties.oneLineStory ?? featureSubtitle(item.feature);
                  const safeId = parseEntityId(item.feature.entityId);
                  return (
                    <View key={item.feature.entityId}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${item.feature.label}. ${summary}. ${formatDistanceAccessibility(item.distanceMiles)}`}
                        accessibilityHint="Opens the sourced historical record"
                        onPress={() => {
                          if (!safeId) return;
                          triggerSelectionHaptic();
                          router.push(`/entity/${safeId}` as never);
                        }}
                        testID={`home-around-you-item-${item.feature.entityId}`}
                        style={({ pressed }) => [
                          styles.aroundYouRow,
                          { backgroundColor: pressed ? theme.surfacePressed : 'transparent' },
                        ]}
                      >
                        <View
                          style={[
                            styles.aroundYouIconBox,
                            { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
                          ]}
                          accessibilityElementsHidden
                          importantForAccessibility="no-hide-descendants"
                        >
                          <NavIcon
                            name={navIconForEntityKind(item.feature.kind)}
                            size={18}
                            selected
                          />
                        </View>
                        <View style={styles.aroundYouText}>
                          <Text
                            variant="bodyEmphasis"
                            numberOfLines={linesForFontScale(1, fontScale, 2)}
                          >
                            {item.feature.label}
                          </Text>
                          {summary ? (
                            <Text variant="caption" colorRole="inkMuted" numberOfLines={1}>
                              {summary}
                            </Text>
                          ) : null}
                        </View>
                        <View
                          style={[
                            styles.distanceBadge,
                            { borderColor: theme.accent, backgroundColor: theme.surfaceRaised },
                          ]}
                          testID={`home-around-you-distance-${item.feature.entityId}`}
                          accessibilityElementsHidden
                          importantForAccessibility="no-hide-descendants"
                        >
                          <Text variant="meta" colorRole="accent" style={styles.distanceText}>
                            {mileage}
                          </Text>
                        </View>
                      </Pressable>
                      {index < nearbySited.length - 1 ? <Divider /> : null}
                    </View>
                  );
                })}
                <View style={[styles.aroundYouFooter, { borderTopColor: theme.border }]}>
                  <Button
                    label="See all nearby on map"
                    variant="ghost"
                    density="compact"
                    onPress={() => {
                      triggerSelectionHaptic();
                      router.push('/archive');
                    }}
                    testID="home-around-you-see-all"
                  />
                </View>
              </View>
            </View>
          ) : null}

          {/* Curated field walk: "Start with one place" rising directly above the fold */}
          {walk.stops.length > 0 ? (
            <View style={styles.section} testID="home-field-walk">
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionHeaderLabel}>
                  <LedgerSectionLabel meta={walk.placeLabel}>
                    Start with one place
                  </LedgerSectionLabel>
                </View>
              </View>
              <Text variant="caption" colorRole="inkMuted">
                {walk.isCuratedDurham
                  ? 'Four documented records within walking distance in Durham.'
                  : 'Documented places from the current release. Tap any record to inspect its claims and primary sources.'}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.walkRail}
              >
                {walk.stops.map((stop) => (
                  <WalkCard
                    key={stop.feature.entityId}
                    stop={stop}
                    onPress={() => {
                      const safeId = parseEntityId(stop.feature.entityId);
                      if (safeId) router.push(`/entity/${safeId}` as never);
                    }}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* Returning reader resume shelf (null when empty) */}
          <ContinueReadingShelf />

          {/* Lead Story spotlight */}
          {featuredStory ? (
            <View style={styles.section} testID="home-featured-story">
              <View style={styles.sectionActionHeader}>
                <View style={styles.sectionHeaderLabel}>
                  <LedgerSectionLabel ruleAbove meta="Reading">
                    Featured story
                  </LedgerSectionLabel>
                </View>
                <SectionActionPill
                  icon="stories"
                  label="All stories"
                  accessibilityLabel="See all stories"
                  accessibilityHint="Opens the Stories reading collection"
                  onPress={() => {
                    triggerSelectionHaptic();
                    router.push('/stories');
                  }}
                  testID="home-all-stories-pill"
                />
              </View>
              <FeaturedStoryCard
                story={featuredStory}
                onPress={() => router.push(storyHref(featuredStory) as never)}
              />
            </View>
          ) : null}

          {/* Inventions & Models */}
          <FeaturedExhibitsShelf
            compact
            onOpenExhibit={(entityId) => {
              const safeId = parseEntityId(entityId);
              if (safeId) router.push(`/entity/${safeId}` as never);
            }}
            onOpenAll={() => router.push('/exhibits' as never)}
          />

          {/* More collections, Methodology, and quiet Memorial */}
          <View style={styles.section}>
            <LedgerSectionLabel ruleAbove meta="Collections & method">
              More in BlackStory
            </LedgerSectionLabel>
            <View
              style={[
                styles.groupedPlate,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
              accessibilityRole="list"
            >
              {[
                {
                  title: 'Presidents',
                  summary: '12-area impact scorecards for every U.S. president',
                  icon: 'institution' as const,
                  href: '/presidents',
                },
                {
                  title: 'Law',
                  summary: 'Statutes and court rulings, in plain language',
                  icon: 'law' as const,
                  href: '/law',
                },
                {
                  title: 'Banned books',
                  summary: 'Documented challenges, with the reports cited',
                  icon: 'books' as const,
                  href: '/books',
                },
                {
                  title: 'Themes',
                  summary: 'Policy-impact collections with primary evidence',
                  icon: 'collection' as const,
                  href: '/themes',
                },
                {
                  title: 'How BlackStory works',
                  summary: 'How records are researched, verified, and graded',
                  icon: 'methodology' as const,
                  href: '/methodology',
                },
                {
                  title: 'Memorial',
                  summary: 'Names, held quietly',
                  icon: 'memorial' as const,
                  href: '/memorial',
                },
              ].map((item, idx, arr) => (
                <LedgerRow
                  key={item.href}
                  density="compact"
                  title={item.title}
                  summary={item.summary}
                  leading={
                    <View
                      style={[
                        styles.menuIconBadge,
                        {
                          backgroundColor: theme.surfaceRaised,
                          borderColor: theme.border,
                        },
                      ]}
                    >
                      <NavIcon name={item.icon} size={15} color={theme.accent} />
                    </View>
                  }
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => {
                    triggerSelectionHaptic();
                    router.push(item.href as never);
                  }}
                />
              ))}
            </View>
          </View>

          <View style={[styles.colophon, { borderTopColor: theme.border }]} testID="home-colophon">
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Built by Gerald Dagher"
              accessibilityHint="Opens geralddagher.com in the browser"
              onPress={() => {
                triggerSelectionHaptic();
                void openInAppWeb(MAKER_URL);
              }}
              style={({ pressed }) => [styles.makerRow, { opacity: pressed ? 0.72 : 1 }]}
              testID="home-maker-credit"
            >
              <RNImage
                source={themeName === 'dark' ? GD_MARK.dark : GD_MARK.light}
                style={styles.makerMark}
                resizeMode="contain"
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
              <Text variant="caption" colorRole="inkMuted">
                Built by Gerald Dagher
              </Text>
            </Pressable>
            <View style={styles.colophonLinks}>
              {[
                { label: 'About', href: '/about' },
                { label: 'Methodology', href: '/methodology' },
                { label: 'Contact', href: '/support' },
              ].map((item, idx, arr) => (
                <View key={item.href} style={styles.colophonLinkItem}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                    onPress={() => {
                      triggerSelectionHaptic();
                      router.push(item.href as never);
                    }}
                    testID={`home-colophon-${item.label.toLowerCase()}`}
                    style={({ pressed }) => [
                      styles.colophonLinkBtn,
                      { opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text variant="caption" colorRole="accent">
                      {item.label}
                    </Text>
                  </Pressable>
                  {idx < arr.length - 1 ? (
                    <Text variant="caption" colorRole="inkMuted" accessibilityElementsHidden>
                      ·
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>
    </ScreenCanvas>
  );
}

const INK_HERO = themeColors.dark;
const HERO_MUTED_INK = INK_HERO.inkMuted;
const HERO_SURFACE = INK_HERO.surface;
const HERO_SURFACE_PRESSED = INK_HERO.surfaceRaised;
const HERO_BORDER = INK_HERO.border;
const HERO_COPPER_PRESSED = brandCore.mahogany;

const styles = StyleSheet.create({
  wideColumn: {
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  heroBand: {
    paddingBottom: space['5'],
    borderBottomWidth: 2,
  },
  heroLogoRow: {
    marginBottom: space['3'],
  },
  heroKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    marginBottom: space['2'],
  },
  kickerTick: {
    width: 3,
    height: 12,
  },
  heroKickerText: {
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  heroHeadline: {
    marginBottom: space['2'],
  },
  heroDek: {
    marginBottom: space['3'],
  },
  heroLedgerLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    marginBottom: space['4'],
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
    marginBottom: space['3'],
  },
  heroPrimaryBtn: {
    flex: 1,
    minWidth: 140,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['2'],
    paddingHorizontal: space['4'],
    paddingVertical: space['2'],
  },
  heroSecondaryBtn: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
  },
  heroAlert: {
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: space['3'],
    gap: space['1'],
    marginBottom: space['3'],
  },
  heroAlertAction: {
    alignSelf: 'flex-start',
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingVertical: space['1'],
  },
  heroSearchDoor: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
  },
  heroSearchPlaceholder: {
    flex: 1,
  },
  body: {
    paddingTop: space['4'],
    gap: space['4'],
  },
  section: {
    gap: space['2'],
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionActionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  sectionHeaderLabel: {
    flex: 1,
    minWidth: 140,
  },
  walkRail: {
    gap: space['3'],
    paddingVertical: space['1'],
  },
  walkCard: {
    width: 224,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
    borderRadius: radius.none,
    padding: space['3'],
    gap: space['2'],
    justifyContent: 'space-between',
  },
  walkCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  walkEmblem: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walkKicker: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  walkTitle: {
    flexShrink: 1,
    fontSize: 15,
    lineHeight: 20,
  },
  walkSummary: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  walkFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
    paddingTop: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  walkSourceLine: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  walkSourceText: {
    flexShrink: 1,
    fontSize: 11.5,
    lineHeight: 15,
  },
  walkOpenCue: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 2,
  },
  groupedPlate: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  aroundYouPlate: {
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  aroundYouRow: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
  },
  aroundYouIconBox: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  aroundYouText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  distanceBadge: {
    paddingHorizontal: space['2'],
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
    flexShrink: 0,
  },
  distanceText: {
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
    fontSize: 12,
    lineHeight: 16,
  },
  aroundYouFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
    paddingHorizontal: space['1'],
    paddingVertical: space['1'],
  },
  menuIconBadge: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colophon: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space['3'],
    gap: space['1'],
  },
  makerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    alignSelf: 'flex-start',
    minHeight: 32,
  },
  makerMark: {
    width: 24,
    height: 24,
  },
  colophonLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space['1'],
  },
  colophonLinkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  colophonLinkBtn: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: space['1'],
  },
});
