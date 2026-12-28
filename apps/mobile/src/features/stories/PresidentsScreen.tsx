/**
 * `/presidents`: Clean, hairline-ruled Archival Folio index for iOS & Android.
 *
 * - Default sort is most recent to oldest (Donald Trump 45th & 47th first, Joe Biden 46th
 *   second, down to George Washington 1st) via `parsePresidentTermYears`.
 * - Compact single-row controls (Sort picker, Area picker, Structural/Equal lens, Method
 *   disclosure) keep 5+ presidents immediately visible above the fold.
 * - Each row pairs portrait, compact ordinal/term, 12-segment micro-bar, and tabular score.
 *   Tapping a row navigates natively to `/presidents/[slug]`; tapping the score opens the
 *   quick `PresidentScorecardSheet` inspector with prev/next stepping.
 */
import { useCallback, useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image as ExpoImage } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';
import {
  IMPACT_VECTORS,
  INSTRUMENT_TIERS,
  PRESIDENTIAL_ERAS,
  SCORE_SHORT,
  VECTOR_DOMAIN_WEIGHTS,
  formatSignedScore,
  getPresidentialScoreBreakdown,
  selectScoreView,
  type ImpactVectorKey,
  type PresidentialScoreBreakdown,
  type ScoringLens,
  type VectorScoreState,
} from '@repo/domain/presidents';
import {
  Button,
  Divider,
  EditorialSkeleton,
  EmptyState,
  MIN_TOUCH_TARGET,
  Notice,
  ScreenCanvas,
  SearchField,
  Segmented,
  Text,
  layoutWidthBreakpoints,
  linesForFontScale,
  radius,
  space,
  useBackDismiss,
  useConfidenceColors,
  useLayoutSize,
  useScreenScrollInsets,
  useStatusColors,
  useThemeColors,
} from '@/ui';
import { triggerLightImpact, triggerSelectionHaptic } from '@/lib/haptics';
import { storyDisplayImageUrl } from '@/lib/story-image';
import { plainRangeText } from '../record-facts/record-facts';
import { frontSafeCover } from './cover-safety';
import { collectionMembers } from './story-client';
import { storyHref } from './story-index';
import { useStoryList } from './use-stories';
import { PresidentScorecardSheet } from './PresidentScorecardSheet';
import { PresidentsFundingView } from './PresidentsFundingView';
import { BUNDLED_PRESIDENT_STORIES, type PresidentsViewMode } from './presidents-offline-roster';
import {
  PRESIDENTIAL_CHROME_ICONS,
  PRESIDENTIAL_VECTOR_ICONS,
  parsePresidentTermYears,
  resolveBandTonePalette,
  resolveEnslavementPalette,
  resolveVectorStatePalette,
  vectorChipLabel,
  type ChromeIconSpec,
  type ParsedTermYears,
  type VectorIconSpec,
} from './presidential-vector-icons';

type SortMode = 'newest' | 'oldest' | 'highest_index' | 'lowest_index' | 'most_harms';
type FilterMode = 'all' | 'enslaved_any' | ImpactVectorKey;
type ActivePicker = 'sort' | 'area' | null;

type EnrichedPresident = {
  readonly president: StoryListItemV1;
  readonly scorecard: PresidentialScoreBreakdown | undefined;
  readonly term: ParsedTermYears;
  readonly position: number;
};

const SORT_OPTIONS: readonly { readonly id: SortMode; readonly label: string }[] = [
  { id: 'newest', label: 'Most recent' },
  { id: 'oldest', label: 'Oldest' },
  { id: 'highest_index', label: 'Highest score' },
  { id: 'lowest_index', label: 'Lowest score' },
  { id: 'most_harms', label: 'Most harms' },
];

const SCALE_LEGEND: readonly {
  readonly state: 2 | 1 | 0 | -1 | -2 | 'no_documented_action' | 'not_applicable';
  readonly glyph: string;
  readonly label: string;
}[] = [
  { state: 2, glyph: '+2', label: 'Structural advance' },
  { state: 1, glyph: '+1', label: 'Targeted progress' },
  { state: 0, glyph: '0', label: 'Mixed record' },
  { state: -1, glyph: '-1', label: 'Rollback' },
  { state: -2, glyph: '-2', label: 'Structural harm' },
  { state: 'no_documented_action', glyph: '·', label: 'No major act' },
  { state: 'not_applicable', glyph: 'n/a', label: 'Out of era' },
];

function compactOrdinal(positionLabel: string | undefined, position: number): string {
  const cleaned = (positionLabel ?? '')
    .replace(/\s+president$/i, '')
    .replace(/\band\b/gi, '&')
    .trim();
  if (cleaned) return cleaned;
  return position > 0 ? `#${position}` : '';
}

function microSegmentColor(
  state: VectorScoreState,
  theme: ReturnType<typeof useThemeColors>,
  confidence: ReturnType<typeof useConfidenceColors>,
  status: ReturnType<typeof useStatusColors>,
): { readonly color: string; readonly opacity: number } {
  if (state === 2) return { color: confidence.high.border, opacity: 1 };
  if (state === 1) return { color: confidence.high.border, opacity: 0.48 };
  if (state === 0) return { color: status.warning.border, opacity: 0.9 };
  if (state === -1) return { color: status.error.border, opacity: 0.48 };
  if (state === -2) return { color: status.error.border, opacity: 1 };
  if (state === 'not_applicable') return { color: theme.border, opacity: 0.35 };
  return { color: theme.borderControl, opacity: 0.65 };
}

