/**
 * Mobile Data screen: the census share figure, then the wealth, housing, justice, health, work and voting figures,
 * each with its sources, and the ways on to Themes, the map and Methodology.
 */
import { useRef } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { router } from 'expo-router';
import {
  Button,
  Chip,
  LedgerRow,
  LedgerSectionLabel,
  NavIcon,
  ScreenCanvas,
  ScreenHeader,
  Text,
  screenScrollInsets,
  space,
  useReduceMotion,
  useScreenScrollInsets,
} from '@/ui';
import { CensusShareFigure } from './CensusShareFigure';
import { DATA_INTRO, DATA_ORIENTATION_BEATS, DATA_SECTION_COPY } from './data-copy';
import { getDataPageModel } from './indicator-snapshot';
import { GroupedSeriesMetric } from './GroupedSeriesMetric';
import { RacePairMetric } from './RacePairMetric';
import { RegistrationPairsFigure } from './RegistrationPairsFigure';

const LINK_KEYS = ['population', 'wealth', 'housing', 'justice', 'health', 'work', 'vote'] as const;
type LinkKey = (typeof LINK_KEYS)[number];

export function DataScreen() {
  const insets = useScreenScrollInsets();
  const model = getDataPageModel();
  const { indicators } = model;
  const reduceMotion = useReduceMotion();
  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Partial<Record<LinkKey, number>>>({});
  const track = (key: LinkKey, e: LayoutChangeEvent) => {
    offsets.current[key] = e.nativeEvent.layout.y;
  };

  return (
    // `/data` is a stack screen with a visible native header, so the canvas insets
    // only the sides and bottom — the header already owns the top inset.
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

        <View style={styles.links}>
          {LINK_KEYS.map((key) => (
            <Chip
              key={key}
              label={DATA_SECTION_COPY[key].link}
              accessibilityLabel={`${DATA_SECTION_COPY[key].link} section`}
              selected={false}
              onPress={() =>
                scrollRef.current?.scrollTo({
                  y: offsets.current[key] ?? 0,
                  animated: !reduceMotion,
                })
              }
            />
          ))}
        </View>

        <View style={styles.section}>
          <LedgerSectionLabel>{DATA_SECTION_COPY.orientation.title}</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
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
          <View style={styles.actions}>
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
    gap: space['3'],
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
  },
  section: {
    gap: space['2'],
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
  actions: {
    gap: space['2'],
  },
});
