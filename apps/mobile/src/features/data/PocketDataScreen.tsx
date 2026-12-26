/**
 * Clean-slate Pocket Data Reference (Tab 3: Data).
 *
 * Built like an Apple Health / Stocks reference dashboard rather than a ported web essay:
 * - Zero LedgerSectionLabel walls, zero "How to read these figures" blocks, zero Themes/Banned books clutter
 * - True topic filtering pills (All, Wealth, Housing, Voting, Population, Health, Justice, Work)
 * - Self-contained visual stat cards with big Outfit hero numbers, Chart <-> Numbers table toggle,
 *   collapsible Method & Source drawer (with every caveat and tappable source link), and 1-tap Copy cite.
 */
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { triggerSelectionHaptic, triggerSuccessHaptic } from '@/lib/haptics';
import { openInAppWeb } from '@/lib/in-app-browser';
import {
  MIN_TOUCH_TARGET,
  NavIcon,
  ScreenCanvas,
  Text,
  UtilityHeaderButton,
  radius,
  space,
  useConfidenceColors,
  useScreenScrollInsets,
  useThemeColors,
  type NavIconName,
} from '@/ui';

import { formatDataValue } from './format';
import { getDataPageModel } from './indicator-snapshot';
import type { DataGroupedBarSeries, DataRacePairSeries, DataSourceRef } from './types';

type DataTopic =
  'All' | 'Wealth' | 'Housing' | 'Voting' | 'Population' | 'Health' | 'Justice' | 'Work';

const TOPICS: readonly { readonly id: DataTopic; readonly icon: NavIconName }[] = [
  { id: 'All', icon: 'data' },
  { id: 'Wealth', icon: 'wealth' },
  { id: 'Housing', icon: 'housing' },
  { id: 'Voting', icon: 'voting' },
  { id: 'Population', icon: 'population' },
  { id: 'Health', icon: 'health' },
  { id: 'Justice', icon: 'justice' },
  { id: 'Work', icon: 'work' },
];

type PocketCardItem = {
  readonly id: string;
  readonly topic: Exclude<DataTopic, 'All'>;
  readonly icon: NavIconName;
  readonly period: string;
  readonly title: string;
  readonly heroValue: string;
  readonly heroCompare: string;
  readonly badge: string;
  readonly caption: string;
  readonly sources: readonly DataSourceRef[];
  readonly citeCopy: string;
  readonly kind: 'pair' | 'grouped' | 'beforeAfter' | 'census';
  readonly pair?: DataRacePairSeries;
  readonly grouped?: DataGroupedBarSeries;
  readonly censusRows?: readonly {
    readonly year: number;
    readonly share: number;
    readonly count: string;
  }[];
};