function NativeGlyph({
  spec,
  size,
  color,
}: {
  readonly spec: ChromeIconSpec | VectorIconSpec;
  readonly size: number;
  readonly color: string;
}) {
  if (Platform.OS === 'ios') {
    return (
      <SymbolView
        name={spec.sf}
        size={size}
        type="monochrome"
        tintColor={color}
        resizeMode="scaleAspectFit"
        fallback={<Ionicons name={spec.ion} size={size} color={color} />}
      />
    );
  }
  return <Ionicons name={spec.ion} size={size} color={color} />;
}

/**
 * 44x56 top-aligned archival portrait with 3-stage fallback:
 * 1) Resized Wikimedia Commons thumbnail (`storyDisplayImageUrl(url, 56, width)`)
 * 2) Original `cover.url` if the thumbnail fails
 * 3) Clean ordinal numeral plate (`46`, `44`, `16`) if both fail or no portrait exists
 */
function PresidentPortrait({ president }: { readonly president: StoryListItemV1 }) {
  const theme = useThemeColors();
  const cover = frontSafeCover(president);
  const [stage, setStage] = useState<'thumb' | 'original' | 'fallback'>('thumb');

  const ordinalNumber =
    president.collection?.position !== undefined ? String(president.collection.position) : '';

  const frameStyle = [
    styles.portraitFrame,
    {
      backgroundColor: theme.surfaceRaised,
      borderColor: theme.border,
    },
  ];

  const thumbUrl = cover ? storyDisplayImageUrl(cover.url, 56, cover.width) : undefined;
  const activeUrl =
    !cover || stage === 'fallback' ? undefined : stage === 'thumb' ? thumbUrl : cover.url;

  if (!cover || !activeUrl) {
    return (
      <View
        style={frameStyle}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID={`president-portrait-fallback-${president.slug}`}
      >
        <Text
          variant="meta"
          colorRole="inkMuted"
          maxFontSizeMultiplier={1.2}
          style={styles.tabular}
        >
          {ordinalNumber || 'P'}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={frameStyle}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={`president-portrait-${president.slug}`}
    >
      <ExpoImage
        source={activeUrl}
        alt={cover.alt}
        contentFit="cover"
        contentPosition="top"
        transition={150}
        style={StyleSheet.absoluteFill}
        onError={() => {
          if (stage === 'thumb' && thumbUrl && thumbUrl !== cover.url) {
            setStage('original');
          } else {
            setStage('fallback');
          }
        }}
      />
    </View>
  );
}

function PresidentLedgerRow({
  item,
  lens,
  activeFilter,
  onOpenRecord,
  onInspect,
}: {
  readonly item: EnrichedPresident;
  readonly lens: ScoringLens;
  readonly activeFilter: FilterMode;
  readonly onOpenRecord: (president: StoryListItemV1) => void;
  readonly onInspect: (slug: string, vector: ImpactVectorKey | null) => void;
}) {
  const theme = useThemeColors();
  const confidence = useConfidenceColors();
  const status = useStatusColors();
  const { fontScale } = useWindowDimensions();

  const { president, scorecard, position } = item;
  const score = scorecard ? selectScoreView(scorecard, lens) : undefined;
  const bandPalette = score
    ? resolveBandTonePalette(score.bandTone, theme, confidence, status)
    : undefined;
  const enslavement = scorecard
    ? resolveEnslavementPalette(scorecard.enslavementFlag, theme, confidence)
    : null;

  const ordinal = compactOrdinal(president.collection?.positionLabel, position);
  const years = plainRangeText(president.eraLabel);
  const metaLine = [ordinal, years].filter(Boolean).join(' · ');

  const activeVector: ImpactVectorKey | null =
    activeFilter !== 'all' && activeFilter !== 'enslaved_any' ? activeFilter : null;
  const focusedCell = activeVector ? scorecard?.cellsByKey[activeVector] : undefined;

  return (
    <View style={styles.rowWrap} testID={`president-card-${president.slug}`}>
      <View style={styles.rowMain}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[
            president.title,
            metaLine,
            score ? `score ${formatSignedScore(score.netIndex)}` : undefined,
            enslavement ? enslavement.label : undefined,
            'Open full record',
          ]
            .filter(Boolean)
            .join(', ')}
          onPress={() => {
            triggerLightImpact();
            onOpenRecord(president);
          }}
          style={({ pressed }) => [
            styles.rowBodyPressable,
            { backgroundColor: pressed ? theme.surfacePressed : 'transparent' },
          ]}
          testID={`president-row-${president.slug}`}
        >
          <PresidentPortrait key={president.slug} president={president} />

          <View style={styles.rowIdentity}>
            {metaLine ? (
              <Text
                variant="meta"
                colorRole="inkMuted"
                numberOfLines={linesForFontScale(1, fontScale, 2)}
                style={styles.rowMeta}
              >
                {metaLine}
              </Text>
            ) : null}

            <Text
              variant="bodyEmphasis"
              numberOfLines={linesForFontScale(1, fontScale, 2)}
              testID={`president-name-${president.slug}`}
            >
              {president.title}
            </Text>

            {scorecard ? (
              <View style={styles.microRow}>
                <View style={styles.microStrip} accessibilityElementsHidden>
                  {scorecard.cells.map((cell) => {
                    const seg = microSegmentColor(cell.state, theme, confidence, status);
                    const isFocused = activeVector === cell.vector;
                    return (
                      <View
                        key={cell.vector}
                        style={[
                          styles.microSeg,
                          {
                            backgroundColor: seg.color,
                            opacity: seg.opacity,
                            borderWidth: isFocused ? 1 : 0,
                            borderColor: theme.ink,
                          },
                        ]}
                      />
                    );
                  })}
                </View>
                <Text
                  variant="meta"
                  colorRole="inkMuted"
                  numberOfLines={1}
                  style={styles.rowCountText}
                >
                  {scorecard.documentedCount}/{scorecard.eraApplicableCount} areas
                </Text>
              </View>
            ) : null}

            {enslavement ? (
              <View
                style={styles.enslavementInline}
                testID={`president-enslavement-${president.slug}`}
              >
                <NativeGlyph
                  spec={PRESIDENTIAL_CHROME_ICONS.enslavement}
                  size={11}
                  color={status.error.fg}
                />
                <Text
                  variant="meta"
                  numberOfLines={1}
                  style={[styles.enslavementInlineText, { color: status.error.fg }]}
                >
                  {enslavement.label}
                </Text>
              </View>
            ) : null}

            {focusedCell?.assessment ? (
              <Text
                variant="caption"
                colorRole="ink"
                numberOfLines={linesForFontScale(1, fontScale, 2)}
                style={styles.matchLine}
              >
                <Text variant="caption" style={styles.boldText}>
                  {vectorChipLabel(focusedCell.vector)} ({SCORE_SHORT[focusedCell.state]}):
                </Text>{' '}
                {focusedCell.assessment.act} ({focusedCell.assessment.year})
              </Text>
            ) : null}
          </View>
        </Pressable>

        {score && bandPalette ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Inspect ${president.title} evidence breakdown. ${lens === 'structural' ? 'Structural' : 'Equal weight'} score ${formatSignedScore(score.netIndex)}, plus ${score.advances} advances, minus ${score.harms} harms.`}
            onPress={() => {
              triggerSelectionHaptic();
              onInspect(president.slug, activeVector);
            }}
            style={({ pressed }) => [
              styles.rowScoreCol,
              { backgroundColor: pressed ? theme.surfacePressed : 'transparent' },
            ]}
            testID={`president-score-plate-${president.slug}`}
          >
            <Text
              variant="title"
              maxFontSizeMultiplier={1.25}
              style={[styles.rowScoreNum, { color: bandPalette.fg }]}
            >
              {formatSignedScore(score.netIndex)}
            </Text>
            <View style={styles.splitRow}>
              <Text
                variant="meta"
                maxFontSizeMultiplier={1.15}
                style={[styles.splitNum, { color: confidence.high.fg }]}
              >
                +{score.advances}
              </Text>
              <Text variant="meta" maxFontSizeMultiplier={1.15} colorRole="inkMuted">
                /
              </Text>
              <Text
                variant="meta"
                maxFontSizeMultiplier={1.15}
                style={[styles.splitNum, { color: status.error.fg }]}
              >
                -{score.harms}
              </Text>
            </View>
          </Pressable>
        ) : null}

        <View style={styles.chevronCol} accessibilityElementsHidden>
          <NativeGlyph
            spec={PRESIDENTIAL_CHROME_ICONS.chevronRight}
            size={13}
            color={theme.inkMuted}
          />
        </View>
      </View>
    </View>
  );
}

export type PresidentsScreenProps = {
  readonly initialView?: PresidentsViewMode;
};

export function PresidentsScreen({ initialView }: PresidentsScreenProps = {}) {
  const insets = useScreenScrollInsets();
  const safeInsets = useSafeAreaInsets();
  const layout = useLayoutSize();
  const isTabletWidth = layout.width >= layoutWidthBreakpoints.medium;
  const theme = useThemeColors();
  const confidence = useConfidenceColors();
  const status = useStatusColors();
  const { state, retry } = useStoryList();

  const [activeView, setActiveView] = useState<PresidentsViewMode>(initialView ?? 'index');
  const [prevInitialView, setPrevInitialView] = useState<PresidentsViewMode | undefined>(
    initialView,
  );
  if (initialView !== prevInitialView) {
    setPrevInitialView(initialView);
    if (initialView) {
      setActiveView(initialView);
    }
  }
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('newest');
  const [lens, setLens] = useState<ScoringLens>('structural');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [explainerOpen, setExplainerOpen] = useState(false);
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);
  const [inspectedSlug, setInspectedSlug] = useState<string | null>(null);
  const [focusVector, setFocusVector] = useState<ImpactVectorKey | null>(null);

  useBackDismiss(activePicker !== null, () => setActivePicker(null));

  const liveMembers = useMemo<readonly StoryListItemV1[]>(() => {
    if (state.kind !== 'ready') return [];
    return collectionMembers(state.result.value.stories, 'presidents');
  }, [state]);

  const isListAvailable = state.kind !== 'loading';
  const isBundledFallback = isListAvailable && liveMembers.length === 0;

  const enrichedPresidents = useMemo<readonly EnrichedPresident[]>(() => {
    if (!isListAvailable) return [];
    const members = isBundledFallback ? BUNDLED_PRESIDENT_STORIES : liveMembers;
    return members.map((president) => {
      const position = president.collection?.position ?? 0;
      return {
        president,
        scorecard: getPresidentialScoreBreakdown(president.slug),
        term: parsePresidentTermYears(president.eraLabel, position),
        position,
      };
    });
  }, [isListAvailable, isBundledFallback, liveMembers]);

  const stats = useMemo(() => {
    let enslavedTotal = 0;
    let totalAssessments = 0;
    const vectorCounts: Record<ImpactVectorKey, number> = {
      freedom: 0,
      voting: 0,
      civil_rights: 0,
      justice: 0,
      courts: 0,
      housing: 0,
      education: 0,
      labor: 0,
      funding: 0,
      military: 0,
      representation: 0,
      health: 0,
    };

    for (const item of enrichedPresidents) {
      const sc = item.scorecard;
      if (!sc) continue;
      if (
        sc.enslavementFlag === 'enslaved_in_office' ||
        sc.enslavementFlag === 'enslaved_before_office'
      ) {
        enslavedTotal += 1;
      }
      totalAssessments += sc.documentedCount;
      for (const cell of sc.cells) {
        if (typeof cell.state === 'number') {
          vectorCounts[cell.vector] += 1;
        }
      }
    }

    return { enslavedTotal, totalAssessments, vectorCounts };
  }, [enrichedPresidents]);

  const visiblePresidents = useMemo(() => {
    const q = query.trim().toLowerCase();

    const filtered = enrichedPresidents.filter(({ president, scorecard }) => {
      if (filter === 'enslaved_any') {
        if (
          scorecard?.enslavementFlag !== 'enslaved_in_office' &&
          scorecard?.enslavementFlag !== 'enslaved_before_office'
        ) {
          return false;
        }
      } else if (filter !== 'all') {
        const cell = scorecard?.cellsByKey[filter];
        if (!cell || typeof cell.state !== 'number') return false;
      }

      if (q) {
        const actsText = scorecard
          ? scorecard.cells
              .map((cell) =>
                cell.assessment
                  ? `${cell.label} ${vectorChipLabel(cell.vector)} ${cell.assessment.act} ${cell.assessment.year} ${cell.assessment.role} ${cell.assessment.note}`
                  : '',
              )
              .join(' ')
          : '';
        const haystack =
          `${president.title} ${president.eraLabel} ${plainRangeText(president.eraLabel)} ${president.collection?.positionLabel ?? ''} ${president.summary} ${actsText}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sort === 'newest') {
        return (
          b.term.latestTermStart - a.term.latestTermStart ||
          b.term.termEnd - a.term.termEnd ||
          b.position - a.position
        );
      }
      if (sort === 'oldest') {
        return a.position - b.position || a.term.termStart - b.term.termStart;
      }
      const aScore = a.scorecard ? selectScoreView(a.scorecard, lens) : undefined;
      const bScore = b.scorecard ? selectScoreView(b.scorecard, lens) : undefined;
      if (sort === 'highest_index') {
        const diff = (bScore?.netIndex ?? -999) - (aScore?.netIndex ?? -999);
        return diff !== 0 ? diff : (bScore?.advances ?? 0) - (aScore?.advances ?? 0);
      }
      if (sort === 'lowest_index') {
        const diff = (aScore?.netIndex ?? 999) - (bScore?.netIndex ?? 999);
        return diff !== 0 ? diff : (bScore?.harms ?? 0) - (aScore?.harms ?? 0);
      }
      const diff = (bScore?.harms ?? 0) - (aScore?.harms ?? 0);
      return diff !== 0 ? diff : (aScore?.netIndex ?? 0) - (bScore?.netIndex ?? 0);
    });

    return sorted;
  }, [enrichedPresidents, filter, query, sort, lens]);

  const hasActiveFilters = query.trim().length > 0 || filter !== 'all' || sort !== 'newest';

  const currentSortLabel = SORT_OPTIONS.find((opt) => opt.id === sort)?.label ?? 'Most recent';
  const currentFilterLabel =
    filter === 'all'
      ? 'All areas'
      : filter === 'enslaved_any'
        ? `Enslaved (${stats.enslavedTotal})`
        : `${vectorChipLabel(filter)} (${stats.vectorCounts[filter]})`;

  const clearFilters = useCallback(() => {
    triggerSelectionHaptic();
    setQuery('');
    setFilter('all');
    setSort('newest');
  }, []);

  const openInspector = useCallback((slug: string, vector: ImpactVectorKey | null = null) => {
    setInspectedSlug(slug);
    setFocusVector(vector);
  }, []);

  const openRecord = useCallback(
    (president: StoryListItemV1) => {
      if (isBundledFallback) {
        openInspector(president.slug, null);
        return;
      }
      router.push(storyHref(president) as never);
    },
    [isBundledFallback, openInspector],
  );

  const openPresidentBySlug = useCallback(
    (slug: string) => {
      if (isBundledFallback) {
        openInspector(slug, null);
        return;
      }
      router.push(`/presidents/${slug}` as never);
    },
    [isBundledFallback, openInspector],
  );

  const closeInspector = useCallback(() => {
    setInspectedSlug(null);
    setFocusVector(null);
  }, []);

  const inspectedIndex = useMemo(
    () =>
      inspectedSlug ? visiblePresidents.findIndex((i) => i.president.slug === inspectedSlug) : -1,
    [visiblePresidents, inspectedSlug],
  );
  const inspectedItem =
    inspectedIndex >= 0
      ? visiblePresidents[inspectedIndex]
      : inspectedSlug
        ? enrichedPresidents.find((i) => i.president.slug === inspectedSlug)
        : undefined;

  const renderItem = useCallback(
    ({ item }: { readonly item: EnrichedPresident }) => (
      <PresidentLedgerRow
        item={item}
        lens={lens}
        activeFilter={filter}
        onOpenRecord={openRecord}
        onInspect={openInspector}
      />
    ),
    [lens, filter, openRecord, openInspector],
  );

  const listHeader = (
    <View style={styles.headerBlock}>
      {/* Compact Masthead + Method Toggle */}
      <View style={styles.mastheadRow}>
        <View style={styles.mastheadText}>
          <Text variant="headline" isHeading>
            Presidents
          </Text>
          <Text variant="caption" colorRole="inkMuted" style={styles.tabular}>
            {isListAvailable
              ? `${enrichedPresidents.length} presidents · 12 impact areas · ${lens === 'structural' ? 'Structural' : 'Equal weight'}`
              : '12 documented impact areas'}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scoring method and summary"
          accessibilityState={{ expanded: explainerOpen }}
          onPress={() => {
            triggerSelectionHaptic();
            setExplainerOpen((prev) => !prev);
          }}
          style={({ pressed }) => [
            styles.methodChip,
            {
              borderColor: explainerOpen ? theme.accent : theme.borderControl,
              backgroundColor: pressed ? theme.surfacePressed : theme.surface,
            },
          ]}
          testID="presidents-explainer-toggle"
        >
          <NativeGlyph
            spec={PRESIDENTIAL_CHROME_ICONS.methodology}
            size={14}
            color={theme.accent}
          />
          <Text variant="caption" colorRole={explainerOpen ? 'accent' : 'ink'}>
            Method
          </Text>
        </Pressable>
      </View>

      {/* Mandatory P-02 Rubric Framing */}
      <Text variant="caption" colorRole="inkMuted" testID="presidents-rubric-note">
        <Text variant="caption" colorRole="ink" style={styles.boldText}>
          Documented-action rubric (not measured causal effect).
        </Text>{' '}
        Weighs documented official acts by legal durability across era-applicable areas.
      </Text>

      {/* Index | Funding Switch */}
      <View style={styles.viewSwitchRow}>
        <Segmented<PresidentsViewMode>
          options={[
            { id: 'index', label: 'Index' },
            { id: 'funding', label: 'Funding' },
          ]}
          value={activeView}
          onChange={setActiveView}
          accessibilityLabel="Presidents view"
          testID="presidents-view-toggle"
        />
      </View>

      {/* Collapsible Method Disclosure (closed by default) */}
      {explainerOpen ? (
        <View
          style={[
            styles.explainerPanel,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
          testID="presidents-explainer-body"
        >
          {isListAvailable ? (
            <Text variant="caption" colorRole="ink" style={styles.tabular}>
              {enrichedPresidents.length} presidents · {IMPACT_VECTORS.length} areas ·{' '}
              {stats.totalAssessments} sourced assessments · {stats.enslavedTotal} who enslaved
              others
            </Text>
          ) : null}

          <Segmented<ScoringLens>
            options={[
              { id: 'structural', label: 'Structural' },
              { id: 'equal', label: 'Equal weight' },
            ]}
            value={lens}
            onChange={setLens}
            accessibilityLabel="Scoring weight lens"
            testID="presidents-lens"
          />

          <Text variant="bodySmall" colorRole="inkMuted">
            Structural weights constitutional amendments and landmark statutes (2.0x) and core
            rights domains (1.5x to 1.6x) higher than reversible executive orders (0.75x). Personal
            enslavement is always flagged outside score arithmetic.
          </Text>

          <View style={styles.legendRow}>
            {SCALE_LEGEND.map((entry) => {
              const palette = resolveVectorStatePalette(entry.state, theme, confidence, status);
              return (
                <View
                  key={entry.glyph}
                  style={[
                    styles.legendPill,
                    { backgroundColor: palette.bg, borderColor: palette.border },
                  ]}
                >
                  <Text
                    variant="caption"
                    style={[styles.boldText, styles.tabular, { color: palette.fg }]}
                  >
                    {entry.glyph}
                  </Text>
                  <Text variant="caption" style={{ color: palette.fg }}>
                    {entry.label}
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={styles.explainerSubList}>
            <Text variant="meta" colorRole="inkMuted" style={styles.subHeading}>
              LEGAL DURABILITY TIERS
            </Text>
            {Object.values(INSTRUMENT_TIERS).map((tier) => (
              <Text key={tier.tier} variant="caption" colorRole="inkMuted">
                <Text variant="caption" style={styles.boldText}>
                  {tier.label} ({tier.multiplier}x):
                </Text>{' '}
                {tier.description}
              </Text>
            ))}
          </View>

          <View style={styles.explainerSubList}>
            <Text variant="meta" colorRole="inkMuted" style={styles.subHeading}>
              ERA BASELINES & DOMAIN WEIGHTS
            </Text>
            {Object.values(PRESIDENTIAL_ERAS).map((era) => (
              <Text key={era.id} variant="caption" colorRole="inkMuted">
                <Text variant="caption" style={styles.boldText}>
                  {era.label}:
                </Text>{' '}
                {era.spanLabel} · {era.applicableVectors.length} areas
              </Text>
            ))}
            <Text variant="caption" colorRole="inkMuted">
              Weights:{' '}
              {IMPACT_VECTORS.map(
                (v) => `${vectorChipLabel(v.key)} ${VECTOR_DOMAIN_WEIGHTS[v.key]}x`,
              ).join(', ')}
              .
            </Text>
          </View>
        </View>
      ) : null}

      {state.kind === 'ready' && state.result.freshness.degraded ? (
        <Notice tone="info" title="Showing the list saved on this phone" compact />
      ) : null}

      {isBundledFallback ? (
        <View style={styles.bundledNoticeWrap} testID="presidents-bundled-notice">
          <Notice
            tone="info"
            title={
              state.kind === 'offline-no-cache'
                ? 'Offline mode: showing bundled 45-president ledger'
                : 'Showing bundled 45-president ledger'
            }
            description="All 45 scorecards and T1 fiscal records are bundled on this device. Full narrative biographies load when connected."
            compact
          />
          <View style={styles.bundledRetryRow}>
            <Button
              label="Check for live biographies"
              variant="ghost"
              density="compact"
              onPress={() => void retry()}
              testID="presidents-bundled-retry"
            />
          </View>
        </View>
      ) : null}

      {/* Compact Search + Single-Row Filter Bar */}
      {activeView === 'index' && isListAvailable ? (
        <View style={styles.controlsBlock}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="Search president, year, law, or act..."
            accessibilityLabel="Search presidents by name, year, law, or documented act"
            testID="presidents-search"
          />

          <View style={styles.controlStrip}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Filter by impact area: ${currentFilterLabel}`}
              onPress={() => {
                triggerSelectionHaptic();
                setActivePicker('area');
              }}
              style={({ pressed }) => [
                styles.compactTrigger,
                {
                  borderColor: filter !== 'all' ? theme.accent : theme.borderControl,
                  backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                },
              ]}
              testID="presidents-area-trigger"
            >
              <Text
                variant="caption"
                colorRole={filter !== 'all' ? 'accent' : 'ink'}
                numberOfLines={1}
                style={styles.compactTriggerText}
              >
                {currentFilterLabel}
              </Text>
              <NativeGlyph
                spec={PRESIDENTIAL_CHROME_ICONS.chevronDown}
                size={12}
                color={filter !== 'all' ? theme.accent : theme.inkMuted}
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Sort presidents: ${currentSortLabel}`}
              onPress={() => {
                triggerSelectionHaptic();
                setActivePicker('sort');
              }}
              style={({ pressed }) => [
                styles.compactTrigger,
                {
                  borderColor: sort !== 'newest' ? theme.accent : theme.borderControl,
                  backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                },
              ]}
              testID="presidents-sort-trigger"
            >
              <NativeGlyph
                spec={PRESIDENTIAL_CHROME_ICONS.sort}
                size={12}
                color={sort !== 'newest' ? theme.accent : theme.inkMuted}
              />
              <Text
                variant="caption"
                colorRole={sort !== 'newest' ? 'accent' : 'ink'}
                numberOfLines={1}
                style={styles.compactTriggerText}
              >
                {currentSortLabel}
              </Text>
              <NativeGlyph
                spec={PRESIDENTIAL_CHROME_ICONS.chevronDown}
                size={12}
                color={sort !== 'newest' ? theme.accent : theme.inkMuted}
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Switch scoring lens. Currently ${lens === 'structural' ? 'Structural' : 'Equal weight'}`}
              onPress={() => {
                triggerSelectionHaptic();
                setLens((prev) => (prev === 'structural' ? 'equal' : 'structural'));
              }}
              style={({ pressed }) => [
                styles.lensPill,
                {
                  borderColor: theme.borderControl,
                  backgroundColor: pressed ? theme.surfacePressed : theme.surfaceRaised,
                },
              ]}
              testID="presidents-lens-quick"
            >
              <Text variant="caption" colorRole="ink" numberOfLines={1}>
                {lens === 'structural' ? 'Structural' : 'Equal'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.resultsMetaRow}>
            <Text
              variant="caption"
              colorRole="inkMuted"
              accessibilityLiveRegion="polite"
              style={styles.tabular}
              testID="presidents-result-count"
            >
              {visiblePresidents.length} of {enrichedPresidents.length} presidents · Tap row for
              profile, score for evidence
            </Text>
            {hasActiveFilters ? (
              <Button
                label="Clear"
                variant="ghost"
                density="compact"
                onPress={clearFilters}
                testID="presidents-clear-filters"
              />
            ) : null}
          </View>
          <View style={[styles.ledgerTopRule, { backgroundColor: theme.ink }]} />
        </View>
      ) : null}

      {activeView === 'index' && state.kind === 'loading' ? (
        <EditorialSkeleton
          variant="list"
          label="Loading the presidents"
          testID="presidents-loading-skeleton"
        />
      ) : null}
    </View>
  );

  return (
    <ScreenCanvas edges={['left', 'right']}>
      <FlatList
        data={activeView === 'index' && isListAvailable ? visiblePresidents : []}
        keyExtractor={(item) => item.president.slug}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          activeView === 'index' && isListAvailable ? (
            <EmptyState
              compact
              title="No presidents match"
              description="Try a different search term, law, year, or clear your active filter."
              action={
                hasActiveFilters ? { label: 'Clear filters', onPress: clearFilters } : undefined
              }
            />
          ) : null
        }
        ListFooterComponent={
          activeView === 'funding' ? (
            <PresidentsFundingView
              onOpenPresident={openPresidentBySlug}
              isOfflineFallback={isBundledFallback}
            />
          ) : null
        }
        ItemSeparatorComponent={Divider}
        contentContainerStyle={[
          {
            paddingHorizontal: insets.paddingHorizontal,
            paddingTop: space['3'],
            paddingBottom: insets.paddingBottom,
          },
          isTabletWidth ? styles.tabletCentered : undefined,
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={9}
        testID="presidents-flat-list"
      />

      {/* Sort & Area Filter Picker Sheet */}
      <Modal
        visible={activePicker !== null}
        animationType="slide"
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        onRequestClose={() => setActivePicker(null)}
      >
        <View
          style={[
            styles.pickerSheet,
            {
              backgroundColor: theme.canvas,
              paddingTop: Platform.OS === 'ios' ? space['3'] : Math.max(safeInsets.top, space['3']),
              paddingBottom: Math.max(safeInsets.bottom, space['4']),
            },
          ]}
          testID="presidents-picker-sheet"
        >
          <View style={[styles.pickerHead, { borderBottomColor: theme.border }]}>
            <Text variant="title" isHeading>
              {activePicker === 'sort' ? 'Sort presidents' : 'Filter by impact area'}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close picker"
              onPress={() => setActivePicker(null)}
              style={({ pressed }) => [
                styles.pickerCloseBtn,
                {
                  borderColor: theme.borderControl,
                  backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                },
              ]}
            >
              <NativeGlyph spec={PRESIDENTIAL_CHROME_ICONS.close} size={16} color={theme.ink} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.pickerList}>
            {activePicker === 'sort'
              ? SORT_OPTIONS.map((option) => {
                  const selected = sort === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setSort(option.id);
                        setActivePicker(null);
                      }}
                      style={({ pressed }) => [
                        styles.pickerOption,
                        {
                          borderBottomColor: theme.border,
                          backgroundColor: pressed ? theme.surfacePressed : 'transparent',
                        },
                      ]}
                      testID={`presidents-sort-${option.id}`}
                    >
                      <Text
                        variant="body"
                        colorRole={selected ? 'accent' : 'ink'}
                        style={selected ? styles.boldText : undefined}
                      >
                        {option.label}
                      </Text>
                      {selected ? (
                        <Text variant="caption" colorRole="accent" style={styles.boldText}>
                          Active
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })
              : null}

            {activePicker === 'area' ? (
              <>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: filter === 'all' }}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setFilter('all');
                    setActivePicker(null);
                  }}
                  style={({ pressed }) => [
                    styles.pickerOption,
                    {
                      borderBottomColor: theme.border,
                      backgroundColor: pressed ? theme.surfacePressed : 'transparent',
                    },
                  ]}
                  testID="presidents-filter-all"
                >
                  <View style={styles.pickerOptionLead}>
                    <NativeGlyph
                      spec={PRESIDENTIAL_CHROME_ICONS.all}
                      size={16}
                      color={filter === 'all' ? theme.accent : theme.inkMuted}
                    />
                    <Text
                      variant="body"
                      colorRole={filter === 'all' ? 'accent' : 'ink'}
                      style={filter === 'all' ? styles.boldText : undefined}
                    >
                      All presidents ({enrichedPresidents.length})
                    </Text>
                  </View>
                  {filter === 'all' ? (
                    <Text variant="caption" colorRole="accent" style={styles.boldText}>
                      Active
                    </Text>
                  ) : null}
                </Pressable>

                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: filter === 'enslaved_any' }}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setFilter(filter === 'enslaved_any' ? 'all' : 'enslaved_any');
                    setActivePicker(null);
                  }}
                  style={({ pressed }) => [
                    styles.pickerOption,
                    {
                      borderBottomColor: theme.border,
                      backgroundColor: pressed ? theme.surfacePressed : 'transparent',
                    },
                  ]}
                  testID="presidents-filter-enslaved"
                >
                  <View style={styles.pickerOptionLead}>
                    <NativeGlyph
                      spec={PRESIDENTIAL_CHROME_ICONS.enslavement}
                      size={16}
                      color={status.error.fg}
                    />
                    <Text
                      variant="body"
                      colorRole={filter === 'enslaved_any' ? 'accent' : 'ink'}
                      style={filter === 'enslaved_any' ? styles.boldText : undefined}
                    >
                      Enslaved others ({stats.enslavedTotal})
                    </Text>
                  </View>
                  {filter === 'enslaved_any' ? (
                    <Text variant="caption" colorRole="accent" style={styles.boldText}>
                      Active
                    </Text>
                  ) : null}
                </Pressable>

                {IMPACT_VECTORS.map((vec) => {
                  const selected = filter === vec.key;
                  const count = stats.vectorCounts[vec.key];
                  return (
                    <Pressable
                      key={vec.key}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setFilter(selected ? 'all' : vec.key);
                        setActivePicker(null);
                      }}
                      style={({ pressed }) => [
                        styles.pickerOption,
                        {
                          borderBottomColor: theme.border,
                          backgroundColor: pressed ? theme.surfacePressed : 'transparent',
                        },
                      ]}
                      testID={`presidents-filter-${vec.key}`}
                    >
                      <View style={styles.pickerOptionLead}>
                        <NativeGlyph
                          spec={PRESIDENTIAL_VECTOR_ICONS[vec.key]}
                          size={16}
                          color={selected ? theme.accent : theme.inkMuted}
                        />
                        <Text
                          variant="body"
                          colorRole={selected ? 'accent' : 'ink'}
                          style={selected ? styles.boldText : undefined}
                        >
                          {vec.label} ({count})
                        </Text>
                      </View>
                      {selected ? (
                        <Text variant="caption" colorRole="accent" style={styles.boldText}>
                          Active
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </>
            ) : null}
          </ScrollView>
        </View>
      </Modal>

      <PresidentScorecardSheet
        visible={Boolean(inspectedItem && inspectedItem.scorecard)}
        president={inspectedItem?.president ?? null}
        scorecard={inspectedItem?.scorecard}
        lens={lens}
        onLensChange={setLens}
        focusVector={focusVector}
        onClose={closeInspector}
        onOpenFullRecord={(president) => {
          closeInspector();
          router.push(storyHref(president) as never);
        }}
        hasPrev={inspectedIndex > 0}
        hasNext={inspectedIndex >= 0 && inspectedIndex < visiblePresidents.length - 1}
        onPrev={() => {
          if (inspectedIndex > 0) {
            const prev = visiblePresidents[inspectedIndex - 1];
            if (prev) openInspector(prev.president.slug, null);
          }
        }}
        onNext={() => {
          if (inspectedIndex >= 0 && inspectedIndex < visiblePresidents.length - 1) {
            const next = visiblePresidents[inspectedIndex + 1];
            if (next) openInspector(next.president.slug, null);
          }
        }}
      />
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  headerBlock: {
    gap: space['3'],
  },
  mastheadRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  mastheadText: {
    flex: 1,
    gap: 2,
  },
  viewSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bundledNoticeWrap: {
    gap: space['1'],
  },
  bundledRetryRow: {
    alignItems: 'flex-start',
  },
  tabletCentered: {
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  methodChip: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    marginTop: 2,
  },
  explainerPanel: {
    padding: space['3'],
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.none,
    gap: space['3'],
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['1'],
  },
  legendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    paddingHorizontal: space['2'],
    paddingVertical: space['1'],
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
  },
  explainerSubList: {
    gap: space['1'],
  },
  subHeading: {
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  controlsBlock: {
    gap: space['2'],
  },
  controlStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  compactTrigger: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['2'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['1'],
  },
  compactTriggerText: {
    flexShrink: 1,
  },
  lensPill: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultsMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
    minHeight: 28,
  },
  ledgerTopRule: {
    height: 2,
    width: '100%',
  },
  rowWrap: {
    paddingVertical: space['3'],
  },
  rowMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  rowBodyPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
    minHeight: MIN_TOUCH_TARGET,
  },
  portraitFrame: {
    width: 44,
    height: 56,
    borderRadius: radius.none,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowIdentity: {
    flex: 1,
    gap: space['1'],
  },
  rowMeta: {
    fontVariant: ['tabular-nums'],
  },
  microRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    marginTop: 2,
  },
  microStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  microSeg: {
    width: 6,
    height: 4,
  },
  rowCountText: {
    fontVariant: ['tabular-nums'],
  },
  enslavementInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    marginTop: 1,
  },
  enslavementInlineText: {
    fontWeight: '600',
  },
  matchLine: {
    marginTop: 2,
  },
  rowScoreCol: {
    minWidth: 56,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['1'],
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 1,
    borderRadius: radius.sm,
  },
  rowScoreNum: {
    fontVariant: ['tabular-nums'],
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  splitNum: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  chevronCol: {
    paddingLeft: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerSheet: {
    flex: 1,
  },
  pickerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space['4'],
    paddingBottom: space['3'],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pickerCloseBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerList: {
    paddingHorizontal: space['4'],
  },
  pickerOption: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['3'],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pickerOptionLead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
    flex: 1,
  },
  boldText: {
    fontWeight: '600',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
