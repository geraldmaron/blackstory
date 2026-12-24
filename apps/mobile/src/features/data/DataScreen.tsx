/**
 * Mobile Data screen: a single-row horizontal jump rail, a collapsed-by-default reading guide so
 * the census share figure lands immediately at the fold, followed by the wealth, housing, justice,
 * health, work and voting figures on editorial plates, and grouped next-step navigation.
 */
import { useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { router } from 'expo-router';
import { triggerSelectionHaptic } from '@/lib/haptics';
import {
  Button,
  Chip,
  LedgerRow,
  LedgerSectionLabel,
  MIN_TOUCH_TARGET,
  NavIcon,
  ScreenCanvas,
  ScreenHeader,
  Text,
  radius,
  screenScrollInsets,
  space,
  useReduceMotion,
  useScreenScrollInsets,
  useThemeColors,
} from '@/ui';
import { CensusShareFigure } from './CensusShareFigure';
import { DATA_INTRO, DATA_ORIENTATION_BEATS, DATA_SECTION_COPY } from './data-copy';
import { getDataPageModel } from './indicator-snapshot';
import { GroupedSeriesMetric } from './GroupedSeriesMetric';
import { RacePairMetric } from './RacePairMetric';
import { RegistrationPairsFigure } from './RegistrationPairsFigure';

const LINK_KEYS = ['population', 'wealth', 'housing', 'justice', 'health', 'work', 'vote'] as const;
type LinkKey = (typeof LINK_KEYS)[number];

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
  const theme = useThemeColors();
  const model = getDataPageModel();
  const { indicators } = model;
  const reduceMotion = useReduceMotion();
  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Partial<Record<LinkKey, number>>>({});
  const [activeSection, setActiveSection] = useState<LinkKey | null>(null);
  const [orientationOpen, setOrientationOpen] = useState(false);

  const track = (key: LinkKey, e: LayoutChangeEvent) => {
    offsets.current[key] = e.nativeEvent.layout.y;
  };

  return (
    // `/data` is a stack screen with a visible native header, so the canvas insets
    // only the sides and bottom; the header already owns the top inset.
    <ScreenCanvas>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, { paddingBottom: insets.paddingBottom }]}
      >
        <ScreenHeader
          kicker={DATA_INTRO.kicker}
          title="Data behind the archive"
          dek={DATA_INTRO.lede}
          dense={false}
        />

        <Text variant="meta" colorRole="inkMuted" testID="data-snapshot-date">
          {`Bundled core figures (12 series) as of ${formatSnapshotDate(indicators.generatedAt)}`}
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.linksRail}
          testID="data-jump-rail"
        >
          {LINK_KEYS.map((key) => (
            <Chip
              key={key}
              label={DATA_SECTION_COPY[key].link}
              accessibilityLabel={`${DATA_SECTION_COPY[key].link} section`}
              selected={activeSection === key}
              onPress={() => {
                triggerSelectionHaptic();
                setActiveSection(key);
                scrollRef.current?.scrollTo({
                  y: offsets.current[key] ?? 0,
                  animated: !reduceMotion,
                });
              }}
            />
          ))}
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
        </View>

        <View style={styles.section} onLayout={(e) => track('housing', e)}>
          <LedgerSectionLabel ruleAbove>{DATA_SECTION_COPY.housing.title}</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            {DATA_SECTION_COPY.housing.lede}
          </Text>
          <GroupedSeriesMetric series={indicators.nationalHomeownership} />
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
  linksRail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingVertical: space['1'],
    paddingRight: space['4'],
  },
  disclosureCard: {
    borderRadius: radius.none,
    borderWidth: StyleSheet.hairlineWidth,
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
    borderRadius: radius.none,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