function buildPocketCards(): readonly PocketCardItem[] {
  const { indicators, census } = getDataPageModel();

  const censusHighlights = [1790, 1860, 1900, 1950, 1990, 2020].map((yr) => {
    const row = census.rows.find((r) => r.year === yr) ?? census.rows[census.rows.length - 1]!;
    const share = Number(((row.blackPopulation / row.totalPopulation) * 100).toFixed(1));
    const count =
      row.blackPopulation >= 1_000_000
        ? `${(row.blackPopulation / 1_000_000).toFixed(1)}M`
        : `${Math.round(row.blackPopulation / 1_000)}K`;
    return { year: row.year, share, count };
  });

  const latestHome = indicators.nationalHomeownership.points.at(-1);
  const latestLife = indicators.lifeExpectancy.points.at(-1);
  const latestIncome = indicators.medianHouseholdIncome.points.at(-1);
  const latestPoverty = indicators.povertyRates.points.at(-1);
  const latestUnemp = indicators.unemploymentRates.points.at(-1);
  const latestTurnout = indicators.presidentialTurnout.points.at(-1);
  const msReg = indicators.southernRegistration.points[0];

  return [
    {
      id: indicators.wealthComparison.id,
      topic: 'Wealth',
      icon: 'wealth',
      period: `${indicators.wealthComparison.referencePeriod} SCF`,
      title: indicators.wealthComparison.title,
      heroValue: formatDataValue(indicators.wealthComparison.primary.value, 'usd'),
      heroCompare: `vs. ${formatDataValue(indicators.wealthComparison.comparison.value, 'usd')} White non-Hispanic`,
      badge: `${indicators.wealthComparison.ratioValue}x gap`,
      caption: indicators.wealthComparison.caption,
      sources: indicators.wealthComparison.sources,
      citeCopy: `Median family net worth (${indicators.wealthComparison.referencePeriod} SCF): $36,420 Black vs. $332,120 White non-Hispanic (${indicators.wealthComparison.ratioValue}x ratio). Source: Federal Reserve SCF, via BlackStory.`,
      kind: 'pair',
      pair: indicators.wealthComparison,
    },
    {
      id: indicators.nationalHomeownership.id,
      topic: 'Housing',
      icon: 'housing',
      period: '1900 to 2025',
      title: indicators.nationalHomeownership.title,
      heroValue: `${latestHome?.values.black ?? 44.7}%`,
      heroCompare: `vs. ${latestHome?.values.white_nh ?? 74.3}% White non-Hispanic (2025)`,
      badge: '29.6 pt gap',
      caption: indicators.nationalHomeownership.caption,
      sources: indicators.nationalHomeownership.sources,
      citeCopy: `U.S. Black homeownership rose from 21.7% (1900) to 44.7% (2025), vs. 74.3% White non-Hispanic. Source: U.S. Census Bureau CPS/HVS Table 22, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.nationalHomeownership,
    },
    {
      id: indicators.southernRegistration.id,
      topic: 'Voting',
      icon: 'voting',
      period: '1962–64 to 1966–67',
      title: indicators.southernRegistration.title,
      heroValue: `${msReg?.values.before ?? 6.7}% to ${msReg?.values.after ?? 59.8}%`,
      heroCompare: 'Mississippi nonwhite voting-age share',
      badge: '10 states',
      caption: indicators.southernRegistration.caption,
      sources: indicators.southernRegistration.sources,
      citeCopy: `Following the 1965 Voting Rights Act, registered nonwhite voting-age share rose from 6.7% to 59.8% in Mississippi and 19.3% to 51.6% in Alabama. Source: U.S. Commission on Civil Rights (1968), via BlackStory.`,
      kind: 'beforeAfter',
      grouped: indicators.southernRegistration,
    },
    {
      id: indicators.presidentialTurnout.id,
      topic: 'Voting',
      icon: 'voting',
      period: '1980 to 2024',
      title: indicators.presidentialTurnout.title,
      heroValue: `${latestTurnout?.values.black ?? 59.6}%`,
      heroCompare: '2024 turnout (peaked at 66.2% in 2012)',
      badge: '2012: 66.2%',
      caption: indicators.presidentialTurnout.caption,
      sources: indicators.presidentialTurnout.sources,
      citeCopy: `Black presidential election turnout reached 66.2% in 2012 (exceeding White non-Hispanic 64.1%) and stood at 59.6% in 2024. Source: U.S. Census Bureau CPS Table A-1, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.presidentialTurnout,
    },
    {
      id: census.id,
      topic: 'Population',
      icon: 'population',
      period: '1790 to 2020',
      title: census.title,
      heroValue: '41.1M',
      heroCompare: '12.4% of U.S. total in 2020 (757K in 1790)',
      badge: '230 years',
      caption: census.caption,
      sources: census.sources,
      citeCopy: `Black U.S. population grew from 757,208 (19.3%) in 1790 to 41,104,200 (12.4%, Black alone) in 2020. Source: U.S. Census Bureau, via BlackStory.`,
      kind: 'census',
      censusRows: censusHighlights,
    },
    {
      id: indicators.imprisonmentComparison.id,
      topic: 'Justice',
      icon: 'justice',
      period: `${indicators.imprisonmentComparison.referencePeriod} BJS`,
      title: indicators.imprisonmentComparison.title,
      heroValue: '1,218',
      heroCompare: 'per 100k Black adults vs. 231 White adults',
      badge: `${indicators.imprisonmentComparison.ratioValue}x ratio`,
      caption: indicators.imprisonmentComparison.caption,
      sources: indicators.imprisonmentComparison.sources,
      citeCopy: `U.S. adult imprisonment rate (2023): 1,218 per 100,000 Black adults vs. 231 per 100,000 White adults (5.3x ratio). Source: Bureau of Justice Statistics, via BlackStory.`,
      kind: 'pair',
      pair: indicators.imprisonmentComparison,
    },
    {
      id: indicators.lifeExpectancy.id,
      topic: 'Health',
      icon: 'health',
      period: '1900 to 2024',
      title: indicators.lifeExpectancy.title,
      heroValue: `${latestLife?.values.black ?? 74.8} yrs`,
      heroCompare: `up from 33.0 yrs in 1900 (vs. ${latestLife?.values.white ?? 78.9} White)`,
      badge: '+41.8 yrs',
      caption: indicators.lifeExpectancy.caption,
      sources: indicators.lifeExpectancy.sources,
      citeCopy: `Black life expectancy at birth rose from 33.0 years in 1900 to 74.8 years in 2024 (vs. 78.9 White). Source: NCHS Life Tables (2024), via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.lifeExpectancy,
    },
    {
      id: indicators.medianHouseholdIncome.id,
      topic: 'Work',
      icon: 'work',
      period: '1972 to 2025',
      title: indicators.medianHouseholdIncome.title,
      heroValue: formatDataValue(latestIncome?.values.black ?? 59980, 'usd'),
      heroCompare: `vs. ${formatDataValue(latestIncome?.values.white ?? 96710, 'usd')} White non-Hispanic`,
      badge: '2025 dollars',
      caption: indicators.medianHouseholdIncome.caption,
      sources: indicators.medianHouseholdIncome.sources,
      citeCopy: `Black median household income reached $59,980 in 2025 (up from $38,170 in 1972, in 2025 dollars), vs. $96,710 White non-Hispanic. Source: U.S. Census Bureau Table H-5, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.medianHouseholdIncome,
    },
    {
      id: indicators.povertyRates.id,
      topic: 'Work',
      icon: 'work',
      period: '1973 to 2025',
      title: indicators.povertyRates.title,
      heroValue: `${latestPoverty?.values.black ?? 17.3}%`,
      heroCompare: `down from 31.4% in 1973 (vs. ${latestPoverty?.values.white ?? 7.5}% White)`,
      badge: '-14.1 pts',
      caption: indicators.povertyRates.caption,
      sources: indicators.povertyRates.sources,
      citeCopy: `Black poverty rate fell from 31.4% in 1973 to 17.3% in 2025 (vs. 7.5% White non-Hispanic). Source: U.S. Census Bureau Poverty Table 2, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.povertyRates,
    },
    {
      id: indicators.unemploymentRates.id,
      topic: 'Work',
      icon: 'work',
      period: '1972 to 2025',
      title: indicators.unemploymentRates.title,
      heroValue: `${latestUnemp?.values.black ?? 6.9}%`,
      heroCompare: `vs. ${latestUnemp?.values.white ?? 3.73}% White (2025 avg)`,
      badge: 'BLS CPS',
      caption: indicators.unemploymentRates.caption,
      sources: indicators.unemploymentRates.sources,
      citeCopy: `Black annual unemployment averaged 6.9% in 2025 (down from 15.1% in 1985), vs. 3.73% White. Source: Bureau of Labor Statistics CPS, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.unemploymentRates,
    },
  ];
}

