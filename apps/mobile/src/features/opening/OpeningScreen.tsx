/**
 * The opening: six pages, one per word, swiped with the platform's own paging scroll
 * (docs/ui/DESIGN.md sections 9.7 and 11). Five stand on ink; the last turns to paper and hands
 * off to the archive. "Skip to the archive" is on screen throughout, nothing is timed, and each
 * page scrolls on its own so the system's largest text size never traps content off screen.
 *
 * Router-free: the route file supplies where Skip, a record link and a contents row go.
 */
import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { semanticDestinationById } from '@repo/public-contracts/destinations';

import { CitationLink } from '@/features/entity/CitationLink';
import { createRuntimeEntityDataDeps, type EntityDataDeps } from '@/features/entity/dataClient';
import {
  buildEntityAnatomyInputs,
  buildEntityAnatomyPlace,
} from '@/features/entity/entity-anatomy-facts';
import { isQuietRecord } from '@/features/entity/entity-view-model';
import { humanizeToken } from '@/features/entity/format';
import type { Entity } from '@/features/entity/types';
import { useEntityDetail } from '@/features/entity/useEntityDetail';
import { MAP_ACCENT, MAP_INK, MAP_INK_MUTED } from '@/features/map/map-plate-ink';
import {
  Accent,
  Button,
  CHROME_MAX_FONT_SCALE,
  Chip,
  EvidenceGrade,
  ExhibitFrame,
  Image,
  LedgerRow,
  Link,
  Logo,
  MIN_TOUCH_TARGET,
  NavIcon,
  Receipt,
  Text,
  brandCore,
  radius,
  space,
  typeScale,
  useAnnounceOnChange,
  useReduceMotion,
  useThemeColors,
  type NavIconName,
} from '@/ui';
import {
  triggerLightImpact,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '@/lib/haptics';
import { locateNearMe } from '@/lib/spatial';
import { storyDisplayImageUrl } from '@/lib/story-image';
import { OpeningFilmPlayer } from './OpeningFilmPlayer';
import {
  OPENING_ARCHIVE_SENTENCE,
  OPENING_DECADE_INTERVAL_MS,
  OPENING_DECADE_STEP,
  OPENING_END_YEAR,
  OPENING_SCENES,
  OPENING_SKIP_LABEL,
  OPENING_START_YEAR,
  OPENING_TAGLINE,
  OPENING_TOWN_PROMPT,
  OPENING_TRY_TOWNS,
  OPENING_USE_LOCATION_LABEL,
  type OpeningScene,
} from './opening-scenes';
import {
  lookUpTown,
  normalizeTown,
  TOWN_MAX_LENGTH,
  type TownAnswer,
  type TownTransport,
} from './town-lookup';

export type OpeningScreenProps = {
  /** Skip, or the last page's way in. */
  readonly onDone: () => void;
  readonly onOpenRecord: (entityId: string) => void;
  /** A contents row on the last page. */
  readonly onOpenRoute: (route: `/${string}`) => void;
  /** The last page has been reached: the opening counts as seen. */
  readonly onReachedEnd?: () => void;
  /** Starts in the native documentary film by default unless Reduce Motion is enabled. */
  readonly initialMode?: 'film' | 'scenes';
  /** Guard StatusBar overrides so screens pushed on top keep their own theme icons on Android. */
  readonly isFocused?: boolean;
};

/**
 * A record may stand for a scene only when it is photographed, evidenced better than thinly, not
 * harm-adjacent and not a person (the archive treats a person with no recorded death as living).
 * The web applies the same rules to its picks; a record that fails shows the word and the
 * sentence with no exhibit.
 */
export function isOpeningEligible(entity: Entity): boolean {
  return (
    entity.kind !== 'person' &&
    entity.primaryImage !== undefined &&
    !isQuietRecord(entity) &&
    buildEntityAnatomyInputs(entity).evidenceTier !== 'low'
  );
}

function SceneWord({ scene }: { readonly scene: OpeningScene }) {
  return (
    <Text variant="display" isHeading accessibilityLabel={scene.heading} style={styles.onInk}>
      {scene.prefix ? (
        <>
          <Accent onInk>{scene.prefix}</Accent>
          {scene.heading.slice(scene.prefix.length)}
        </>
      ) : (
        scene.heading
      )}
    </Text>
  );
}

/**
 * Archive span counter on Scene 1: steps smoothly by decades from 1619 to 2026 over ~2.4s while
 * Scene 1 is active, and settles immediately at "1619 to 2026" when Reduce Motion is enabled.
 */
function DecadeCounter({
  active,
  reduceMotion,
}: {
  readonly active: boolean;
  readonly reduceMotion: boolean;
}) {
  const [year, setYear] = useState(OPENING_START_YEAR);
  const done = year >= OPENING_END_YEAR;
  const settled = reduceMotion || done;

  useEffect(() => {
    if (reduceMotion || !active || done) return;
    const timer = setInterval(() => {
      setYear((current) => Math.min(OPENING_END_YEAR, current + OPENING_DECADE_STEP));
    }, OPENING_DECADE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [active, reduceMotion, done]);

  const display = settled ? `${OPENING_START_YEAR} to ${OPENING_END_YEAR}` : String(year);

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Archive span: ${OPENING_START_YEAR} to ${OPENING_END_YEAR}`}
      style={styles.decadeRow}
      testID="opening-decade-counter"
    >
      <View
        style={[styles.decadeRule, { backgroundColor: MAP_ACCENT }]}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
      <View style={styles.decadeText}>
        <Text variant="meta" style={styles.decadeKicker}>
          Archive span
        </Text>
        <Text variant="title" isHeading={false} style={styles.decadeValue}>
          {display}
        </Text>
      </View>
    </View>
  );
}

/** One record on a paper slip: its photograph, its name, where it is, and one claim. */
function RecordSlip({
  recordId,
  deps,
  onOpenRecord,
}: {
  readonly recordId: string;
  readonly deps: EntityDataDeps | undefined;
  readonly onOpenRecord: (entityId: string) => void;
}) {
  const theme = useThemeColors();
  const { state } = useEntityDetail(recordId, deps);
  const entity = deps && state.kind === 'ready' ? state.result.entity : undefined;
  if (!entity || !isOpeningEligible(entity)) return null;

  const image = entity.primaryImage!;
  const place = buildEntityAnatomyPlace(entity);
  const claim = entity.claims[0];

  return (
    <View style={[styles.slip, { backgroundColor: theme.canvas }]} testID="opening-record-slip">
      <ExhibitFrame
        kind="photograph"
        basis="date not on record"
        receipt={image.credit ? <Receipt source={image.credit} /> : undefined}
      >
        <Image
          source={storyDisplayImageUrl(image.url, 400)}
          alt={image.alt ?? entity.displayName}
          aspectRatio={3 / 2}
          fallback={{ entityName: entity.displayName, reason: 'pending-rights-review' }}
        />
      </ExhibitFrame>
      <Link
        href={`/entity/${entity.id}`}
        textRole="title"
        onPress={() => onOpenRecord(entity.id)}
        accessibilityHint="Opens the record"
      >
        {entity.displayName}
      </Link>
      {place ? (
        <Text variant="bodySmall" colorRole="inkMuted">
          {entity.jurisdictionLabel.trim() || place.label}, shown at {place.precision ?? 'city'}{' '}
          precision.
        </Text>
      ) : null}
      {claim ? (
        <View style={styles.claim}>
          <Text
            variant="caption"
            colorRole="inkMuted"
            style={{ letterSpacing: 0.6, textTransform: 'uppercase' }}
          >
            {humanizeToken(claim.predicate)}
          </Text>
          <Text variant="editorial">{claim.object}</Text>
          <Receipt
            {...(claim.citation
              ? { link: <CitationLink citation={claim.citation} isOnline /> }
              : { source: 'No source citation is available for this claim.' })}
            grade={<EvidenceGrade tier={claim.confidenceLevel} />}
          />
        </View>
      ) : null}
    </View>
  );
}

/** The town field: typed text or 1-tap on-device location handoff to the Archive map. */
function TownSlip({
  transport,
  onOpenRecord,
  onOpenNearbyArchive,
}: {
  readonly transport: TownTransport | undefined;
  readonly onOpenRecord: (entityId: string) => void;
  readonly onOpenNearbyArchive: () => void;
}) {
  const theme = useThemeColors();
  const [draft, setDraft] = useState('');
  const [asked, setAsked] = useState<string | undefined>(undefined);
  const [answer, setAnswer] = useState<TownAnswer | 'loading' | undefined>(undefined);
  const [locating, setLocating] = useState(false);
  const [locationFeedback, setLocationFeedback] = useState<string | null>(null);
  // The latest question wins; an answer to an earlier one, or to a page that has gone, is dropped.
  const latest = useRef(0);
  useEffect(
    () => () => {
      latest.current = -1;
    },
    [],
  );

  function runLookup(raw: string) {
    const town = normalizeTown(raw);
    if (!town || !transport) return;
    Keyboard.dismiss();
    setLocationFeedback(null);
    const ticket = (latest.current += 1);
    setAsked(town);
    setAnswer('loading');
    void lookUpTown(transport, town).then((next) => {
      if (latest.current === ticket) setAnswer(next);
    });
  }

  function submit() {
    runLookup(draft);
  }

  function handleTryTown(town: string) {
    triggerSelectionHaptic();
    setDraft(town);
    runLookup(town);
  }

  async function handleUseMyLocation() {
    triggerLightImpact();
    Keyboard.dismiss();
    setLocationFeedback(null);
    setLocating(true);
    const outcome = await locateNearMe();
    if (latest.current === -1) return;
    setLocating(false);
    if (outcome.kind === 'ok') {
      triggerSuccessHaptic();
      onOpenNearbyArchive();
      return;
    }
    triggerWarningHaptic();
    setLocationFeedback(outcome.message);
  }

  // iOS ignores the live region below, so the settled answer is also announced.
  const settled = answer && answer !== 'loading' ? answer : undefined;
  useAnnounceOnChange(
    locationFeedback ??
      (settled?.kind === 'found'
        ? `${settled.records.length} ${settled.records.length === 1 ? 'record names' : 'records name'} ${asked}`
        : settled?.kind === 'none'
          ? `No record names ${asked} yet. That means it isn’t researched yet, not that nothing happened there.`
          : settled?.kind === 'failed'
            ? 'The archive didn’t answer. Check the connection and try again.'
            : null),
  );

  return (
    <View style={[styles.slip, { backgroundColor: theme.canvas }]} testID="opening-town-slip">
      <Text variant="bodyEmphasis" nativeID="opening-town-label">
        {OPENING_TOWN_PROMPT}
      </Text>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={submit}
        returnKeyType="search"
        placeholder="A town or city"
        placeholderTextColor={theme.inkMuted}
        accessibilityLabel="Town"
        accessibilityLabelledBy="opening-town-label"
        maxLength={TOWN_MAX_LENGTH}
        autoCorrect={false}
        autoCapitalize="words"
        // No autofill, no suggestions: what is typed is the whole input.
        autoComplete="off"
        textContentType="none"
        spellCheck={false}
        style={[styles.input, { color: theme.ink, borderColor: theme.borderControl }]}
        testID="opening-town-input"
      />
      <View style={styles.trySection}>
        <Text variant="caption" colorRole="inkMuted">
          Try a place
        </Text>
        <View style={styles.tryRow}>
          {OPENING_TRY_TOWNS.map((town) => (
            <Chip
              key={town}
              label={town}
              selected={asked === town}
              onPress={() => handleTryTown(town)}
              accessibilityLabel={`Try ${town}`}
              accessibilityHint={`Looks up archive records for ${town}`}
              testID={`opening-try-town-${town.toLowerCase()}`}
            />
          ))}
        </View>
      </View>
      <View style={styles.townActions}>
        <Button
          label="Look it up"
          variant="primary"
          density="compact"
          disabled={!normalizeTown(draft) || !transport}
          loading={answer === 'loading'}
          onPress={submit}
        />
        <Button
          label={OPENING_USE_LOCATION_LABEL}
          variant="secondary"
          density="compact"
          loading={locating}
          disabled={locating}
          onPress={() => void handleUseMyLocation()}
          accessibilityHint="Finds documented history near you and opens the archive map"
          testID="opening-use-location"
        />
      </View>
      <Text variant="caption" colorRole="inkMuted">
        Typed towns search the archive once and aren’t kept. Your location stays on this device and
        is never sent to a server.
      </Text>

      <View accessibilityLiveRegion="polite" style={styles.answer}>
        {locationFeedback ? (
          <Text variant="bodySmall" colorRole="inkMuted" testID="opening-location-feedback">
            {locationFeedback}
          </Text>
        ) : null}
        {answer && answer !== 'loading' && answer.kind === 'found' ? (
          <>
            <Text variant="bodyEmphasis">Records that name {asked}</Text>
            {answer.records.map((record) => (
              <Link
                key={record.id}
                href={`/entity/${record.id}`}
                textRole="body"
                onPress={() => onOpenRecord(record.id)}
                accessibilityHint="Opens the record"
              >
                {record.name}
              </Link>
            ))}
          </>
        ) : null}
        {answer && answer !== 'loading' && answer.kind === 'none' ? (
          <Text variant="body">
            No record names {asked} yet. That means it isn’t researched yet, not that nothing
            happened there.
          </Text>
        ) : null}
        {answer && answer !== 'loading' && answer.kind === 'failed' ? (
          <Text variant="body">The archive didn’t answer. Check the connection and try again.</Text>
        ) : null}
      </View>
    </View>
  );
}

const CONTENTS: readonly {
  readonly title: string;
  readonly route: `/${string}`;
  readonly icon: NavIconName;
  readonly line: string;
}[] = [
  {
    title: 'Archive',
    route: '/archive',
    icon: 'explore',
    line: [
      semanticDestinationById('explore')?.description,
      semanticDestinationById('records')?.description,
    ]
      .filter(Boolean)
      .join(' '),
  },
  ...(['stories', 'data', 'memorial'] as const).map((id) => {
    const destination = semanticDestinationById(id)!;
    return {
      title: destination.label,
      route: destination.path as `/${string}`,
      icon: destination.icon as NavIconName,
      line: destination.description ?? '',
    };
  }),
  {
    title: 'Inventions & Models',
    route: '/exhibits',
    icon: 'invention',
    line: 'Interactive patent models and spatial plates built from primary filings.',
  },
];

/**
 * Android ignores ScrollView's `automaticallyAdjustKeyboardInsets`, so the pager needs
 * KeyboardAvoidingView (`height`) to keep the town input and submit button above the IME;
 * iOS keeps `behavior` undefined to avoid double-padding on top of `automaticallyAdjustKeyboardInsets`.
 */
export function openingKeyboardAvoidingBehavior(
  os: typeof Platform.OS = Platform.OS,
): 'height' | undefined {
  return os === 'android' ? 'height' : undefined;
}

export function OpeningScreen({
  onDone,
  onOpenRecord,
  onOpenRoute,
  onReachedEnd,
  initialMode,
  isFocused = true,
}: OpeningScreenProps) {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  const [filmFailed, setFilmFailed] = useState(false);
  const [mode, setMode] = useState<'film' | 'scenes'>(
    () => initialMode ?? (reduceMotion ? 'scenes' : 'film'),
  );
  const showFilm = mode === 'film' && !reduceMotion && !filmFailed;
  const [deps, setDeps] = useState<EntityDataDeps | undefined>(undefined);
  useEffect(() => {
    let live = true;
    createRuntimeEntityDataDeps().then(
      (resolved) => live && setDeps(resolved),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  const lastIndex = OPENING_SCENES.length - 1;
  const onInk = page < lastIndex;
  const scene = OPENING_SCENES[page]!;
  useEffect(() => {
    if (page === lastIndex) onReachedEnd?.();
  }, [page, lastIndex, onReachedEnd]);

  function goTo(index: number) {
    const next = Math.min(lastIndex, Math.max(0, index));
    // Reduce motion: the page is simply there, with no slide.
    pager.current?.scrollTo({ x: next * width, animated: !reduceMotion });
    // Unconditional: a programmatic scroll is not guaranteed a momentum event, and pages other
    // than `page` are hidden from assistive tech.
    setPage(next);
  }
  function handleSettle(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setPage(Math.round(event.nativeEvent.contentOffset.x / Math.max(1, width)));
  }

  if (showFilm) {
    return (
      <View style={[styles.root, { backgroundColor: brandCore.ebonyInk }]}>
        {isFocused ? <StatusBar style="light" /> : null}
        <OpeningFilmPlayer
          onSkip={onDone}
          onSwitchToScenes={() => setMode('scenes')}
          onOpenNearbyArchive={() => onOpenRoute('/archive')}
          onFinished={onReachedEnd}
          onPlaybackError={() => {
            setFilmFailed(true);
            setMode('scenes');
          }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: brandCore.ebonyInk }]}>
      {isFocused ? <StatusBar style={onInk ? 'light' : 'auto'} /> : null}
      <View
        style={[
          styles.top,
          { paddingTop: insets.top + space['2'] },
          onInk ? undefined : { backgroundColor: theme.canvas },
        ]}
      >
        <View
          accessible
          accessibilityRole="text"
          accessibilityLabel={`Scene ${page + 1} of ${OPENING_SCENES.length}: ${scene.heading}`}
          style={styles.ticks}
          testID="opening-position"
        >
          {OPENING_SCENES.map((item, index) => (
            <View
              key={item.id}
              style={[
                styles.tick,
                {
                  backgroundColor:
                    index === page ? MAP_ACCENT : onInk ? MAP_INK_MUTED : theme.borderControl,
                },
              ]}
            />
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={OPENING_SKIP_LABEL}
          onPress={onDone}
          style={styles.skip}
          testID="opening-skip"
        >
          <Text
            variant="bodySmall"
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
            style={{ color: onInk ? MAP_INK : theme.accent }}
          >
            {OPENING_SKIP_LABEL}
          </Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.pagerContainer}
        behavior={openingKeyboardAvoidingBehavior()}
        testID="opening-keyboard-avoiding"
      >
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onMomentumScrollEnd={handleSettle}
          testID="opening-pager"
        >
          {OPENING_SCENES.map((item, index) => (
            <ScrollView
              key={item.id}
              style={[
                { width },
                index === lastIndex ? { backgroundColor: theme.canvas } : undefined,
              ]}
              contentContainerStyle={styles.page}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              // The town field sits low on its page; without this the keyboard covers it on iOS.
              automaticallyAdjustKeyboardInsets
              // Only the page on screen is read; the others are a swipe away, not in the way.
              accessibilityElementsHidden={index !== page}
              importantForAccessibility={index === page ? 'auto' : 'no-hide-descendants'}
            >
              {item.kind === 'country' ? (
                <>
                  <Logo variant="lockup" size={220} />
                  <Text variant="headline" isHeading>
                    {OPENING_TAGLINE}
                  </Text>
                  <Text variant="editorial">{OPENING_ARCHIVE_SENTENCE}</Text>
                  <View>
                    {CONTENTS.map((row, rowIndex) => (
                      <LedgerRow
                        key={row.route}
                        title={row.title}
                        summary={row.line}
                        leading={<NavIcon name={row.icon} size={20} />}
                        showChevron
                        showDivider={rowIndex < CONTENTS.length - 1}
                        onPress={() => onOpenRoute(row.route)}
                      />
                    ))}
                  </View>
                </>
              ) : (
                <>
                  {item.kind === 'word' ? (
                    <View style={styles.wordmark}>
                      <Logo variant="lockup" size={144} forceScheme="dark" />
                    </View>
                  ) : null}
                  {item.travelLabel ? (
                    <View style={styles.travelRow} testID={`opening-travel-${item.id}`}>
                      <View
                        style={[styles.travelRule, { backgroundColor: MAP_ACCENT }]}
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                      />
                      <Text variant="meta" style={styles.travelText}>
                        {item.travelLabel}
                      </Text>
                    </View>
                  ) : null}
                  <SceneWord scene={item} />
                  {item.kind === 'word' ? (
                    <DecadeCounter active={page === 0} reduceMotion={reduceMotion} />
                  ) : null}
                  {item.sentence ? (
                    <Text variant="editorial" style={styles.onInk}>
                      {item.sentence}
                    </Text>
                  ) : null}
                  {item.kind === 'word' && !reduceMotion && !filmFailed ? (
                    <View style={styles.watchFilmRow}>
                      <Button
                        label="Watch opening film"
                        variant="secondary"
                        density="compact"
                        onPress={() => {
                          triggerLightImpact();
                          setMode('film');
                        }}
                        accessibilityHint="Plays the documentary opening film"
                        testID="opening-watch-film"
                      />
                    </View>
                  ) : null}
                  {item.kind === 'record' && item.recordId ? (
                    <RecordSlip recordId={item.recordId} deps={deps} onOpenRecord={onOpenRecord} />
                  ) : null}
                  {item.kind === 'town' ? (
                    <TownSlip
                      transport={deps?.transport}
                      onOpenRecord={onOpenRecord}
                      onOpenNearbyArchive={() => onOpenRoute('/archive')}
                    />
                  ) : null}
                </>
              )}
            </ScrollView>
          ))}
        </ScrollView>
      </KeyboardAvoidingView>

      <View
        style={[
          styles.bottom,
          {
            paddingBottom: insets.bottom + space['2'],
            backgroundColor: theme.canvas,
            borderTopColor: theme.border,
          },
        ]}
        testID="opening-footer"
      >
        <View style={styles.bottomLeft}>
          {page > 0 ? (
            <Button
              label="Back"
              variant="ghost"
              density="compact"
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              accessibilityLabel={`Back to ${OPENING_SCENES[page - 1]!.heading}`}
              onPress={() => goTo(page - 1)}
              testID="opening-back"
            />
          ) : null}
        </View>
        <Text
          variant="meta"
          colorRole="inkMuted"
          maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
          style={styles.stepCounter}
          testID="opening-step-counter"
        >
          {`${page + 1} / ${OPENING_SCENES.length}`}
        </Text>
        <View style={styles.bottomRight}>
          {page < lastIndex ? (
            <Button
              label="Next"
              variant="accent"
              density="compact"
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              accessibilityLabel={`Next: ${OPENING_SCENES[page + 1]!.heading}`}
              onPress={() => goTo(page + 1)}
              testID="opening-next"
            />
          ) : (
            <Button
              label="Enter the archive"
              variant="primary"
              density="compact"
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              onPress={onDone}
              testID="opening-enter"
            />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pagerContainer: { flex: 1 },
  onInk: { color: MAP_INK },
  top: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
    paddingHorizontal: space['4'],
  },
  ticks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    minHeight: MIN_TOUCH_TARGET,
  },
  tick: { width: space['6'], height: 2 },
  skip: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
  },
  page: {
    gap: space['4'],
    paddingHorizontal: space['4'],
    paddingTop: space['6'],
    paddingBottom: space['8'],
  },
  slip: {
    gap: space['3'],
    padding: space['3'],
  },
  wordmark: {
    alignItems: 'flex-start',
  },
  decadeRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: space['3'],
  },
  decadeRule: {
    width: 2,
  },
  decadeText: {
    gap: space['1'],
  },
  decadeKicker: {
    color: MAP_INK_MUTED,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  decadeValue: {
    color: MAP_INK,
    fontVariant: ['tabular-nums'],
  },
  watchFilmRow: {
    alignItems: 'flex-start',
    paddingTop: space['1'],
  },
  travelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  travelRule: {
    width: space['4'],
    height: 1.5,
  },
  travelText: {
    color: MAP_ACCENT,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  claim: {
    gap: space['2'],
  },
  input: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space['3'],
    fontSize: typeScale.body.size,
  },
  trySection: {
    gap: space['2'],
  },
  tryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
  },
  townActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space['2'],
  },
  answer: { gap: space['1'] },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
    paddingHorizontal: space['4'],
    paddingTop: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bottomLeft: {
    minWidth: 72,
    alignItems: 'flex-start',
  },
  stepCounter: {
    fontVariant: ['tabular-nums'],
  },
  bottomRight: {
    flexShrink: 0,
    alignItems: 'flex-end',
  },
});
