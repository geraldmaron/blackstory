/**
 * `/presidents`: Ground-up iOS Presidential Exhibition & 12-Vector Impact Scorecard.
 *
 * - Default sort is most recent to oldest (Donald Trump 45th & 47th first, Joe Biden 46th
 *   second, Barack Obama 44th third, down to George Washington 1st) via `extractLatestTermStart`.
 * - Uses `FlatList` for 60fps virtualized scrolling and lazy portrait loading, with resized
 *   Wikimedia Commons thumbnails via `storyDisplayImageUrl` and 3-stage graceful fallback.
 * - Full search, sort pill bar, Structural vs Equal weight lens switch, and 12-vector native
 *   SF Symbol filter bar, paired with `PresidentScorecardSheet` for inspecting any president
 *   or individual vector's dated act, legal durability tier, note, and primary source link.
 */
import { useCallback, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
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
} from '@repo/domain/presidents';
import {
  Button,
  Divider,
  EditorialSkeleton,
  EmptyState,
  ErrorState,
  MIN_TOUCH_TARGET,
  NavIcon,
  Notice,
  ScreenCanvas,
  SearchField,
  Segmented,
  Text,
  linesForFontScale,
  radius,
  space,
  useConfidenceColors,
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
import {
  PRESIDENTIAL_CHROME_ICONS,
  PRESIDENTIAL_VECTOR_ICONS,
  parsePresidentTermYears,
  resolveBandTonePalette,
  resolveEnslavementPalette,
  resolveVectorStatePalette,
  vectorChipLabel,
  vectorStateAccessibilityLabel,
  type ChromeIconSpec,
  type ParsedTermYears,
  type VectorIconSpec,
} from './presidential-vector-icons';

type SortMode = 'newest' | 'oldest' | 'highest_index' | 'lowest_index' | 'most_harms';
type FilterMode = 'all' | 'enslaved_any' | ImpactVectorKey;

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
 * 52x64 top-aligned archival portrait with 3-stage fallback:
 * 1) Fast Wikimedia Commons resized thumbnail (`storyDisplayImageUrl(url, 56, width)`)
 * 2) Original `cover.url` if the thumbnail variant fails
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
          style={styles.fallbackNumeral}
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

