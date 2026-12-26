/**
 * Mobile Data screen: a single-row horizontal jump rail, a collapsed-by-default reading guide so
 * the census share figure lands immediately at the fold, followed by the wealth, housing, justice,
 * health, work and voting figures on editorial plates, and grouped next-step navigation.
 */
import { useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '@/lib/haptics';
import {
  Button,
  LedgerRow,
  LedgerSectionLabel,
  MIN_TOUCH_TARGET,
  NavIcon,
  ScreenCanvas,
  ScreenHeader,
  Text,
  UtilityHeaderButton,
  radius,
  screenScrollInsets,
  space,
  useConfidenceColors,
  useReduceMotion,
  useScreenScrollInsets,
  useThemeColors,
  type NavIconName,
} from '@/ui';
import { CensusShareFigure } from './CensusShareFigure';
import { DATA_INTRO, DATA_ORIENTATION_BEATS, DATA_SECTION_COPY } from './data-copy';
import { getDataPageModel } from './indicator-snapshot';
import { GroupedSeriesMetric } from './GroupedSeriesMetric';
import { RacePairMetric } from './RacePairMetric';
import { RegistrationPairsFigure } from './RegistrationPairsFigure';

const LINK_KEYS = [
  'population',
  'wealth',
  'housing',
  'education',
  'justice',
  'health',
  'work',
  'vote',
] as const;
type LinkKey = (typeof LINK_KEYS)[number];

const LINK_ICONS: Readonly<Record<LinkKey, NavIconName>> = {
  population: 'population',
  wealth: 'wealth',
  housing: 'housing',
  education: 'school',
  justice: 'justice',
  health: 'health',
  work: 'work',
  vote: 'voting',
};

type QuickStat = {
  readonly id: LinkKey;
  readonly icon: NavIconName;
  readonly label: string;
  readonly value: string;
  readonly sub: string;
  readonly cite: string;
};

const POCKET_STATS: readonly QuickStat[] = [
  {
    id: 'population',
    icon: 'population',
    label: 'U.S. Population',
    value: '41.1M',
    sub: '12.4% share (2020 Census)',
    cite: 'Black U.S. population (2020 Census, Black alone): 41,104,200 (12.4% of total). Source: U.S. Census Bureau, via BlackStory.',
  },
  {
    id: 'wealth',
    icon: 'wealth',
    label: 'Median Net Worth',
    value: '$36.4K',
    sub: '9.1x gap vs. White (2025 SCF)',
    cite: 'Median U.S. family net worth (2025 SCF): $36,420 Black vs. $332,120 White non-Hispanic (9.1x ratio). Source: Federal Reserve SCF, via BlackStory.',
  },
  {
    id: 'housing',
    icon: 'housing',
    label: 'Homeownership',
    value: '44.7%',
    sub: 'vs. 74.3% White (2025 HVS)',
    cite: 'U.S. Black homeownership (2025): 44.7% vs. 74.3% White non-Hispanic. Source: U.S. Census Bureau CPS/HVS Table 22, via BlackStory.',
  },
  {
    id: 'vote',
    icon: 'voting',
    label: 'Post-VRA MS Reg.',
    value: '59.8%',
    sub: 'up from 6.7% pre-1965',
    cite: 'Mississippi nonwhite voter registration rose from 6.7% (1962 to 1964) to 59.8% (1966 to 1967) after the 1965 Voting Rights Act. Source: USCCR (1968), via BlackStory.',
  },
];

function formatSnapshotDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function DataScreen() {
  const insets = useScreenScrollInsets();
  const safeInsets = useSafeAreaInsets();
  const theme = useThemeColors();
  const confidence = useConfidenceColors();
  const model = getDataPageModel();
  const { indicators } = model;
  const reduceMotion = useReduceMotion();
  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Partial<Record<LinkKey, number>>>({});
  const [activeSection, setActiveSection] = useState<LinkKey | null>(null);
  const [orientationOpen, setOrientationOpen] = useState(false);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);

  const track = (key: LinkKey, e: LayoutChangeEvent) => {
    offsets.current[key] = e.nativeEvent.layout.y;
  };

  function jumpToSection(key: LinkKey) {
    triggerSelectionHaptic();
    setActiveSection(key);
    scrollRef.current?.scrollTo({
      y: offsets.current[key] ?? 0,
      animated: !reduceMotion,
    });
  }

  async function copyQuickStat(stat: QuickStat) {
    triggerSuccessHaptic();
    try {
      await Clipboard.setStringAsync(stat.cite);
      setCopiedBanner(`${stat.label} citation copied`);
      setTimeout(() => {
        setCopiedBanner((prev) => (prev === `${stat.label} citation copied` ? null : prev));
      }, 2200);
    } catch {
      await Share.share({ message: stat.cite });
    }
  }

  return (
    <ScreenCanvas>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: safeInsets.top + space['2'],
            paddingBottom: insets.paddingBottom + space['4'],
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <ScreenHeader
              kicker={DATA_INTRO.kicker}
              title="Data behind the archive"
              dek={DATA_INTRO.lede}
              dense={false}
            />
          </View>
          <UtilityHeaderButton testID="data-utility-button" />
        </View>

        <Text variant="meta" colorRole="inkMuted" testID="data-snapshot-date">
          {`Bundled core figures (20 series · 2 v5 exhibits) as of ${formatSnapshotDate(indicators.generatedAt)}`}
        </Text>

        {copiedBanner ? (
          <View
            style={[
              styles.copiedBanner,
              { backgroundColor: confidence.high.bg, borderColor: confidence.high.border },
            ]}
            accessibilityLiveRegion="polite"
          >
            <NavIcon name="check" size={15} color={confidence.high.fg} selected />
            <Text variant="caption" style={{ color: confidence.high.fg }}>
              {copiedBanner}
            </Text>
          </View>
        ) : null}

        {/* 5-second pocket reference lookup grid */}
        <View style={styles.quickGrid} testID="data-pocket-grid">
          {POCKET_STATS.map((stat) => (
            <View
              key={stat.id}
              style={[
                styles.quickTile,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${stat.label}: ${stat.value}. ${stat.sub}. Jump to figure.`}
                onPress={() => jumpToSection(stat.id)}
                style={styles.quickTileMain}
              >
                <View style={styles.quickTileTop}>
                  <NavIcon name={stat.icon} size={16} color={theme.accent} />
                  <Text
                    variant="meta"
                    colorRole="inkMuted"
                    numberOfLines={1}
                    style={styles.quickTileLabel}
                  >
                    {stat.label}
                  </Text>
                </View>
                <Text variant="headline" style={styles.quickTileValue}>
                  {stat.value}
                </Text>
                <Text variant="caption" colorRole="inkMuted" numberOfLines={1}>
                  {stat.sub}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Copy ${stat.label} stat and citation`}
                onPress={() => {
                  void copyQuickStat(stat);
                }}
                style={[styles.quickCiteBtn, { borderTopColor: theme.border }]}
              >
                <NavIcon name="cite" size={13} color={theme.accent} />
                <Text variant="meta" colorRole="accent">
                  Copy cite
                </Text>
              </Pressable>
            </View>
          ))}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.linksRail}
          testID="data-jump-rail"
        >
          {LINK_KEYS.map((key) => {
            const selected = activeSection === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={`${DATA_SECTION_COPY[key].link} section`}
                accessibilityState={{ selected }}
                onPress={() => jumpToSection(key)}
                style={[
                  styles.topicPill,
                  {
                    backgroundColor: selected ? theme.accentGraphic : theme.surface,
                    borderColor: selected ? theme.accentGraphic : theme.border,
                  },
                ]}
              >
                <NavIcon
                  name={LINK_ICONS[key]}
                  size={15}
                  selected={selected}
                  color={selected ? theme.inverseInk : theme.accent}
                />
                <Text
                  variant="caption"
                  style={{
                    color: selected ? theme.inverseInk : theme.ink,
                    fontWeight: selected ? '600' : '500',
                  }}
                >
                  {DATA_SECTION_COPY[key].link}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View
          style={[
            styles.disclosureCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
          testID="data-orientation-disclosure"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="How to read these figures"
            accessibilityHint={
              orientationOpen ? 'Collapses the reading guide' : 'Expands the reading guide'
            }
            accessibilityState={{ expanded: orientationOpen }}
            onPress={() => {
              triggerSelectionHaptic();
              setOrientationOpen((open) => !open);
            }}
            android_ripple={{ color: theme.border }}
            style={({ pressed }) => [
              styles.disclosureToggle,
              { backgroundColor: pressed ? theme.surfacePressed : 'transparent' },
            ]}
            testID="data-orientation-toggle"
          >
            <View style={styles.disclosureHeaderText}>
              <Text variant="meta" colorRole="accent" style={styles.disclosureKicker}>
                {DATA_SECTION_COPY.orientation.kicker}
              </Text>
              <Text variant="bodyEmphasis">How to read these figures</Text>
            </View>
            <Ionicons
              name={orientationOpen ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={theme.inkMuted}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          </Pressable>

          {orientationOpen ? (
            <View
              style={[styles.disclosureBody, { borderTopColor: theme.border }]}
              testID="data-orientation-body"
            >
              <Text variant="bodySmall" colorRole="inkMuted">
                {DATA_SECTION_COPY.orientation.lede}
              </Text>
              <View style={styles.beats}>
                {DATA_ORIENTATION_BEATS.map((beat) => (
                  <View key={beat.kicker} style={styles.beat}>
                    <Text variant="meta" colorRole="accent" style={styles.beatKicker}>
                      {beat.kicker}
                    </Text>
                    <Text variant="caption" colorRole="inkMuted">
                      {beat.body}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.section} onLayout={(e) => track('population', e)}>
          <LedgerSectionLabel ruleAbove>{DATA_SECTION_COPY.population.title}</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {DATA_SECTION_COPY.population.lede}
          </Text>
          <CensusShareFigure timeline={model.census} />
          <View style={{ alignItems: 'flex-start' }}>
            <Button
              label="Open the Archive map"
              variant="secondary"
              density="compact"
              onPress={() => router.push('/archive')}
              accessibilityHint="Opens the Archive map"
            />
          </View>
        </View>

        <View style={styles.section} onLayout={(e) => track('wealth', e)}>
          <LedgerSectionLabel ruleAbove>{DATA_SECTION_COPY.wealth.title}</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {DATA_SECTION_COPY.wealth.lede}
          </Text>
          <RacePairMetric series={indicators.wealthComparison} />
          <GroupedSeriesMetric series={indicators.wealthTrend} />
          <GroupedSeriesMetric series={indicators.wealthRatioLongArc} />
          <GroupedSeriesMetric series={indicators.blackFarmOperators} />
        </View>

        <View style={styles.section} onLayout={(e) => track('housing', e)}>
          <LedgerSectionLabel ruleAbove>{DATA_SECTION_COPY.housing.title}</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {DATA_SECTION_COPY.housing.lede}
          </Text>
          <GroupedSeriesMetric series={indicators.nationalHomeownership} />
          <GroupedSeriesMetric series={indicators.hmdaDenialRates} />
        </View>

        <View style={styles.section} onLayout={(e) => track('education', e)}>
          <LedgerSectionLabel ruleAbove>{DATA_SECTION_COPY.education.title}</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {DATA_SECTION_COPY.education.lede}
          </Text>
          <GroupedSeriesMetric series={indicators.highSchoolCompletion} />
          <GroupedSeriesMetric series={indicators.bachelorsAttainment} />
        </View>

        <View style={styles.section} onLayout={(e) => track('justice', e)}>
          <LedgerSectionLabel ruleAbove>{DATA_SECTION_COPY.justice.title}</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {DATA_SECTION_COPY.justice.lede}
          </Text>
          <RacePairMetric series={indicators.imprisonmentComparison} />
          <GroupedSeriesMetric series={indicators.federalDrugSentences} />
        </View>

        <View style={styles.section} onLayout={(e) => track('health', e)}>
          <LedgerSectionLabel ruleAbove>{DATA_SECTION_COPY.health.title}</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {DATA_SECTION_COPY.health.lede}
          </Text>
          <GroupedSeriesMetric series={indicators.maternalMortality} />
          <GroupedSeriesMetric series={indicators.lifeExpectancy} />
          <GroupedSeriesMetric series={indicators.infantMortality} />
        </View>

        <View style={styles.section} onLayout={(e) => track('work', e)}>
          <LedgerSectionLabel ruleAbove>{DATA_SECTION_COPY.work.title}</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {DATA_SECTION_COPY.work.lede}
          </Text>
          <GroupedSeriesMetric series={indicators.unemploymentRates} />
          <GroupedSeriesMetric series={indicators.povertyRates} />
          <GroupedSeriesMetric series={indicators.medianHouseholdIncome} />
        </View>

        <View style={styles.section} onLayout={(e) => track('vote', e)}>
          <LedgerSectionLabel ruleAbove>{DATA_SECTION_COPY.vote.title}</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {DATA_SECTION_COPY.vote.lede}
          </Text>
          <GroupedSeriesMetric series={indicators.presidentialTurnout} />
          <RegistrationPairsFigure series={indicators.southernRegistration} />
          <GroupedSeriesMetric series={indicators.blackMembersOfCongress} />
        </View>

        <View style={styles.section}>
          <LedgerSectionLabel ruleAbove>{DATA_SECTION_COPY.themes.title}</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {DATA_SECTION_COPY.themes.lede}
          </Text>
          <View style={{ alignItems: 'flex-start' }}>
            <Button
              label="Open Themes"
              variant="ghost"
              density="compact"
              onPress={() => router.push('/themes' as never)}
              accessibilityHint="Opens Themes browse"
            />
          </View>
        </View>

        <View style={styles.section}>
          <LedgerSectionLabel ruleAbove>{DATA_SECTION_COPY.next.title}</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {DATA_SECTION_COPY.next.lede}
          </Text>
          <View
            style={[
              styles.nextGroup,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
            testID="data-next-group"
          >
            <LedgerRow
              title="Explore the map"
              summary="Open pins and place records nearby"
              leading={<NavIcon name="explore" size={20} />}
              showChevron
              onPress={() => router.push('/archive')}
              accessibilityLabel="Explore the map"
              showDivider
            />
            <LedgerRow
              title="Read methodology"
              summary="How records are researched and verified"
              leading={<NavIcon name="methodology" size={20} />}
              showChevron
              onPress={() => router.push('/methodology')}
              accessibilityLabel="Read methodology"
              showDivider
            />
            <LedgerRow
              title="Banned books"
              summary="Challenged titles with cited reports"
              leading={<NavIcon name="books" size={20} />}
              showChevron
              onPress={() => router.push('/books' as never)}
              accessibilityLabel="Banned books"
              showDivider={false}
            />
          </View>
        </View>
      </ScrollView>
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: screenScrollInsets.paddingHorizontal,
    paddingTop: screenScrollInsets.paddingTop,
    paddingBottom: screenScrollInsets.paddingBottom,
    gap: space['4'],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  headerCopy: {
    flex: 1,
  },
  copiedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
  },
  quickTile: {
    width: '48%',
    flexGrow: 1,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  quickTileMain: {
    padding: space['3'],
    gap: 2,
  },
  quickTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  quickTileLabel: {
    flex: 1,
  },
  quickTileValue: {
    marginTop: 2,
  },
  quickCiteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    paddingVertical: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  topicPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    minHeight: MIN_TOUCH_TARGET,
    paddingLeft: space['2'],
    paddingRight: space['3'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  linksRail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingVertical: space['1'],
    paddingRight: space['4'],
  },
  disclosureCard: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  disclosureToggle: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['3'],
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
  },
  disclosureHeaderText: {
    flex: 1,
    gap: 2,
  },
  disclosureKicker: {
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  disclosureBody: {
    paddingHorizontal: space['3'],
    paddingVertical: space['3'],
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: space['3'],
  },
  section: {
    gap: space['3'],
  },
  beats: {
    gap: space['3'],
  },
  beat: {
    gap: space['1'],
  },
  beatKicker: {
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  nextGroup: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
});