function CardVisual({
  item,
  mode,
}: {
  readonly item: PocketCardItem;
  readonly mode: 'chart' | 'table';
}) {
  const theme = useThemeColors();

  if (mode === 'table') {
    if (item.kind === 'pair' && item.pair) {
      return (
        <View style={[styles.tableBox, { borderColor: theme.border }]}>
          <View style={[styles.tableRow, { backgroundColor: theme.surfaceSunken }]}>
            <Text variant="caption" style={styles.tableCellFlex}>
              {item.pair.primary.label}
            </Text>
            <Text variant="meta" colorRole="accent">
              {formatDataValue(item.pair.primary.value, item.pair.primary.unit)}
            </Text>
          </View>
          <View
            style={[
              styles.tableRow,
              { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth },
            ]}
          >
            <Text variant="caption" colorRole="inkMuted" style={styles.tableCellFlex}>
              {item.pair.comparison.label}
            </Text>
            <Text variant="meta" colorRole="inkMuted">
              {formatDataValue(item.pair.comparison.value, item.pair.comparison.unit)}
            </Text>
          </View>
        </View>
      );
    }

    if (item.kind === 'census' && item.censusRows) {
      return (
        <View style={[styles.tableBox, { borderColor: theme.border }]}>
          <View style={[styles.tableRow, { backgroundColor: theme.surfaceSunken }]}>
            <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
              Year
            </Text>
            <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
              Count
            </Text>
            <Text variant="meta" colorRole="inkMuted" style={styles.tableColRight}>
              Share
            </Text>
          </View>
          {item.censusRows.map((row) => (
            <View
              key={row.year}
              style={[
                styles.tableRow,
                { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth },
              ]}
            >
              <Text variant="meta" style={styles.tableCol}>
                {row.year}
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
                {row.count}
              </Text>
              <Text variant="meta" colorRole="accent" style={styles.tableColRight}>
                {row.share}%
              </Text>
            </View>
          ))}
        </View>
      );
    }

    if (item.grouped) {
      const s0 = item.grouped.series[0]!;
      const s1 = item.grouped.series[1]!;
      return (
        <View style={[styles.tableBox, { borderColor: theme.border }]}>
          <View style={[styles.tableRow, { backgroundColor: theme.surfaceSunken }]}>
            <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
              Period
            </Text>
            <Text variant="meta" colorRole="inkMuted" style={styles.tableCol} numberOfLines={1}>
              {s0.label.split(' ')[0]}
            </Text>
            <Text
              variant="meta"
              colorRole="inkMuted"
              style={styles.tableColRight}
              numberOfLines={1}
            >
              {s1.label.split(' ')[0]}
            </Text>
          </View>
          {item.grouped.points.slice(0, 6).map((pt) => {
            const v0 = pt.values[s0.id];
            const v1 = pt.values[s1.id];
            return (
              <View
                key={pt.period}
                style={[
                  styles.tableRow,
                  { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <Text variant="meta" style={styles.tableCol}>
                  {pt.period}
                </Text>
                <Text variant="meta" colorRole="accent" style={styles.tableCol}>
                  {v0 !== undefined ? formatDataValue(v0, item.grouped!.unit) : 'n/a'}
                </Text>
                <Text variant="meta" colorRole="inkMuted" style={styles.tableColRight}>
                  {v1 !== undefined ? formatDataValue(v1, item.grouped!.unit) : 'n/a'}
                </Text>
              </View>
            );
          })}
        </View>
      );
    }
  }

  // Visual Chart Mode
  if (item.kind === 'pair' && item.pair) {
    const max = Math.max(item.pair.primary.value, item.pair.comparison.value, 1);
    const pPct = Math.max(6, Math.round((item.pair.primary.value / max) * 100));
    const cPct = Math.max(6, Math.round((item.pair.comparison.value / max) * 100));
    return (
      <View style={styles.barsStack}>
        <View style={styles.barGroup}>
          <View style={styles.barLabelRow}>
            <Text variant="caption">{item.pair.primary.label}</Text>
            <Text variant="meta" colorRole="accent">
              {formatDataValue(item.pair.primary.value, item.pair.primary.unit)}
            </Text>
          </View>
          <View style={[styles.barTrack, { backgroundColor: theme.surfaceSunken }]}>
            <View
              style={[styles.barFill, { width: `${pPct}%`, backgroundColor: theme.accentGraphic }]}
            />
          </View>
        </View>
        <View style={styles.barGroup}>
          <View style={styles.barLabelRow}>
            <Text variant="caption" colorRole="inkMuted">
              {item.pair.comparison.label}
            </Text>
            <Text variant="meta" colorRole="inkMuted">
              {formatDataValue(item.pair.comparison.value, item.pair.comparison.unit)}
            </Text>
          </View>
          <View style={[styles.barTrack, { backgroundColor: theme.surfaceSunken }]}>
            <View
              style={[styles.barFill, { width: `${cPct}%`, backgroundColor: theme.borderControl }]}
            />
          </View>
        </View>
      </View>
    );
  }

  if (item.kind === 'beforeAfter' && item.grouped) {
    const rows = item.grouped.points.slice(0, 5);
    return (
      <View style={styles.barsStack}>
        {rows.map((pt) => {
          const before = pt.values.before ?? 0;
          const after = pt.values.after ?? 0;
          return (
            <View key={pt.period} style={styles.barGroup}>
              <View style={styles.barLabelRow}>
                <Text variant="caption">{pt.period}</Text>
                <Text variant="meta" colorRole="accent">
                  {before}% to {after}%
                </Text>
              </View>
              <View style={[styles.barTrack, { backgroundColor: theme.surfaceSunken }]}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.min(100, after)}%`, backgroundColor: theme.accentGraphic },
                  ]}
                />
                <View
                  style={[
                    styles.barOverlay,
                    { width: `${Math.min(100, before)}%`, backgroundColor: theme.accentMuted },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>
    );
  }

  if (item.kind === 'census' && item.censusRows) {
    return (
      <View style={styles.columnChart}>
        {item.censusRows.map((row) => (
          <View key={row.year} style={styles.columnSlot}>
            <Text variant="meta" colorRole="accent">
              {row.share}%
            </Text>
            <View style={styles.columnBarWrap}>
              <View
                style={[
                  styles.columnBar,
                  {
                    height: Math.max(14, Math.round((row.share / 22) * 64)),
                    backgroundColor: theme.accentGraphic,
                  },
                ]}
              />
            </View>
            <Text variant="meta" colorRole="inkMuted">
              {row.year}
            </Text>
          </View>
        ))}
      </View>
    );
  }

  if (item.grouped) {
    const s0 = item.grouped.series[0]!;
    const s1 = item.grouped.series[1]!;
    const points = item.grouped.points;
    const maxVal = Math.max(
      ...points.flatMap((p) => [p.values[s0.id] ?? 0, p.values[s1.id] ?? 0]),
      1,
    );
    return (
      <View style={styles.groupedWrap}>
        <View style={styles.columnChart}>
          {points.map((pt) => {
            const v0 = pt.values[s0.id] ?? 0;
            const v1 = pt.values[s1.id] ?? 0;
            return (
              <View key={pt.period} style={styles.columnSlot}>
                <View style={styles.pairedColWrap}>
                  <View
                    style={[
                      styles.pairedBar,
                      {
                        height: Math.max(8, Math.round((v0 / maxVal) * 62)),
                        backgroundColor: theme.accentGraphic,
                      },
                    ]}
                  />
                  <View
                    style={[
                      styles.pairedBar,
                      {
                        height: Math.max(8, Math.round((v1 / maxVal) * 62)),
                        backgroundColor: theme.borderControl,
                      },
                    ]}
                  />
                </View>
                <Text variant="meta" colorRole="inkMuted">
                  {pt.period}
                </Text>
              </View>
            );
          })}
        </View>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: theme.accentGraphic }]} />
            <Text variant="meta" colorRole="inkMuted">
              {s0.label}
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: theme.borderControl }]} />
            <Text variant="meta" colorRole="inkMuted">
              {s1.label}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  return null;
}

export function PocketDataScreen() {
  const theme = useThemeColors();
  const confidence = useConfidenceColors();
  const safeInsets = useSafeAreaInsets();
  const scrollInsets = useScreenScrollInsets();

  const allCards = useMemo(() => buildPocketCards(), []);
  const [selectedTopic, setSelectedTopic] = useState<DataTopic>('All');
  const [viewModeById, setViewModeById] = useState<Record<string, 'chart' | 'table'>>({});
  const [notesOpenById, setNotesOpenById] = useState<Record<string, boolean>>({});
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);

  const visibleCards = useMemo(
    () =>
      selectedTopic === 'All' ? allCards : allCards.filter((card) => card.topic === selectedTopic),
    [allCards, selectedTopic],
  );

  async function handleCopyCite(card: PocketCardItem) {
    triggerSuccessHaptic();
    try {
      await Clipboard.setStringAsync(card.citeCopy);
      setCopiedBanner(`${card.topic} citation copied`);
      setTimeout(() => setCopiedBanner(null), 2200);
    } catch {
      await Share.share({ message: card.citeCopy });
    }
  }

  return (
    <ScreenCanvas>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: safeInsets.top + space['2'],
            paddingBottom: scrollInsets.paddingBottom + space['5'],
          },
        ]}
        showsVerticalScrollIndicator={false}
        testID="pocket-data-screen"
      >
        {/* Clean Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <Text variant="meta" colorRole="accent" style={styles.kicker}>
              VERIFIED FIGURES · 10 CORE SERIES
            </Text>
            <Text variant="display" isHeading style={styles.title}>
              Data Reference
            </Text>
            <Text variant="caption" colorRole="inkMuted">
              Census, Federal Reserve, BJS, NCHS &amp; USCCR
            </Text>
          </View>
          <UtilityHeaderButton testID="data-utility-button" />
        </View>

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

        {/* Real Topic Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.topicRail}
          testID="pocket-data-topic-pills"
        >
          {TOPICS.map((topic) => {
            const active = selectedTopic === topic.id;
            return (
              <Pressable
                key={topic.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Filter data by ${topic.id}`}
                onPress={() => {
                  triggerSelectionHaptic();
                  setSelectedTopic(topic.id);
                }}
                testID={`pocket-data-topic-${topic.id.toLowerCase()}`}
                style={[
                  styles.topicPill,
                  {
                    backgroundColor: active ? theme.accentGraphic : theme.surface,
                    borderColor: active ? theme.accentGraphic : theme.border,
                  },
                ]}
              >
                <NavIcon
                  name={topic.icon}
                  size={15}
                  selected={active}
                  color={active ? theme.inverseInk : theme.accent}
                />
                <Text
                  variant="caption"
                  style={{
                    color: active ? theme.inverseInk : theme.ink,
                    fontWeight: active ? '600' : '500',
                  }}
                >
                  {topic.id}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Interactive Stat Cards */}
        <View style={styles.cardsStack}>
          {visibleCards.map((card) => {
            const mode = viewModeById[card.id] ?? 'chart';
            const notesOpen = Boolean(notesOpenById[card.id]);
            return (
              <View
                key={card.id}
                style={[
                  styles.statCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
                testID={`pocket-data-card-${card.id}`}
              >
                <View style={styles.statTop}>
                  <View style={styles.statTopLeft}>
                    <View style={styles.statTopicRow}>
                      <NavIcon name={card.icon} size={15} color={theme.accent} />
                      <Text variant="meta" colorRole="inkMuted">
                        {card.topic.toUpperCase()} · {card.period}
                      </Text>
                    </View>
                    <Text variant="title" style={styles.statTitle}>
                      {card.title}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.ratioBadge,
                      { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
                    ]}
                  >
                    <Text variant="meta" colorRole="accent">
                      {card.badge}
                    </Text>
                  </View>
                </View>

                <View style={styles.heroRow}>
                  <Text variant="numeral" style={styles.heroNum}>
                    {card.heroValue}
                  </Text>
                  <Text variant="caption" colorRole="inkMuted" style={styles.heroCompare}>
                    {card.heroCompare}
                  </Text>
                </View>

                <CardVisual item={card} mode={mode} />

                <View style={[styles.cardFooter, { borderTopColor: theme.border }]}>
                  <View style={styles.footerLeft}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        triggerSelectionHaptic();
                        setViewModeById((prev) => ({
                          ...prev,
                          [card.id]: mode === 'chart' ? 'table' : 'chart',
                        }));
                      }}
                      style={[styles.footerChip, { backgroundColor: theme.surfaceSunken }]}
                    >
                      <Text variant="caption" style={styles.footerChipText}>
                        {mode === 'chart' ? 'Numbers' : 'Chart'}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        triggerSelectionHaptic();
                        setNotesOpenById((prev) => ({ ...prev, [card.id]: !notesOpen }));
                      }}
                      style={[styles.footerChip, { backgroundColor: theme.surfaceSunken }]}
                    >
                      <Text variant="caption" colorRole="inkMuted" style={styles.footerChipText}>
                        {notesOpen ? 'Hide method' : 'Method'}
                      </Text>
                    </Pressable>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Copy citation for ${card.title}`}
                    onPress={() => {
                      void handleCopyCite(card);
                    }}
                    style={styles.copyBtn}
                  >
                    <NavIcon name="cite" size={14} color={theme.accent} />
                    <Text variant="caption" colorRole="accent" style={styles.footerChipText}>
                      Copy cite
                    </Text>
                  </Pressable>
                </View>

                {notesOpen ? (
                  <View
                    style={[
                      styles.methodBox,
                      { backgroundColor: theme.surfaceSunken, borderTopColor: theme.border },
                    ]}
                  >
                    <Text variant="caption" colorRole="inkMuted" style={styles.methodCaption}>
                      {card.caption}
                    </Text>
                    {card.sources.map((src) => (
                      <Pressable
                        key={src.url}
                        accessibilityRole="link"
                        onPress={() => {
                          triggerSelectionHaptic();
                          void openInAppWeb(src.url);
                        }}
                        style={styles.sourceLinkRow}
                      >
                        <Ionicons name="shield-checkmark" size={13} color={confidence.high.fg} />
                        <Text
                          variant="meta"
                          style={[styles.sourceLinkText, { color: confidence.high.fg }]}
                          numberOfLines={2}
                        >
                          {src.label}
                        </Text>
                        <Ionicons name="open-outline" size={13} color={confidence.high.fg} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: space['4'],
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
    gap: 2,
  },
  kicker: {
    letterSpacing: 1.1,
  },
  title: {
    fontSize: 28,
    lineHeight: 33,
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
  topicRail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingRight: space['4'],
  },
  topicPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingLeft: space['2'],
    paddingRight: space['3'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardsStack: {
    gap: space['4'],
  },
  statCard: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space['2'],
    paddingHorizontal: space['4'],
    paddingTop: space['4'],
  },
  statTopLeft: {
    flex: 1,
    gap: 3,
  },
  statTopicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statTitle: {
    fontSize: 16,
    lineHeight: 21,
  },
  ratioBadge: {
    paddingHorizontal: space['2'],
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  heroRow: {
    paddingHorizontal: space['4'],
    paddingTop: space['2'],
    paddingBottom: space['3'],
    gap: 2,
  },
  heroNum: {
    fontSize: 32,
    lineHeight: 36,
  },
  heroCompare: {
    lineHeight: 17,
  },
  barsStack: {
    paddingHorizontal: space['4'],
    paddingBottom: space['3'],
    gap: space['2'],
  },
  barGroup: {
    gap: 5,
  },
  barLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space['2'],
  },
  barTrack: {
    height: 10,
    borderRadius: radius.sm,
    overflow: 'hidden',
    position: 'relative',
  },
  barFill: {
    height: '100%',
    borderRadius: radius.sm,
  },
  barOverlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: radius.sm,
  },
  columnChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: space['4'],
    paddingBottom: space['2'],
    gap: space['1'],
  },
  columnSlot: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  columnBarWrap: {
    height: 70,
    justifyContent: 'flex-end',
    width: '72%',
  },
  columnBar: {
    width: '100%',
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
  },
  groupedWrap: {
    gap: space['2'],
    paddingBottom: space['3'],
  },
  pairedColWrap: {
    height: 66,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  pairedBar: {
    width: 10,
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['3'],
    paddingHorizontal: space['4'],
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  tableBox: {
    marginHorizontal: space['4'],
    marginBottom: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    gap: space['2'],
  },
  tableCellFlex: {
    flex: 1,
  },
  tableCol: {
    flex: 1,
  },
  tableColRight: {
    flex: 1,
    textAlign: 'right',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space['4'],
    paddingVertical: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
    minHeight: MIN_TOUCH_TARGET,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  footerChip: {
    paddingHorizontal: space['3'],
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  footerChipText: {
    fontWeight: '600',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space['2'],
    paddingVertical: 6,
  },
  methodBox: {
    padding: space['4'],
    gap: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  methodCaption: {
    lineHeight: 18,
  },
  sourceLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingTop: space['1'],
  },
  sourceLinkText: {
    flex: 1,
  },
});