function PresidentExhibitionCard({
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

  const { president, scorecard } = item;
  const score = scorecard ? selectScoreView(scorecard, lens) : undefined;
  const bandPalette = score
    ? resolveBandTonePalette(score.bandTone, theme, confidence, status)
    : undefined;
  const enslavement = scorecard
    ? resolveEnslavementPalette(scorecard.enslavementFlag, theme, confidence)
    : null;

  const ordinal = president.collection?.positionLabel ?? '';
  const years = plainRangeText(president.eraLabel);
  const metaLine = [ordinal, years].filter(Boolean).join(' · ');
  const eraSummary = scorecard
    ? `${scorecard.era.label} · ${scorecard.documentedCount} of ${scorecard.eraApplicableCount} areas`
    : undefined;

  const maxPts = score ? Math.max(score.maxPoints, 1) : 1;
  const advPct = score ? Math.min(100, Math.round((score.advances / maxPts) * 100)) : 0;
  const harmPct = score ? Math.min(100, Math.round((score.harms / maxPts) * 100)) : 0;
  const scoredCount = scorecard?.documentedCount ?? 0;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderTopColor: theme.ink,
        },
      ]}
      testID={`president-card-${president.slug}`}
    >
      {/* Top Row: Portrait + Identity + Score Plate */}
      <View style={styles.cardHeaderRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[president.title, ordinal, years, 'Open full record']
            .filter(Boolean)
            .join(', ')}
          onPress={() => {
            triggerLightImpact();
            onOpenRecord(president);
          }}
          style={({ pressed }) => [
            styles.identityPressable,
            { backgroundColor: pressed ? theme.surfacePressed : 'transparent' },
          ]}
          testID={`president-row-${president.slug}`}
        >
          <PresidentPortrait key={president.slug} president={president} />
          <View style={styles.identityText}>
            {metaLine ? (
              <Text
                variant="meta"
                colorRole="inkMuted"
                numberOfLines={linesForFontScale(1, fontScale, 2)}
                style={styles.ordinalLine}
              >
                {metaLine}
              </Text>
            ) : null}
            <Text
              variant="title"
              numberOfLines={linesForFontScale(2, fontScale, 3)}
              testID={`president-name-${president.slug}`}
            >
              {president.title}
            </Text>
            {eraSummary ? (
              <Text
                variant="caption"
                colorRole="inkMuted"
                numberOfLines={linesForFontScale(1, fontScale, 2)}
              >
                {eraSummary}
              </Text>
            ) : null}
          </View>
        </Pressable>

        {score && bandPalette ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${president.title} ${lens === 'structural' ? 'structural' : 'equal weight'} score ${formatSignedScore(score.netIndex)}, plus ${score.advances} advances, minus ${score.harms} harms. Inspect evidence.`}
            onPress={() => {
              triggerSelectionHaptic();
              onInspect(president.slug, null);
            }}
            style={({ pressed }) => [
              styles.scorePlate,
              {
                backgroundColor: pressed ? theme.surfacePressed : bandPalette.bg,
                borderColor: bandPalette.border,
              },
            ]}
            testID={`president-score-plate-${president.slug}`}
          >
            <Text
              variant="title"
              maxFontSizeMultiplier={1.3}
              style={[styles.scorePlateNum, { color: bandPalette.fg }]}
            >
              {formatSignedScore(score.netIndex)}
            </Text>
            <View
              style={[styles.barTrack, { backgroundColor: theme.surfaceSunken }]}
              accessibilityElementsHidden
            >
              {advPct > 0 ? (
                <View
                  style={[
                    styles.barFill,
                    { width: `${advPct}%`, backgroundColor: confidence.high.border },
                  ]}
                />
              ) : null}
              {harmPct > 0 ? (
                <View
                  style={[
                    styles.barFill,
                    { width: `${harmPct}%`, backgroundColor: status.error.border },
                  ]}
                />
              ) : null}
            </View>
            <View style={styles.splitRow}>
              <Text
                variant="caption"
                maxFontSizeMultiplier={1.2}
                style={[styles.splitNum, { color: confidence.high.fg }]}
              >
                +{score.advances}
              </Text>
              <Text variant="caption" maxFontSizeMultiplier={1.2} colorRole="inkMuted">
                /
              </Text>
              <Text
                variant="caption"
                maxFontSizeMultiplier={1.2}
                style={[styles.splitNum, { color: status.error.fg }]}
              >
                -{score.harms}
              </Text>
            </View>
          </Pressable>
        ) : null}
      </View>

      {/* Non-cancellable enslavement badge (P-04) */}
      {enslavement ? (
        <View
          style={[
            styles.enslavementPill,
            {
              backgroundColor: enslavement.palette.bg,
              borderColor: enslavement.palette.border,
              borderLeftColor: theme.accent,
            },
          ]}
          testID={`president-enslavement-${president.slug}`}
        >
          <NativeGlyph
            spec={PRESIDENTIAL_CHROME_ICONS.enslavement}
            size={13}
            color={theme.accent}
          />
          <Text variant="caption" colorRole="ink" style={styles.enslavementText}>
            <Text variant="caption" style={styles.boldText}>
              {enslavement.label}
            </Text>
            {' · Recorded outside arithmetic'}
          </Text>
        </View>
      ) : null}

      {/* Interactive 12-Vector Icon Ribbon */}
      {scorecard ? (
        <View
          style={styles.vectorRibbon}
          accessibilityLabel={`12 impact areas for ${president.title}`}
        >
          {scorecard.cells.map((cell) => {
            const glyph = cell.state === 'not_applicable' ? 'n/a' : SCORE_SHORT[cell.state];
            const palette = resolveVectorStatePalette(cell.state, theme, confidence, status);
            const hasAct = Boolean(cell.assessment);
            const isHighlighted = activeFilter === cell.vector;

            if (hasAct) {
              return (
                <Pressable
                  key={cell.vector}
                  accessibilityRole="button"
                  accessibilityLabel={`${vectorStateAccessibilityLabel(cell.label, cell.state)}. Inspect evidence.`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onInspect(president.slug, cell.vector);
                  }}
                  style={({ pressed }) => [
                    styles.vectorCell,
                    {
                      backgroundColor: pressed ? theme.surfacePressed : palette.bg,
                      borderColor: isHighlighted ? theme.accent : palette.border,
                      borderWidth: isHighlighted ? 2 : StyleSheet.hairlineWidth,
                    },
                  ]}
                  testID={`president-vector-${president.slug}-${cell.vector}`}
                >
                  <View style={styles.vectorCellTop}>
                    <NativeGlyph
                      spec={PRESIDENTIAL_VECTOR_ICONS[cell.vector]}
                      size={12}
                      color={palette.fg}
                    />
                    <Text
                      variant="caption"
                      maxFontSizeMultiplier={1.25}
                      style={[styles.vectorCellScore, { color: palette.fg }]}
                    >
                      {glyph}
                    </Text>
                  </View>
                  <Text
                    variant="caption"
                    numberOfLines={linesForFontScale(1, fontScale, 2)}
                    maxFontSizeMultiplier={1.15}
                    style={[styles.vectorCellLabel, { color: palette.fg }]}
                  >
                    {vectorChipLabel(cell.vector)}
                  </Text>
                </Pressable>
              );
            }

            return (
              <View
                key={cell.vector}
                accessible
                accessibilityLabel={vectorStateAccessibilityLabel(cell.label, cell.state)}
                style={[
                  styles.vectorCell,
                  {
                    backgroundColor: palette.bg,
                    borderColor: isHighlighted ? theme.accent : palette.border,
                    borderWidth: isHighlighted ? 2 : StyleSheet.hairlineWidth,
                    opacity: cell.state === 'not_applicable' ? 0.6 : 0.82,
                  },
                ]}
                testID={`president-vector-${president.slug}-${cell.vector}`}
              >
                <View style={styles.vectorCellTop}>
                  <NativeGlyph
                    spec={PRESIDENTIAL_VECTOR_ICONS[cell.vector]}
                    size={12}
                    color={palette.fg}
                  />
                  <Text
                    variant="caption"
                    maxFontSizeMultiplier={1.25}
                    style={[styles.vectorCellScore, { color: palette.fg }]}
                  >
                    {glyph}
                  </Text>
                </View>
                <Text
                  variant="caption"
                  numberOfLines={linesForFontScale(1, fontScale, 2)}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                  maxFontSizeMultiplier={1.15}
                  style={[styles.vectorCellLabel, { color: palette.fg }]}
                >
                  {vectorChipLabel(cell.vector)}
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}

      {/* Card Footer Actions */}
      <Divider />
      <View style={styles.cardFooter}>
        {scorecard ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Inspect ${scoredCount} documented evidence areas for ${president.title}`}
            hitSlop={6}
            onPress={() => {
              triggerSelectionHaptic();
              onInspect(president.slug, null);
            }}
            style={({ pressed }) => [
              styles.footerAction,
              styles.evidenceBtn,
              {
                borderColor: theme.borderControl,
                backgroundColor: pressed ? theme.surfacePressed : theme.surfaceRaised,
              },
            ]}
            testID={`president-evidence-${president.slug}`}
          >
            <NativeGlyph
              spec={PRESIDENTIAL_CHROME_ICONS.methodology}
              size={14}
              color={theme.accent}
            />
            <Text variant="caption" colorRole="ink" style={styles.boldText}>
              Evidence ({scoredCount})
            </Text>
          </Pressable>
        ) : (
          <View />
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open full record for ${president.title}`}
          onPress={() => {
            triggerLightImpact();
            onOpenRecord(president);
          }}
          style={({ pressed }) => [
            styles.footerAction,
            { backgroundColor: pressed ? theme.surfacePressed : 'transparent' },
          ]}
          testID={`president-record-link-${president.slug}`}
        >
          <Text variant="caption" colorRole="accent" style={styles.boldText}>
            Full record
          </Text>
          <NativeGlyph
            spec={PRESIDENTIAL_CHROME_ICONS.chevronRight}
            size={13}
            color={theme.accent}
          />
        </Pressable>
      </View>
    </View>
  );
}

export function PresidentsScreen() {
  const insets = useScreenScrollInsets();
  const theme = useThemeColors();
  const confidence = useConfidenceColors();
  const status = useStatusColors();
  const { fontScale } = useWindowDimensions();
  const { state, retry } = useStoryList();

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('newest');
  const [lens, setLens] = useState<ScoringLens>('structural');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [explainerOpen, setExplainerOpen] = useState(false);
  const [inspectedSlug, setInspectedSlug] = useState<string | null>(null);
  const [focusVector, setFocusVector] = useState<ImpactVectorKey | null>(null);

  const enrichedPresidents = useMemo<readonly EnrichedPresident[]>(() => {
    if (state.kind !== 'ready') return [];
    const members = collectionMembers(state.result.value.stories, 'presidents');
    return members.map((president) => {
      const position = president.collection?.position ?? 0;
      return {
        president,
        scorecard: getPresidentialScoreBreakdown(president.slug),
        term: parsePresidentTermYears(president.eraLabel, position),
        position,
      };
    });
  }, [state]);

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

  const clearFilters = useCallback(() => {
    triggerSelectionHaptic();
    setQuery('');
    setFilter('all');
    setSort('newest');
  }, []);

  const openRecord = useCallback((president: StoryListItemV1) => {
    router.push(storyHref(president) as never);
  }, []);

  const openInspector = useCallback((slug: string, vector: ImpactVectorKey | null = null) => {
    setInspectedSlug(slug);
    setFocusVector(vector);
  }, []);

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
      <PresidentExhibitionCard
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
      {/* Compact Exhibition Header so president cards sit above the fold */}
      <View style={styles.masthead}>
        <View style={styles.kickerRow}>
          <NavIcon name="institution" size={16} color={theme.accent} />
          <Text variant="meta" colorRole="accent" style={styles.kickerText}>
            PRESIDENTIAL ARCHIVE · MOST RECENT FIRST
          </Text>
        </View>
        <Text variant="headline" isHeading>
          Presidents
        </Text>
        <Text
          variant="bodySmall"
          colorRole="inkMuted"
          numberOfLines={linesForFontScale(2, fontScale, 3)}
        >
          Every U.S. president evaluated across 12 impact areas, with un-cancelled advances and
          harms.
        </Text>
      </View>

      {/* Collapsible Scoring Method & Summary Disclosure (4 stat pills + weight lens + scoring rubric) */}
      <View
        style={[
          styles.explainerCard,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scoring method and summary"
          accessibilityState={{ expanded: explainerOpen }}
          onPress={() => {
            triggerSelectionHaptic();
            setExplainerOpen((prev) => !prev);
          }}
          style={({ pressed }) => [
            styles.explainerToggle,
            { backgroundColor: pressed ? theme.surfacePressed : 'transparent' },
          ]}
          testID="presidents-explainer-toggle"
        >
          <View style={styles.explainerTitleRow}>
            <NativeGlyph
              spec={PRESIDENTIAL_CHROME_ICONS.methodology}
              size={16}
              color={theme.accent}
            />
            <View style={styles.explainerTitleText}>
              <Text variant="bodyEmphasis">Scoring method & summary</Text>
              <Text
                variant="caption"
                colorRole="inkMuted"
                numberOfLines={linesForFontScale(1, fontScale, 2)}
              >
                {state.kind === 'ready'
                  ? `${enrichedPresidents.length} presidents · ${IMPACT_VECTORS.length} areas · ${lens === 'structural' ? 'Structural weight' : 'Equal weight'}`
                  : lens === 'structural'
                    ? 'Structural weight · Constitutional > Statute > Executive'
                    : 'Equal weight · Raw -2 to +2 per era area'}
              </Text>
            </View>
          </View>
          <NativeGlyph
            spec={
              explainerOpen
                ? PRESIDENTIAL_CHROME_ICONS.chevronUp
                : PRESIDENTIAL_CHROME_ICONS.chevronDown
            }
            size={15}
            color={theme.inkMuted}
          />
        </Pressable>

        {explainerOpen ? (
          <View style={styles.explainerBody} testID="presidents-explainer-body">
            <Divider />

            {state.kind === 'ready' ? (
              <View style={styles.statPillsRow}>
                <View
                  style={[
                    styles.statPill,
                    { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
                  ]}
                >
                  <Text variant="caption" colorRole="ink" style={styles.tabular}>
                    {enrichedPresidents.length} presidents
                  </Text>
                </View>
                <View
                  style={[
                    styles.statPill,
                    { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
                  ]}
                >
                  <Text variant="caption" colorRole="ink" style={styles.tabular}>
                    {IMPACT_VECTORS.length} impact areas
                  </Text>
                </View>
                <View
                  style={[
                    styles.statPill,
                    { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
                  ]}
                >
                  <Text variant="caption" colorRole="ink" style={styles.tabular}>
                    {stats.totalAssessments} sourced assessments
                  </Text>
                </View>
                <View
                  style={[
                    styles.statPill,
                    { backgroundColor: theme.surfaceSunken, borderColor: theme.borderControl },
                  ]}
                >
                  <NativeGlyph
                    spec={PRESIDENTIAL_CHROME_ICONS.enslavement}
                    size={12}
                    color={theme.accent}
                  />
                  <Text variant="caption" colorRole="ink" style={styles.tabular}>
                    {stats.enslavedTotal} presidents enslaved people
                  </Text>
                </View>
              </View>
            ) : null}

            <View style={styles.lensControlRow}>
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
            </View>

            <Text variant="bodySmall" colorRole="inkMuted">
              Structural Weight weights constitutional amendments and landmark statutes (2.0x) and
              core rights domains (1.5x to 1.6x) higher than reversible executive orders (0.75x) or
              symbolic acts (0.4x). Switch to Equal weight anytime to inspect raw -2 to +2 scores.
              Personal enslavement is always flagged outside score arithmetic.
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
                  {era.spanLabel} · {era.applicableVectors.length} applicable areas
                </Text>
              ))}
              <Text variant="caption" colorRole="inkMuted">
                Domain weights:{' '}
                {IMPACT_VECTORS.map(
                  (v) => `${vectorChipLabel(v.key)} ${VECTOR_DOMAIN_WEIGHTS[v.key]}x`,
                ).join(', ')}
                .
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      {/* Degraded freshness notice */}
      {state.kind === 'ready' && state.result.freshness.degraded ? (
        <Notice tone="info" title="Showing the list saved on this phone" compact />
      ) : null}

      {/* Always-visible Search, Sort, and 12-Vector Filter Controls */}
      {state.kind === 'ready' ? (
        <View style={styles.controlsBlock}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="Search president, year, law, or act..."
            accessibilityLabel="Search presidents by name, year, law, or documented act"
            testID="presidents-search"
          />

          {/* Horizontal Sort Pill Bar */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalPills}
            accessibilityLabel="Sort presidents"
          >
            <View style={styles.sortIconLead} accessibilityElementsHidden>
              <NativeGlyph spec={PRESIDENTIAL_CHROME_ICONS.sort} size={15} color={theme.inkMuted} />
            </View>
            {SORT_OPTIONS.map((option) => {
              const selected = sort === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityLabel={`Sort by ${option.label}`}
                  accessibilityState={{ checked: selected }}
                  hitSlop={6}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setSort(option.id);
                  }}
                  style={({ pressed }) => [
                    styles.controlPill,
                    {
                      backgroundColor: selected
                        ? theme.ink
                        : pressed
                          ? theme.surfacePressed
                          : theme.surface,
                      borderColor: selected ? theme.ink : theme.borderControl,
                    },
                  ]}
                  testID={`presidents-sort-${option.id}`}
                >
                  <Text variant="caption" colorRole={selected ? 'inverseInk' : 'ink'}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Horizontal 12-Vector + Enslavement Icon Filter Bar */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalPills}
            accessibilityLabel="Filter presidents by impact area"
          >
            <Pressable
              accessibilityRole="radio"
              accessibilityLabel={`All presidents, ${enrichedPresidents.length}`}
              accessibilityState={{ checked: filter === 'all' }}
              hitSlop={6}
              onPress={() => {
                triggerSelectionHaptic();
                setFilter('all');
              }}
              style={({ pressed }) => [
                styles.controlPill,
                {
                  backgroundColor:
                    filter === 'all' ? theme.ink : pressed ? theme.surfacePressed : theme.surface,
                  borderColor: filter === 'all' ? theme.ink : theme.borderControl,
                },
              ]}
              testID="presidents-filter-all"
            >
              <NativeGlyph
                spec={PRESIDENTIAL_CHROME_ICONS.all}
                size={13}
                color={filter === 'all' ? theme.inverseInk : theme.inkMuted}
              />
              <Text variant="caption" colorRole={filter === 'all' ? 'inverseInk' : 'ink'}>
                All ({enrichedPresidents.length})
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="radio"
              accessibilityLabel={`Enslaved others, ${stats.enslavedTotal} presidents`}
              accessibilityState={{ checked: filter === 'enslaved_any' }}
              hitSlop={6}
              onPress={() => {
                triggerSelectionHaptic();
                setFilter(filter === 'enslaved_any' ? 'all' : 'enslaved_any');
              }}
              style={({ pressed }) => [
                styles.controlPill,
                {
                  backgroundColor:
                    filter === 'enslaved_any'
                      ? theme.ink
                      : pressed
                        ? theme.surfacePressed
                        : confidence.low.bg,
                  borderColor: filter === 'enslaved_any' ? theme.ink : theme.accent,
                },
              ]}
              testID="presidents-filter-enslaved"
            >
              <NativeGlyph
                spec={PRESIDENTIAL_CHROME_ICONS.enslavement}
                size={13}
                color={filter === 'enslaved_any' ? theme.inverseInk : theme.accent}
              />
              <Text variant="caption" colorRole={filter === 'enslaved_any' ? 'inverseInk' : 'ink'}>
                Enslaved others ({stats.enslavedTotal})
              </Text>
            </Pressable>

            {IMPACT_VECTORS.map((vec) => {
              const selected = filter === vec.key;
              const count = stats.vectorCounts[vec.key];
              const chipLabel = vectorChipLabel(vec.key);
              return (
                <Pressable
                  key={vec.key}
                  accessibilityRole="radio"
                  accessibilityLabel={`${vec.label}, ${count} presidents`}
                  accessibilityState={{ checked: selected }}
                  hitSlop={6}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setFilter(selected ? 'all' : vec.key);
                  }}
                  style={({ pressed }) => [
                    styles.controlPill,
                    {
                      backgroundColor: selected
                        ? theme.ink
                        : pressed
                          ? theme.surfacePressed
                          : theme.surface,
                      borderColor: selected ? theme.ink : theme.borderControl,
                    },
                  ]}
                  testID={`presidents-filter-${vec.key}`}
                >
                  <NativeGlyph
                    spec={PRESIDENTIAL_VECTOR_ICONS[vec.key]}
                    size={13}
                    color={selected ? theme.inverseInk : theme.accent}
                  />
                  <Text variant="caption" colorRole={selected ? 'inverseInk' : 'ink'}>
                    {chipLabel} ({count})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Live Count + Clear Filters Row */}
          <View style={styles.resultsMetaRow}>
            <Text
              variant="meta"
              colorRole="inkMuted"
              accessibilityLiveRegion="polite"
              style={styles.tabular}
              testID="presidents-result-count"
            >
              {visiblePresidents.length} of {enrichedPresidents.length} presidents
            </Text>
            {hasActiveFilters ? (
              <Button
                label="Clear filters"
                variant="ghost"
                density="compact"
                onPress={clearFilters}
                testID="presidents-clear-filters"
              />
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Loading / Error / Offline States */}
      {state.kind === 'loading' ? (
        <EditorialSkeleton
          variant="list"
          label="Loading the presidents"
          testID="presidents-loading-skeleton"
        />
      ) : null}
      {state.kind === 'offline-no-cache' ? (
        <ErrorState
          compact
          title="You’re offline"
          description="The list loads from the archive. Connect and try again."
          retry={{ label: 'Try again', onPress: () => void retry() }}
        />
      ) : null}
      {state.kind === 'error' || state.kind === 'not-found' ? (
        <ErrorState
          compact
          title="The list didn’t load"
          description={state.kind === 'error' ? state.message : undefined}
          retry={{ label: 'Try again', onPress: () => void retry() }}
        />
      ) : null}
    </View>
  );

  return (
    <ScreenCanvas edges={['left', 'right']}>
      <FlatList
        data={state.kind === 'ready' ? visiblePresidents : []}
        keyExtractor={(item) => item.president.slug}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          state.kind === 'ready' ? (
            <EmptyState
              compact
              title="No presidents match"
              description="Try a different search term, law, year, or clear your active area filter."
              action={
                hasActiveFilters ? { label: 'Clear filters', onPress: clearFilters } : undefined
              }
            />
          ) : null
        }
        ItemSeparatorComponent={() => <View style={styles.cardSeparator} />}
        contentContainerStyle={{
          paddingHorizontal: insets.paddingHorizontal,
          paddingTop: space['4'],
          paddingBottom: insets.paddingBottom,
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        testID="presidents-flat-list"
      />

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
          openRecord(president);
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
    marginBottom: space['3'],
  },
  masthead: {
    gap: space['2'],
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  kickerText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  statPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
    marginTop: space['1'],
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: space['2'],
    paddingVertical: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
  },
  explainerCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.none,
  },
  explainerToggle: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  explainerTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  explainerTitleText: {
    flex: 1,
    gap: 2,
  },
  explainerBody: {
    paddingHorizontal: space['3'],
    paddingBottom: space['3'],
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
    gap: 4,
    paddingHorizontal: space['2'],
    paddingVertical: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
  },
  explainerSubList: {
    gap: space['1'],
  },
  subHeading: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  controlsBlock: {
    gap: space['2'],
  },
  lensControlRow: {
    alignItems: 'flex-start',
  },
  horizontalPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingVertical: 2,
  },
  sortIconLead: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlPill: {
    minHeight: 34,
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resultsMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MIN_TOUCH_TARGET,
  },
  cardSeparator: {
    height: space['3'],
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
    borderRadius: radius.none,
    padding: space['3'],
    gap: space['3'],
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  identityPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space['3'],
    minHeight: MIN_TOUCH_TARGET,
  },
  portraitFrame: {
    width: 52,
    height: 64,
    borderRadius: radius.none,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  fallbackNumeral: {
    fontVariant: ['tabular-nums'],
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  ordinalLine: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    fontVariant: ['tabular-nums'],
  },
  scorePlate: {
    minWidth: 74,
    minHeight: 64,
    paddingHorizontal: space['2'],
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: radius.none,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 0,
  },
  scorePlateNum: {
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    width: '100%',
    height: 5,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  splitNum: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  enslavementPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingHorizontal: space['2'],
    paddingVertical: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 3,
  },
  enslavementText: {
    flex: 1,
  },
  vectorRibbon: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['1'],
  },
  vectorCell: {
    width: '23.8%',
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 4,
    paddingVertical: 5,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  vectorCellTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  vectorCellScore: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  vectorCellLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  footerAction: {
    minHeight: 32,
    paddingHorizontal: space['2'],
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  evidenceBtn: {
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space['3'],
  },
  boldText: {
    fontWeight: '600',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
