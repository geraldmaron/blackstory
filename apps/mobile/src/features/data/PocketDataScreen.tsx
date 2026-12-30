/**
 * Pocket Data Reference (Tab 3: Data).
 *
 * Reconciled with web `/data`, `@repo/domain/statistics` v5 relational evidence spine, and the
 * observed T1 federal HBCU funding series from `@repo/domain/presidents`:
 * - Topic filtering pills across all 8 domains (Wealth, Housing, Education, Voting, Population,
 *   Health, Justice, Work)
 * - All 20 verified national series + observed T1 federal HBCU fiscal ledger card (strictly
 *   observed agency appropriations/obligations, zero 12-vector rubric scores) + 2 frozen v5
 *   Relational Evidence Exhibits (Great Migration 1900-2020 & 21 U.S.C. 841 Cocaine Sentencing)
 * - Responsive `onLayout`-measured charts fitting 360dp/375dp viewports with zero horizontal
 *   overflow, full 10-state VRA registration display, full 13-decade Great Migration strip,
 *   Chart <-> Numbers full table toggle, collapsible "How to read these figures" disclosure with
 *   snapshot publication date, and clean handoffs to `/presidents?view=funding` and `/exhibits`.
 */
import { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ED_HBCU_APPROPRIATIONS_2016_2024,
  NCSES_HBCU_OBLIGATIONS_2008_2024,
  formatUsdCompact,
} from '@repo/domain/presidents';

import { formatShortReceipt } from '@/features/cite/receipt';
import { triggerLightImpact, triggerSelectionHaptic, triggerSuccessHaptic } from '@/lib/haptics';
import { openInAppWeb } from '@/lib/in-app-browser';
import {
  Chip,
  Divider,
  LedgerSectionLabel,
  MIN_TOUCH_TARGET,
  NavIcon,
  ScreenCanvas,
  SectionActionPill,
  Text,
  UtilityHeaderButton,
  brandCore,
  radius,
  space,
  useConfidenceColors,
  useLayoutSize,
  useScreenScrollInsets,
  useThemeColors,
  useThemeName,
  type NavIconName,
} from '@/ui';

import { DATA_INTRO, DATA_METHOD_DISCLOSURE } from './data-copy';
import { formatCount, formatDataValue, formatStripValue } from './format';
import { getDataPageModel } from './indicator-snapshot';
import type {
  CocaineSentencingExhibitPayload,
  DataGroupedBarSeries,
  DataRacePairSeries,
  DataSourceRef,
  EvidenceExhibitEnvelope,
  GreatMigrationExhibitPayload,
} from './types';

type DataTopic =
  | 'All'
  | 'Wealth'
  | 'Housing'
  | 'Education'
  | 'Voting'
  | 'Population'
  | 'Health'
  | 'Justice'
  | 'Work';

const TOPICS: readonly { readonly id: DataTopic; readonly icon: NavIconName }[] = [
  { id: 'All', icon: 'data' },
  { id: 'Wealth', icon: 'wealth' },
  { id: 'Housing', icon: 'housing' },
  { id: 'Education', icon: 'school' },
  { id: 'Voting', icon: 'voting' },
  { id: 'Population', icon: 'population' },
  { id: 'Health', icon: 'health' },
  { id: 'Justice', icon: 'justice' },
  { id: 'Work', icon: 'work' },
];

const DATA_STARTER_QUESTIONS: readonly {
  readonly id: string;
  readonly prompt: string;
  readonly topic: Exclude<DataTopic, 'All'>;
}[] = [
  { id: 'q-wealth', prompt: 'What is the household wealth gap?', topic: 'Wealth' },
  { id: 'q-housing', prompt: 'Why is the homeownership gap wider than in 1960?', topic: 'Housing' },
  { id: 'q-voting', prompt: 'What changed after the 1965 Voting Rights Act?', topic: 'Voting' },
  { id: 'q-justice', prompt: 'How did federal cocaine sentencing differ?', topic: 'Justice' },
];

function resolveTopicParam(raw: string | string[] | undefined): DataTopic | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return undefined;
  const lowered = value.trim().toLowerCase();
  return TOPICS.find((t) => t.id.toLowerCase() === lowered)?.id;
}

type ExhibitLink = {
  readonly label: string;
  readonly href: string;
  readonly icon?: NavIconName;
  readonly testID?: string;
};

type HbcuBaselineFyPoint = {
  readonly fiscalYear: number;
  readonly ncsesRealUsd: number;
  readonly ncsesShareNddPct: number;
  readonly edBaselineRealUsd?: number;
  readonly edBaselineShareNddPct?: number;
  readonly includesArraStimulus: boolean;
};

type HbcuIsolatedStreamRow = {
  readonly id: string;
  readonly fiscalYear: number;
  readonly label: string;
  readonly constantFy2024Usd: number;
  readonly shareNddPct: number;
  readonly note: string;
};

type HbcuObservedLedgerPayload = {
  readonly allFyRows: readonly HbcuBaselineFyPoint[];
  readonly benchmarkFyRows: readonly HbcuBaselineFyPoint[];
  readonly isolatedStreams: readonly HbcuIsolatedStreamRow[];
  readonly latestNcses: HbcuBaselineFyPoint;
  readonly latestEdBaselineRealUsd: number;
  readonly latestEdBaselineShareNddPct: number;
};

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
  readonly kind:
    | 'pair'
    | 'grouped'
    | 'single'
    | 'beforeAfter'
    | 'census'
    | 'greatMigration'
    | 'cocaineSentencing'
    | 'hbcuFiscal';
  readonly pair?: DataRacePairSeries;
  readonly grouped?: DataGroupedBarSeries;
  readonly censusRows?: readonly {
    readonly year: number;
    readonly share: number;
    readonly count: string;
  }[];
  readonly greatMigration?: EvidenceExhibitEnvelope<GreatMigrationExhibitPayload>;
  readonly cocaineSentencing?: EvidenceExhibitEnvelope<CocaineSentencingExhibitPayload>;
  readonly hbcuFiscal?: HbcuObservedLedgerPayload;
  readonly lawLinks?: readonly ExhibitLink[];
};

const HBCU_LEDGER_SOURCES: readonly DataSourceRef[] = [
  {
    label: 'NSF/NCSES Federal Science and Engineering Support Survey (FY 2008 to FY 2024)',
    url: 'https://ncses.nsf.gov/surveys/federal-support-survey',
  },
  {
    label:
      'U.S. Dept. of Education Title III Budget Tables (84.031B discretionary & Part F mandatory, FY 2016 to FY 2024)',
    url: 'https://www.ed.gov/about/ed-overview/annual-performance-reports/budget/budget-tables',
  },
  {
    label: 'OMB Historical Tables 8.1 & 10.1 (Outlays & Nondefense Composite Deflators)',
    url: 'https://www.whitehouse.gov/omb/budget/historical-tables/',
  },
];

function buildObservedHbcuPayload(): HbcuObservedLedgerPayload {
  const edBaselineByFy = new Map<number, { real: number; pct: number }>();
  for (const row of ED_HBCU_APPROPRIATIONS_2016_2024) {
    if (row.streamClass !== 'recurring_baseline') continue;
    const prev = edBaselineByFy.get(row.fiscalYear) ?? { real: 0, pct: 0 };
    edBaselineByFy.set(row.fiscalYear, {
      real: prev.real + row.constantFy2024Usd,
      pct: prev.pct + row.shareNonDefenseDiscretionaryPct,
    });
  }

  const allFyRows: HbcuBaselineFyPoint[] = NCSES_HBCU_OBLIGATIONS_2008_2024.map((row) => {
    const ed = edBaselineByFy.get(row.fiscalYear);
    return {
      fiscalYear: row.fiscalYear,
      ncsesRealUsd: row.constantFy2024Usd,
      ncsesShareNddPct: row.shareNonDefenseDiscretionaryPct,
      edBaselineRealUsd: ed?.real,
      edBaselineShareNddPct: ed ? Number(ed.pct.toFixed(4)) : undefined,
      includesArraStimulus: row.includesEmergencyStimulus,
    };
  });

  const benchmarkYears = new Set([2008, 2012, 2016, 2020, 2023, 2024]);
  const benchmarkFyRows = allFyRows.filter((row) => benchmarkYears.has(row.fiscalYear));

  const isolatedStreams: HbcuIsolatedStreamRow[] = ED_HBCU_APPROPRIATIONS_2016_2024.filter(
    (row) =>
      row.streamClass === 'emergency_onetime' || row.streamClass === 'debt_discharge_or_capital',
  ).map((row) => ({
    id: `${row.fiscalYear}-${row.programCode}-${row.enactedBySlug}`,
    fiscalYear: row.fiscalYear,
    label:
      row.programCode === 'ed_hbcu_capital_financing_discharge'
        ? 'FY 2021 HBCU Capital Financing debt discharge'
        : row.fiscalYear === 2020
          ? 'FY 2020 CARES Act HEERF I (84.425J)'
          : row.enactedBySlug === 'donald-trump'
            ? 'FY 2021 CRRSAA HEERF II (84.425J)'
            : 'FY 2021 American Rescue Plan HEERF III (84.425J)',
    constantFy2024Usd: row.constantFy2024Usd,
    shareNddPct: row.shareNonDefenseDiscretionaryPct,
    note: row.note,
  }));

  const latestNcses = allFyRows[allFyRows.length - 1]!;
  const latestEd = edBaselineByFy.get(2024) ?? { real: 480_986_000, pct: 0.0502 };

  return {
    allFyRows,
    benchmarkFyRows,
    isolatedStreams,
    latestNcses,
    latestEdBaselineRealUsd: latestEd.real,
    latestEdBaselineShareNddPct: Number(latestEd.pct.toFixed(4)),
  };
}

function formatSnapshotDate(isoString: string): string {
  const datePart = isoString.split('T')[0];
  return datePart || isoString;
}

function buildPocketCards(): {
  readonly cards: readonly PocketCardItem[];
  readonly snapshotAsOf: string;
} {
  const { indicators, census, exhibits } = getDataPageModel();
  const gm = exhibits.greatMigration;
  const cs = exhibits.cocaineSentencing;
  const hbcu = buildObservedHbcuPayload();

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
  const latestHmda = indicators.hmdaDenialRates.points.at(-1);
  const latestHs = indicators.highSchoolCompletion.points.at(-1);
  const latestBa = indicators.bachelorsAttainment.points.at(-1);
  const latestLife = indicators.lifeExpectancy.points.at(-1);
  const latestInfant = indicators.infantMortality.points.at(-1);
  const latestMaternal = indicators.maternalMortality.points.at(-1);
  const latestIncome = indicators.medianHouseholdIncome.points.at(-1);
  const latestPoverty = indicators.povertyRates.points.at(-1);
  const latestUnemp = indicators.unemploymentRates.points.at(-1);
  const latestTurnout = indicators.presidentialTurnout.points.at(-1);
  const latestDrug = indicators.federalDrugSentences.points.at(-1);
  const latestCongress = indicators.blackMembersOfCongress.points.at(-1);
  const latestWealthTrend = indicators.wealthTrend.points.at(-1);
  const latestWealthRatio = indicators.wealthRatioLongArc.points.at(-1);
  const latestFarms = indicators.blackFarmOperators.points.at(-1);
  const msReg = indicators.southernRegistration.points[0];
  const gm1900 = gm.payload.regionalShares.find((r) => r.decade === 1900);
  const gm1970 = gm.payload.regionalShares.find((r) => r.decade === 1970);
  const gm2020 = gm.payload.regionalShares.find((r) => r.decade === 2020);
  const cs2023 = cs.payload.custodyHeadcountShares.at(-1);

  const cards: PocketCardItem[] = [
    // --- Wealth ---
    {
      id: indicators.wealthComparison.id,
      topic: 'Wealth',
      icon: 'wealth',
      period: `${indicators.wealthComparison.referencePeriod} SCF`,
      title: indicators.wealthComparison.title,
      heroValue: formatDataValue(indicators.wealthComparison.primary.value, 'usd'),
      heroCompare: `vs. ${formatDataValue(indicators.wealthComparison.comparison.value, 'usd')} White non-Hispanic (~11 cents per dollar)`,
      badge: `${indicators.wealthComparison.ratioValue}x gap`,
      caption: indicators.wealthComparison.caption,
      sources: indicators.wealthComparison.sources,
      citeCopy: `Median family net worth (${indicators.wealthComparison.referencePeriod} SCF): $36,420 Black vs. $332,120 White non-Hispanic (${indicators.wealthComparison.ratioValue}x ratio). Source: Federal Reserve SCF, via BlackStory.`,
      kind: 'pair',
      pair: indicators.wealthComparison,
    },
    {
      id: indicators.wealthTrend.id,
      topic: 'Wealth',
      icon: 'wealth',
      period: '1989 to 2025',
      title: indicators.wealthTrend.title,
      heroValue: formatDataValue(latestWealthTrend?.values.black ?? 36_420, 'usd'),
      heroCompare: '2025 median after 2022 peak ($48,262) in 2025 dollars',
      badge: '13 SCF waves',
      caption: indicators.wealthTrend.caption,
      sources: indicators.wealthTrend.sources,
      citeCopy: `Black median family net worth across 13 SCF waves (1989 to 2025, 2025 dollars) peaked at $48,262 in 2022 and stood at $36,420 in 2025 vs. $332,120 White non-Hispanic. Source: Federal Reserve SCF, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.wealthTrend,
    },
    {
      id: indicators.wealthRatioLongArc.id,
      topic: 'Wealth',
      icon: 'wealth',
      period: '1860 to 2019',
      title: indicators.wealthRatioLongArc.title,
      heroValue: `${latestWealthRatio?.values.ratio ?? 6.6}x`,
      heroCompare: '2019 White-to-Black per-capita ratio (down from 56.3x in 1860)',
      badge: '159-yr arc',
      caption: indicators.wealthRatioLongArc.caption,
      sources: indicators.wealthRatioLongArc.sources,
      citeCopy: `White-to-Black per-capita wealth ratio fell from 56.3x in 1860 to roughly 6x from the 1980s through 2019 (6.6x). Source: Derenoncourt, Kim, Kuhn & Schularick (QJE 2024), via BlackStory.`,
      kind: 'single',
      grouped: indicators.wealthRatioLongArc,
    },
    {
      id: indicators.blackFarmOperators.id,
      topic: 'Wealth',
      icon: 'wealth',
      period: '1900 to 2022',
      title: indicators.blackFarmOperators.title,
      heroValue: formatCount(latestFarms?.values.black ?? 41_807),
      heroCompare: 'Black-alone producers in 2022 (peaked at 925,708 operators in 1920)',
      badge: '14.4% to 1.0% (1997)',
      caption: indicators.blackFarmOperators.caption,
      sources: indicators.blackFarmOperators.sources,
      citeCopy: `Black principal farm operators peaked at 925,708 in 1920 (14.4% of U.S. farms), fell to 18,451 in 1997 (1.0%), and under expanded multi-producer counting stood at 41,807 Black-alone producers (46,738 alone or in combination, operating 32,653 farms or 1.7%) in 2022. Source: USDA Census of Agriculture, via BlackStory.`,
      kind: 'single',
      grouped: indicators.blackFarmOperators,
    },

    // --- Housing ---
    {
      id: indicators.nationalHomeownership.id,
      topic: 'Housing',
      icon: 'housing',
      period: '1900 to 2025',
      title: indicators.nationalHomeownership.title,
      heroValue: `${latestHome?.values.black ?? 44.7}%`,
      heroCompare: `vs. ${latestHome?.values.white_nh ?? 74.3}% White non-Hispanic (2025 CPS/HVS)`,
      badge: '29.6 pt gap',
      caption: indicators.nationalHomeownership.caption,
      sources: indicators.nationalHomeownership.sources,
      citeCopy: `U.S. Black homeownership rose from 21.7% (1900) to 49.1% (2004) and stood at 44.7% in 2025, vs. 74.3% White non-Hispanic. Source: U.S. Census Bureau CPS/HVS Table 22, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.nationalHomeownership,
    },
    {
      id: indicators.hmdaDenialRates.id,
      topic: 'Housing',
      icon: 'housing',
      period: '2018 to 2023',
      title: indicators.hmdaDenialRates.title,
      heroValue: `${latestHmda?.values.black ?? 17.1}%`,
      heroCompare: `Black applicants denied in 2023 vs. ${latestHmda?.values.white ?? 6.8}% White non-Hispanic`,
      badge: '2.5x denial',
      caption: indicators.hmdaDenialRates.caption,
      sources: indicators.hmdaDenialRates.sources,
      citeCopy: `U.S. home-purchase mortgage denial rates (2023 HMDA Table 4A): 17.1% for Black applicants vs. 6.8% for White non-Hispanic applicants. Source: CFPB HMDA, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.hmdaDenialRates,
    },

    // --- Education & Observed Federal HBCU Funding ---
    {
      id: 'education-federal-hbcu-funding-ledger',
      topic: 'Education',
      icon: 'institution',
      period: 'FY 2008 to FY 2024 · T1 FEDERAL SERIES',
      title: 'Federal HBCU obligations & Title III baselines',
      heroValue: formatUsdCompact(hbcu.latestEdBaselineRealUsd),
      heroCompare: `FY 2024 ED Title III recurring baseline (${hbcu.latestEdBaselineShareNddPct.toFixed(3)}% NDD) · ${formatUsdCompact(hbcu.latestNcses.ncsesRealUsd)} NSF/NCSES S&E (${hbcu.latestNcses.ncsesShareNddPct.toFixed(3)}% NDD)`,
      badge: 'FY 2024 USD',
      caption:
        'Observed T1 federal agency totals normalized to Constant FY 2024 USD (OMB Table 10.1 nondefense deflator) and % of non-defense discretionary outlays (OMB Table 8.1). Congress appropriates funding and the executive signs and executes it; agency totals are observed federal series, not causal scores of a presidency. One-time emergency relief (HEERF 84.425J) and Capital Financing debt discharge are isolated from recurring baselines.',
      sources: HBCU_LEDGER_SOURCES,
      citeCopy: `Observed federal HBCU recurring funding (FY 2024, Constant FY 2024 USD): ${formatUsdCompact(hbcu.latestEdBaselineRealUsd)} ED Title III Part B + Part F baseline (${hbcu.latestEdBaselineShareNddPct.toFixed(3)}% non-defense discretionary) and ${formatUsdCompact(hbcu.latestNcses.ncsesRealUsd)} NSF/NCSES multi-agency S&E obligations (${hbcu.latestNcses.ncsesShareNddPct.toFixed(3)}% NDD). One-time HEERF and debt discharge isolated. Source: ED Title III, NSF/NCSES & OMB Tables 8.1/10.1, via BlackStory.`,
      kind: 'hbcuFiscal',
      hbcuFiscal: hbcu,
      lawLinks: [
        {
          label: 'Open Presidents fiscal ledger',
          href: '/presidents?view=funding',
          icon: 'institution',
          testID: 'pocket-data-hbcu-open-presidents',
        },
      ],
    },
    {
      id: indicators.highSchoolCompletion.id,
      topic: 'Education',
      icon: 'school',
      period: '1940 to 2023',
      title: indicators.highSchoolCompletion.title,
      heroValue: `${latestHs?.values.black ?? 91.3}%`,
      heroCompare: `up from 7.7% in 1940 (gap narrowed from 18.4 to 4.2 pts vs. ${latestHs?.values.white ?? 95.5}% White)`,
      badge: '+83.6 pts',
      caption: indicators.highSchoolCompletion.caption,
      sources: indicators.highSchoolCompletion.sources,
      citeCopy: `Black adult (25+) high school completion climbed from 7.7% in 1940 to 91.3% in 2023 (vs. 95.5% White). Source: NCES Digest of Education Statistics Table 104.10, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.highSchoolCompletion,
    },
    {
      id: indicators.bachelorsAttainment.id,
      topic: 'Education',
      icon: 'school',
      period: '1940 to 2023',
      title: indicators.bachelorsAttainment.title,
      heroValue: `${latestBa?.values.black ?? 29.0}%`,
      heroCompare: `up 22x from 1.3% in 1940 (vs. ${latestBa?.values.white ?? 42.3}% White non-Hispanic)`,
      badge: '13.3 pt gap',
      caption: indicators.bachelorsAttainment.caption,
      sources: indicators.bachelorsAttainment.sources,
      citeCopy: `Black adult (25+) bachelor's degree attainment rose from 1.3% in 1940 to 29.0% in 2023 (vs. 42.3% White). Source: NCES Digest of Education Statistics Table 104.10, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.bachelorsAttainment,
    },

    // --- Voting & Representation ---
    {
      id: indicators.southernRegistration.id,
      topic: 'Voting',
      icon: 'voting',
      period: '1962-64 to 1966-67',
      title: indicators.southernRegistration.title,
      heroValue: `${msReg?.values.before ?? 6.7}% to ${msReg?.values.after ?? 59.8}%`,
      heroCompare: 'Mississippi nonwhite voting-age share within two years of VRA',
      badge: '10 states',
      caption: indicators.southernRegistration.caption,
      sources: indicators.southernRegistration.sources,
      citeCopy: `Following the 1965 Voting Rights Act, registered nonwhite voting-age share rose from 6.7% to 59.8% in Mississippi and 19.3% to 51.6% in Alabama (gains across all ten Southern states). Source: U.S. Commission on Civil Rights (1968), via BlackStory.`,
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
      heroCompare: '2024 citizen turnout (exceeded White turnout in 2012 at 66.2%)',
      badge: '2012: 66.2%',
      caption: indicators.presidentialTurnout.caption,
      sources: indicators.presidentialTurnout.sources,
      citeCopy: `Black presidential election turnout reached 66.2% in 2012 (exceeding White non-Hispanic 64.1%) and stood at 59.6% in 2024. Source: U.S. Census Bureau CPS Table A-1 (1980 to 2020) & Nov. 2024 Table 4b, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.presidentialTurnout,
    },
    {
      id: indicators.blackMembersOfCongress.id,
      topic: 'Voting',
      icon: 'voting',
      period: '1869 to 2025',
      title: indicators.blackMembersOfCongress.title,
      heroValue: formatCount(latestCongress?.values.total ?? 71),
      heroCompare: 'serving in 119th Congress (0 seated from 1901 to 1929)',
      badge: '28-yr zero',
      caption: indicators.blackMembersOfCongress.caption,
      sources: indicators.blackMembersOfCongress.sources,
      citeCopy: `Black Members of Congress peaked at 8 in 1875, fell to 0 across 1901 to 1929, and rose to 71 in the 119th Congress (2025). Source: Office of the Historian, U.S. House of Representatives, via BlackStory.`,
      kind: 'single',
      grouped: indicators.blackMembersOfCongress,
    },

    // --- Population & Great Migration (v5 Exhibit) ---
    {
      id: census.id,
      topic: 'Population',
      icon: 'population',
      period: '1790 to 2020',
      title: census.title,
      heroValue: '41.1M',
      heroCompare: '12.4% of U.S. total in 2020 (757K in 1790; 92% enslaved)',
      badge: '230 years',
      caption: census.caption,
      sources: census.sources,
      citeCopy: `Black U.S. population grew from 757,208 (19.3%) in 1790 to 41,104,200 (12.4%, Black alone) in 2020. Source: U.S. Census Bureau, via BlackStory.`,
      kind: 'census',
      censusRows: censusHighlights,
    },
    {
      id: gm.exhibitId,
      topic: 'Population',
      icon: 'population',
      period: '1900 to 2020 · v5 EXHIBIT',
      title: gm.title,
      heroValue: `${gm1900?.southPct ?? 89.69}% to ${gm1970?.southPct ?? 53.01}%`,
      heroCompare: `South share of Black U.S. population (${gm2020?.southPct ?? 57.37}% in 2020 return migration)`,
      badge: `${gm.payload.confederateStockParadox.grewCount1910To1960}/${gm.payload.confederateStockParadox.totalConfederateStates} grew`,
      caption: gm.framingNote,
      sources: gm.citations,
      citeCopy: `Great Migration (1900 to 2020): Black share living in the South fell from ${gm1900?.southPct ?? 89.69}% in 1900 to ${gm1970?.southPct ?? 53.01}% in 1970 (rebounding to ${gm2020?.southPct ?? 57.37}% in 2020), while ${gm.payload.confederateStockParadox.grewCount1910To1960} of ${gm.payload.confederateStockParadox.totalConfederateStates} former Confederate states still grew in absolute Black population (1910 to 1960). Source: U.S. Census Bureau Working Paper 56 & Decennial Census, via BlackStory.`,
      kind: 'greatMigration',
      greatMigration: gm,
    },

    // --- Justice & Cocaine Sentencing (v5 Exhibit) ---
    {
      id: cs.exhibitId,
      topic: 'Justice',
      icon: 'justice',
      period: '21 U.S.C. 841 · v5 EXHIBIT',
      title: cs.title,
      heroValue: `${cs2023?.stateShareOfBlackPrisonersPct.toFixed(1) ?? '88.1'}% state`,
      heroCompare: `${formatCount(cs2023?.stateBlack ?? 426_601)} Black prisoners under state prison jurisdiction vs. ${formatCount(cs2023?.federalBlack ?? 57_542)} federal (2023)`,
      badge: '100:1 to 18:1',
      caption: cs.framingNote,
      sources: cs.citations,
      citeCopy: `21 U.S.C. 841 set a 100:1 crack-to-powder mandatory minimum in 1986 (5g vs. 500g = 5 yrs), narrowed to 18:1 in 2010 (28g vs. 500g). Yet 88.1% of imprisoned Black Americans (426,601 vs. 57,542 federal in 2023) sit in state prisons federal crack reform never reached. Source: 21 U.S.C. 841, BJS Prisoners in 2023 & USSC Quick Facts, via BlackStory.`,
      kind: 'cocaineSentencing',
      cocaineSentencing: cs,
      lawLinks: [
        { label: '1986 Anti-Drug Abuse Act', href: '/law/anti-drug-abuse-act-1986' },
        { label: '2010 Fair Sentencing Act', href: '/law/fair-sentencing-act-2010' },
        { label: '2018 First Step Act', href: '/law/first-step-act-2018' },
      ],
    },
    {
      id: indicators.imprisonmentComparison.id,
      topic: 'Justice',
      icon: 'justice',
      period: `${indicators.imprisonmentComparison.referencePeriod} BJS`,
      title: indicators.imprisonmentComparison.title,
      heroValue: '1,218',
      heroCompare: 'per 100k Black adults (about 1 in 82) vs. 231 White adults (1 in 433)',
      badge: `${indicators.imprisonmentComparison.ratioValue}x ratio`,
      caption: indicators.imprisonmentComparison.caption,
      sources: indicators.imprisonmentComparison.sources,
      citeCopy: `U.S. adult imprisonment rate (2023): 1,218 per 100,000 Black adults vs. 231 per 100,000 White adults (5.3x ratio). Source: Bureau of Justice Statistics, via BlackStory.`,
      kind: 'pair',
      pair: indicators.imprisonmentComparison,
    },
    {
      id: indicators.federalDrugSentences.id,
      topic: 'Justice',
      icon: 'justice',
      period: 'FY2014 to FY2025',
      title: indicators.federalDrugSentences.title,
      heroValue: `${latestDrug?.values.crack ?? 70} mo`,
      heroCompare: `FY2025 avg crack vs. ${latestDrug?.values.powder ?? 68} mo powder (73% Black crack docket)`,
      badge: 'USSC federal',
      caption: indicators.federalDrugSentences.caption,
      sources: indicators.federalDrugSentences.sources,
      citeCopy: `Federal cocaine trafficking averages (USSC FY2025): 70 mo crack vs. 68 mo powder (down from 87 mo crack in FY2014); 73% of FY2025 federal crack defendants were Black. Source: U.S. Sentencing Commission Quick Facts, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.federalDrugSentences,
    },

    // --- Health ---
    {
      id: indicators.maternalMortality.id,
      topic: 'Health',
      icon: 'health',
      period: '2018 to 2024',
      title: indicators.maternalMortality.title,
      heroValue: `${latestMaternal?.values.black ?? 44.8}`,
      heroCompare: `deaths per 100k live births in 2024 vs. ${latestMaternal?.values.white_nh ?? 14.2} White non-Hispanic (peaked at 69.9 in 2021)`,
      badge: '3.2x rate',
      caption: indicators.maternalMortality.caption,
      sources: indicators.maternalMortality.sources,
      citeCopy: `U.S. maternal mortality (2024 CDC/NCHS): 44.8 deaths per 100,000 live births for Black non-Hispanic mothers vs. 14.2 for White non-Hispanic mothers (3.2x rate). Source: CDC NCHS Health E-Stats, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.maternalMortality,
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
      id: indicators.infantMortality.id,
      topic: 'Health',
      icon: 'health',
      period: '1915 to 2024',
      title: indicators.infantMortality.title,
      heroValue: `${latestInfant?.values.black ?? 10.5}`,
      heroCompare: `deaths per 1,000 births in 2024 (down from 195.2 in 1915; vs. ${latestInfant?.values.white ?? 4.6} White)`,
      badge: '2.3x rate',
      caption: indicators.infantMortality.caption,
      sources: indicators.infantMortality.sources,
      citeCopy: `Black infant mortality fell from 195.2 per 1,000 live births in 1915 to 10.5 in 2024, remaining more than double the White rate (4.6). Source: NCHS Linked Birth/Infant Death Data Set, via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.infantMortality,
    },

    // --- Work ---
    {
      id: indicators.medianHouseholdIncome.id,
      topic: 'Work',
      icon: 'work',
      period: '1972 to 2025',
      title: indicators.medianHouseholdIncome.title,
      heroValue: formatDataValue(latestIncome?.values.black ?? 59_980, 'usd'),
      heroCompare: `vs. ${formatDataValue(latestIncome?.values.white ?? 96_710, 'usd')} White non-Hispanic (~62 cents per dollar)`,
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
      heroCompare: `down from 31.4% in 1973 (vs. ${latestPoverty?.values.white ?? 7.5}% White non-Hispanic)`,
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
      heroCompare: `vs. ${latestUnemp?.values.white ?? 3.8}% White (2025 BLS annual avg; ~2x across cycles)`,
      badge: 'BLS CPS',
      caption: indicators.unemploymentRates.caption,
      sources: indicators.unemploymentRates.sources,
      citeCopy: `Black annual unemployment averaged 6.9% in 2025 (down from 15.1% in 1985), vs. 3.8% White. Source: Bureau of Labor Statistics CPS (LNU04000006 / LNU04000003 M13), via BlackStory.`,
      kind: 'grouped',
      grouped: indicators.unemploymentRates,
    },
  ];

  return {
    cards,
    snapshotAsOf: formatSnapshotDate(indicators.generatedAt),
  };
}

/**
 * Container-measured (`onLayout`) bar chart helper so 6-column dual series (`wealthTrend`,
 * `federalDrugSentences`, etc.), 6-column single series, and 13-decade `greatMigration` strips
 * fit 360dp/375dp viewports with zero horizontal overflow and crisp endpoint labels.
 */
function useChartContainerWidth() {
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => {
    const measured = Math.floor(event.nativeEvent.layout.width);
    if (measured > 0 && measured !== width) {
      setWidth(measured);
    }
  };
  return { width, onLayout };
}

function GreatMigrationResponsiveChart({ gm }: { readonly gm: GreatMigrationExhibitPayload }) {
  const theme = useThemeColors();
  const { width, onLayout } = useChartContainerWidth();
  const decades = gm.regionalShares;
  const count = Math.max(decades.length, 1);
  const innerGap = width > 0 && width < 320 ? 2 : 3;
  const barWidth =
    width > 0
      ? Math.max(8, Math.min(20, Math.floor((width - innerGap * (count - 1)) / count)))
      : 14;

  const milestones = decades.filter((row) => [1900, 1940, 1970, 2000, 2020].includes(row.decade));

  return (
    <View style={styles.barsStack} testID="pocket-data-great-migration-chart">
      <View style={styles.scaleMetaRowFlush}>
        <Text variant="meta" colorRole="inkMuted">
          South share of Black U.S. population ({decades.length} censuses, 1900 to 2020)
        </Text>
        <Text variant="meta" colorRole="inkMuted" style={styles.tabular}>
          0% to 100%
        </Text>
      </View>

      <View
        style={[styles.decadeChartStrip, { borderBottomColor: theme.border, gap: innerGap }]}
        onLayout={onLayout}
        accessibilityLabel={`South share across ${decades.length} decades from ${decades[0]?.decade ?? 1900} (${decades[0]?.southPct ?? 89.7}%) to ${decades.at(-1)?.decade ?? 2020} (${decades.at(-1)?.southPct ?? 57.4}%)`}
      >
        {decades.map((row) => {
          const southHeight = Math.max(4, Math.round((row.southPct / 100) * 68));
          const isAxisTick = [1900, 1940, 1970, 2000, 2020].includes(row.decade);
          return (
            <View
              key={row.decade}
              style={styles.decadeSlot}
              testID={`great-migration-decade-${row.decade}`}
            >
              <View style={styles.decadeBarWrap}>
                <View
                  style={[
                    styles.decadeBar,
                    {
                      width: barWidth,
                      height: southHeight,
                      backgroundColor: isAxisTick ? theme.accentGraphic : theme.borderControl,
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.axisTickRow} accessibilityElementsHidden>
        {[1900, 1940, 1970, 2000, 2020].map((yr) => (
          <Text key={yr} variant="meta" colorRole="inkMuted" style={styles.tabular}>
            {yr}
          </Text>
        ))}
      </View>

      <View style={styles.milestonesCompact}>
        {milestones.map((row) => (
          <View key={row.decade} style={styles.barLabelRow}>
            <Text variant="caption" colorRole="ink" style={styles.labelShrink}>
              {row.decade} South share
            </Text>
            <Text variant="meta" colorRole="accent" style={styles.tabular}>
              {row.southPct}% South · {(100 - row.southPct).toFixed(1)}% North/West
            </Text>
          </View>
        ))}
      </View>

      <View
        style={[
          styles.exhibitCallout,
          { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
        ]}
      >
        <Text variant="meta" colorRole="accent">
          CONFEDERATE STOCK PARADOX ({gm.confederateStockParadox.grewCount1910To1960} OF{' '}
          {gm.confederateStockParadox.totalConfederateStates} GREW, 1910-1960)
        </Text>
        <Text variant="caption" colorRole="inkMuted">
          {gm.confederateStockParadox.explanation}
        </Text>
      </View>
    </View>
  );
}

function GroupedSeriesResponsiveChart({ series }: { readonly series: DataGroupedBarSeries }) {
  const theme = useThemeColors();
  const { width, onLayout } = useChartContainerWidth();
  const s0 = series.series[0]!;
  const s1 = series.series[1]!;
  const points = series.points;
  const maxVal = Math.max(
    ...points.flatMap((p) => [p.values[s0.id] ?? 0, p.values[s1.id] ?? 0]),
    1,
  );

  const count = Math.max(points.length, 1);
  const slotGap = width > 0 && width < 320 ? space['1'] : space['1'];
  const slotWidth = width > 0 ? (width - slotGap * (count - 1)) / count : 48;
  const barGap = slotWidth < 46 ? 2 : 3;
  const barWidth = Math.max(5, Math.min(11, Math.floor((slotWidth - barGap - 4) / 2)));

  const firstPt = points[0];
  const lastPt = points[points.length - 1];

  return (
    <View style={styles.groupedWrap} testID={`pocket-data-grouped-chart-${series.id}`}>
      <View style={styles.scaleMetaRow}>
        <Text variant="meta" colorRole="inkMuted">
          {points[0]?.period ?? ''} to {points.at(-1)?.period ?? ''}
        </Text>
        <Text variant="meta" colorRole="inkMuted" style={styles.tabular}>
          Scale: 0 to {formatStripValue(maxVal, series.unit)}
        </Text>
      </View>

      <View
        style={[styles.columnChart, { borderBottomColor: theme.border, gap: slotGap }]}
        onLayout={onLayout}
      >
        {points.map((pt) => {
          const v0 = pt.values[s0.id];
          const v1 = pt.values[s1.id];
          const h0 =
            typeof v0 === 'number' && v0 > 0 ? Math.max(2, Math.round((v0 / maxVal) * 64)) : 0;
          const h1 =
            typeof v1 === 'number' && v1 > 0 ? Math.max(2, Math.round((v1 / maxVal) * 64)) : 0;
          return (
            <View
              key={pt.period}
              style={styles.columnSlot}
              accessible
              accessibilityLabel={`${pt.period}: ${s0.label} ${v0 !== undefined ? formatDataValue(v0, series.unit) : 'not available'}, ${s1.label} ${v1 !== undefined ? formatDataValue(v1, series.unit) : 'not available'}`}
            >
              <View style={[styles.pairedColWrap, { gap: barGap }]}>
                <View
                  style={[
                    styles.pairedBar,
                    {
                      width: barWidth,
                      height: h0,
                      backgroundColor: theme.accentGraphic,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.pairedBar,
                    {
                      width: barWidth,
                      height: h1,
                      backgroundColor: theme.borderControl,
                    },
                  ]}
                />
              </View>
              <Text
                variant="meta"
                colorRole="inkMuted"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
                style={styles.axisLabel}
              >
                {pt.period}
              </Text>
            </View>
          );
        })}
      </View>

      {firstPt && lastPt ? (
        <View style={styles.endpointRow}>
          <Text variant="meta" colorRole="inkMuted" style={[styles.labelShrink, styles.tabular]}>
            {firstPt.period}: {formatStripValue(firstPt.values[s0.id] ?? 0, series.unit)} vs.{' '}
            {formatStripValue(firstPt.values[s1.id] ?? 0, series.unit)}
          </Text>
          <Text variant="meta" colorRole="accent" style={styles.tabular}>
            {lastPt.period}: {formatStripValue(lastPt.values[s0.id] ?? 0, series.unit)} vs.{' '}
            {formatStripValue(lastPt.values[s1.id] ?? 0, series.unit)}
          </Text>
        </View>
      ) : null}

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

function SingleSeriesResponsiveChart({ series }: { readonly series: DataGroupedBarSeries }) {
  const theme = useThemeColors();
  const { width, onLayout } = useChartContainerWidth();
  const s0 = series.series[0]!;
  const points = series.points;
  const maxVal = Math.max(...points.map((p) => p.values[s0.id] ?? 0), 1);
  const count = Math.max(points.length, 1);
  const slotWidth = width > 0 ? (width - space['1'] * (count - 1)) / count : 48;
  const barWidth = Math.max(10, Math.min(24, Math.floor(slotWidth * 0.6)));

  return (
    <View style={styles.groupedWrap}>
      <View style={[styles.columnChart, { borderBottomColor: theme.border }]} onLayout={onLayout}>
        {points.map((pt) => {
          const val = pt.values[s0.id] ?? 0;
          return (
            <View
              key={pt.period}
              style={styles.columnSlot}
              accessible
              accessibilityLabel={`${pt.period}: ${formatDataValue(val, series.unit)}`}
            >
              <Text
                variant="meta"
                colorRole="accent"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
                style={styles.axisLabel}
              >
                {formatStripValue(val, series.unit)}
              </Text>
              <View style={styles.columnBarWrap}>
                <View
                  style={[
                    styles.columnBar,
                    {
                      width: barWidth,
                      height: val > 0 ? Math.max(4, Math.round((val / maxVal) * 60)) : 2,
                      backgroundColor: val > 0 ? theme.accentGraphic : theme.borderControl,
                    },
                  ]}
                />
              </View>
              <Text
                variant="meta"
                colorRole="inkMuted"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
                style={styles.axisLabel}
              >
                {pt.period}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function HbcuObservedLedgerVisual({
  hbcu,
  mode,
}: {
  readonly hbcu: HbcuObservedLedgerPayload;
  readonly mode: 'chart' | 'table';
}) {
  const theme = useThemeColors();
  const { width, onLayout } = useChartContainerWidth();

  if (mode === 'table') {
    return (
      <View style={styles.exhibitTableStack}>
        <View style={[styles.tableBox, { borderColor: theme.border }]}>
          <View style={[styles.tableRow, { backgroundColor: theme.surfaceSunken }]}>
            <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
              FY
            </Text>
            <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
              NCSES S&amp;E (FY24)
            </Text>
            <Text variant="meta" colorRole="inkMuted" style={styles.tableColRight}>
              ED Title III
            </Text>
          </View>
          {hbcu.allFyRows.map((row) => (
            <View
              key={row.fiscalYear}
              style={[
                styles.tableRow,
                { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth },
              ]}
            >
              <Text variant="meta" style={[styles.tableCol, styles.tabular]}>
                FY {row.fiscalYear}
              </Text>
              <Text variant="meta" colorRole="accent" style={[styles.tableCol, styles.tabular]}>
                {formatUsdCompact(row.ncsesRealUsd)} ({row.ncsesShareNddPct.toFixed(3)}%)
              </Text>
              <Text
                variant="meta"
                colorRole="inkMuted"
                style={[styles.tableColRight, styles.tabular]}
              >
                {row.edBaselineRealUsd !== undefined
                  ? formatUsdCompact(row.edBaselineRealUsd)
                  : 'Not compiled'}
              </Text>
            </View>
          ))}
        </View>

        <View style={[styles.tableBox, { borderColor: theme.border }]}>
          <View style={[styles.tableRow, { backgroundColor: theme.surfaceSunken }]}>
            <Text variant="meta" colorRole="inkMuted" style={styles.tableCellFlex}>
              Isolated one-time stream (excluded from baseline)
            </Text>
            <Text variant="meta" colorRole="inkMuted" style={styles.tabular}>
              FY24 USD
            </Text>
          </View>
          {hbcu.isolatedStreams.map((stream) => (
            <View
              key={stream.id}
              style={[
                styles.tableRow,
                { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth },
              ]}
            >
              <Text variant="meta" colorRole="ink" style={styles.tableCellFlex}>
                {stream.label}
              </Text>
              <Text variant="meta" colorRole="accent" style={styles.tabular}>
                {formatUsdCompact(stream.constantFy2024Usd)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  const maxBaseline = Math.max(
    ...hbcu.benchmarkFyRows.flatMap((row) => [row.ncsesRealUsd, row.edBaselineRealUsd ?? 0]),
    1,
  );
  const count = Math.max(hbcu.benchmarkFyRows.length, 1);
  const slotWidth = width > 0 ? (width - space['1'] * (count - 1)) / count : 48;
  const barGap = slotWidth < 46 ? 2 : 3;
  const barWidth = Math.max(5, Math.min(11, Math.floor((slotWidth - barGap - 4) / 2)));

  return (
    <View style={styles.groupedWrap} testID="pocket-data-hbcu-chart">
      <View style={styles.scaleMetaRow}>
        <Text variant="meta" colorRole="inkMuted">
          Recurring federal series (Constant FY 2024 USD)
        </Text>
        <Text variant="meta" colorRole="inkMuted" style={styles.tabular}>
          0 to {formatUsdCompact(maxBaseline)}
        </Text>
      </View>

      <View style={[styles.columnChart, { borderBottomColor: theme.border }]} onLayout={onLayout}>
        {hbcu.benchmarkFyRows.map((row) => {
          const ncsesH = Math.max(4, Math.round((row.ncsesRealUsd / maxBaseline) * 62));
          const edH =
            row.edBaselineRealUsd !== undefined
              ? Math.max(4, Math.round((row.edBaselineRealUsd / maxBaseline) * 62))
              : 0;
          return (
            <View
              key={row.fiscalYear}
              style={styles.columnSlot}
              accessible
              accessibilityLabel={`FY ${row.fiscalYear}: NSF NCSES ${formatUsdCompact(row.ncsesRealUsd)} (${row.ncsesShareNddPct.toFixed(3)}% non-defense discretionary)${row.edBaselineRealUsd !== undefined ? `, ED Title III baseline ${formatUsdCompact(row.edBaselineRealUsd)}` : ''}`}
            >
              <View style={[styles.pairedColWrap, { gap: barGap }]}>
                <View
                  style={[
                    styles.pairedBar,
                    {
                      width: barWidth,
                      height: ncsesH,
                      backgroundColor: theme.accentGraphic,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.pairedBar,
                    {
                      width: barWidth,
                      height: edH,
                      backgroundColor: theme.borderControl,
                    },
                  ]}
                />
              </View>
              <Text
                variant="meta"
                colorRole="inkMuted"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
                style={styles.axisLabel}
              >
                {`'${String(row.fiscalYear).slice(2)}`}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.accentGraphic }]} />
          <Text variant="meta" colorRole="inkMuted">
            NSF/NCSES S&amp;E (FY08-24)
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.borderControl }]} />
          <Text variant="meta" colorRole="inkMuted">
            ED Title III Part B + F (FY16-24)
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.exhibitCalloutInset,
          { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
        ]}
      >
        <Text variant="meta" colorRole="accent">
          ISOLATED ONE-TIME STREAMS (EXCLUDED FROM RECURRING BASELINE)
        </Text>
        {hbcu.isolatedStreams.map((stream) => (
          <View key={stream.id} style={styles.barLabelRow}>
            <Text variant="caption" colorRole="ink" style={styles.labelShrink}>
              {stream.label}
            </Text>
            <Text variant="meta" colorRole="ink" style={[styles.boldText, styles.tabular]}>
              {formatUsdCompact(stream.constantFy2024Usd)}
            </Text>
          </View>
        ))}
        <Divider />
        <Text variant="caption" colorRole="inkMuted" testID="pocket-data-hbcu-p02-note">
          Congress appropriates funding and the executive signs and executes it. Agency totals are
          observed federal series (OMB Tables 8.1 &amp; 10.1), not causal scores of a presidency.
        </Text>
        <Pressable
          accessibilityRole="button"
          testID="pocket-data-open-hbcus"
          onPress={() => {
            triggerSelectionHaptic();
            router.push('/hbcus' as never);
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space['1'],
            paddingTop: space['1'],
            minHeight: 34,
          }}
        >
          <NavIcon name="school" size={14} color={theme.accent} />
          <Text variant="caption" colorRole="accent" style={{ fontWeight: '600' }}>
            Browse all 102 HBCUs
          </Text>
          <Ionicons name="chevron-forward" size={13} color={theme.accent} />
        </Pressable>
      </View>
    </View>
  );
}

function CardVisual({
  item,
  mode,
}: {
  readonly item: PocketCardItem;
  readonly mode: 'chart' | 'table';
}) {
  const theme = useThemeColors();
  const { width: censusWidth, onLayout: onCensusLayout } = useChartContainerWidth();

  // --- Observed T1 HBCU Federal Funding Ledger ---
  if (item.kind === 'hbcuFiscal' && item.hbcuFiscal) {
    return <HbcuObservedLedgerVisual hbcu={item.hbcuFiscal} mode={mode} />;
  }

  // --- v5 Exhibit A: Great Migration (1900-2020) ---
  if (item.kind === 'greatMigration' && item.greatMigration) {
    const gm = item.greatMigration.payload;
    if (mode === 'table') {
      return (
        <View style={styles.exhibitTableStack}>
          <View style={[styles.tableBox, { borderColor: theme.border }]}>
            <View style={[styles.tableRow, { backgroundColor: theme.surfaceSunken }]}>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
                Decade
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
                South
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
                MW / NE
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableColRight}>
                West
              </Text>
            </View>
            {gm.regionalShares.map((row) => (
              <View
                key={row.decade}
                style={[
                  styles.tableRow,
                  { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <Text variant="meta" style={[styles.tableCol, styles.tabular]}>
                  {row.decade}
                </Text>
                <Text variant="meta" colorRole="accent" style={[styles.tableCol, styles.tabular]}>
                  {row.southPct}%
                </Text>
                <Text variant="meta" colorRole="inkMuted" style={[styles.tableCol, styles.tabular]}>
                  {row.midwestPct}% / {row.northeastPct}%
                </Text>
                <Text
                  variant="meta"
                  colorRole="inkMuted"
                  style={[styles.tableColRight, styles.tabular]}
                >
                  {row.westPct}%
                </Text>
              </View>
            ))}
          </View>
          <View style={[styles.tableBox, { borderColor: theme.border }]}>
            <View style={[styles.tableRow, { backgroundColor: theme.surfaceSunken }]}>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
                State
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
                1910
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableColRight}>
                1970 / 2020
              </Text>
            </View>
            {gm.stateTrajectories.map((row) => (
              <View
                key={row.stateName}
                style={[
                  styles.tableRow,
                  { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <Text variant="meta" style={styles.tableCol} numberOfLines={1}>
                  {row.stateName}
                </Text>
                <Text variant="meta" colorRole="inkMuted" style={[styles.tableCol, styles.tabular]}>
                  {formatStripValue(row.black1910, 'count')}
                </Text>
                <Text
                  variant="meta"
                  colorRole="accent"
                  style={[styles.tableColRight, styles.tabular]}
                >
                  {formatStripValue(row.black1970, 'count')} /{' '}
                  {formatStripValue(row.black2020, 'count')}
                </Text>
              </View>
            ))}
          </View>
        </View>
      );
    }

    return <GreatMigrationResponsiveChart gm={gm} />;
  }

  // --- v5 Exhibit B: Cocaine Sentencing (21 U.S.C. 841) & State Custody ---
  if (item.kind === 'cocaineSentencing' && item.cocaineSentencing) {
    const cs = item.cocaineSentencing.payload;
    const latestCustody = cs.custodyHeadcountShares.at(-1);
    if (mode === 'table') {
      return (
        <View style={styles.exhibitTableStack}>
          <View style={[styles.tableBox, { borderColor: theme.border }]}>
            <View style={[styles.tableRow, { backgroundColor: theme.surfaceSunken }]}>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
                Weight
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
                1986 (100:1)
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableColRight}>
                2010 (18:1)
              </Text>
            </View>
            {cs.statutoryCliffs.map((row) => (
              <View
                key={row.weightGrams}
                style={[
                  styles.tableRow,
                  { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <Text variant="meta" style={[styles.tableCol, styles.tabular]}>
                  {formatCount(row.weightGrams)}g
                </Text>
                <Text variant="meta" colorRole="accent" style={[styles.tableCol, styles.tabular]}>
                  {row.crackFloor1986Years}y / {row.powderFloor1986Years}y
                </Text>
                <Text
                  variant="meta"
                  colorRole="inkMuted"
                  style={[styles.tableColRight, styles.tabular]}
                >
                  {row.crackFloor2010Years}y / {row.powderFloor2010Years}y
                </Text>
              </View>
            ))}
          </View>
          <View style={[styles.tableBox, { borderColor: theme.border }]}>
            <View style={[styles.tableRow, { backgroundColor: theme.surfaceSunken }]}>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
                Year
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
                State Black
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.tableColRight}>
                Fed Black
              </Text>
            </View>
            {cs.custodyHeadcountShares.map((row) => (
              <View
                key={row.year}
                style={[
                  styles.tableRow,
                  { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <Text variant="meta" style={[styles.tableCol, styles.tabular]}>
                  {row.year}
                </Text>
                <Text variant="meta" colorRole="accent" style={[styles.tableCol, styles.tabular]}>
                  {formatCount(row.stateBlack)} ({row.stateShareOfBlackPrisonersPct.toFixed(1)}%)
                </Text>
                <Text
                  variant="meta"
                  colorRole="inkMuted"
                  style={[styles.tableColRight, styles.tabular]}
                >
                  {formatCount(row.federalBlack)} ({row.federalShareOfBlackPrisonersPct.toFixed(1)}
                  %)
                </Text>
              </View>
            ))}
          </View>
        </View>
      );
    }

    return (
      <View style={styles.barsStack}>
        {latestCustody ? (
          <>
            <View style={styles.barGroup}>
              <View style={styles.barLabelRow}>
                <Text variant="caption" style={styles.labelShrink}>
                  State prisons (under state prison jurisdiction, {latestCustody.year})
                </Text>
                <Text variant="meta" colorRole="accent" style={styles.tabular}>
                  {formatCount(latestCustody.stateBlack)} (
                  {latestCustody.stateShareOfBlackPrisonersPct.toFixed(1)}%)
                </Text>
              </View>
              <View style={[styles.barTrack, { backgroundColor: theme.surfaceSunken }]}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${latestCustody.stateShareOfBlackPrisonersPct}%`,
                      backgroundColor: theme.accentGraphic,
                    },
                  ]}
                />
              </View>
            </View>
            <View style={styles.barGroup}>
              <View style={styles.barLabelRow}>
                <Text variant="caption" colorRole="inkMuted" style={styles.labelShrink}>
                  Federal prisons (where 21 U.S.C. 841 applies)
                </Text>
                <Text variant="meta" colorRole="inkMuted" style={styles.tabular}>
                  {formatCount(latestCustody.federalBlack)} (
                  {latestCustody.federalShareOfBlackPrisonersPct.toFixed(1)}%)
                </Text>
              </View>
              <View style={[styles.barTrack, { backgroundColor: theme.surfaceSunken }]}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.max(8, latestCustody.federalShareOfBlackPrisonersPct)}%`,
                      backgroundColor: theme.borderControl,
                    },
                  ]}
                />
              </View>
            </View>
          </>
        ) : null}
        <View
          style={[
            styles.exhibitCallout,
            { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
          ]}
        >
          <Text variant="meta" colorRole="accent">
            21 U.S.C. 841 MANDATORY FLOORS (CRACK VS. POWDER)
          </Text>
          <Text variant="caption" colorRole="inkMuted">
            1986 Act (100:1): 5g crack or 500g powder = 5-yr floor; 50g crack or 5,000g powder =
            10-yr floor. 2010 Fair Sentencing Act (18:1): 28g crack or 500g powder = 5-yr floor;
            280g crack or 5,000g powder = 10-yr floor.
          </Text>
        </View>
      </View>
    );
  }

  // --- Table Mode for Standard Series ---
  if (mode === 'table') {
    if (item.kind === 'pair' && item.pair) {
      return (
        <View style={[styles.tableBox, { borderColor: theme.border }]}>
          <View style={[styles.tableRow, { backgroundColor: theme.surfaceSunken }]}>
            <Text variant="caption" style={styles.tableCellFlex}>
              {item.pair.primary.label}
            </Text>
            <Text variant="meta" colorRole="accent" style={styles.tabular}>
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
            <Text variant="meta" colorRole="inkMuted" style={styles.tabular}>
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
              <Text variant="meta" style={[styles.tableCol, styles.tabular]}>
                {row.year}
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={[styles.tableCol, styles.tabular]}>
                {row.count}
              </Text>
              <Text
                variant="meta"
                colorRole="accent"
                style={[styles.tableColRight, styles.tabular]}
              >
                {row.share}%
              </Text>
            </View>
          ))}
        </View>
      );
    }

    if (item.kind === 'single' && item.grouped) {
      const s0 = item.grouped.series[0]!;
      const rows = item.grouped.tablePoints ?? item.grouped.points;
      return (
        <View style={[styles.tableBox, { borderColor: theme.border }]}>
          <View style={[styles.tableRow, { backgroundColor: theme.surfaceSunken }]}>
            <Text variant="meta" colorRole="inkMuted" style={styles.tableCol}>
              Period
            </Text>
            <Text
              variant="meta"
              colorRole="inkMuted"
              style={styles.tableColRight}
              numberOfLines={1}
            >
              {s0.label}
            </Text>
          </View>
          {rows.map((pt) => {
            const v0 = pt.values[s0.id];
            return (
              <View
                key={pt.period}
                style={[
                  styles.tableRow,
                  { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <Text variant="meta" style={[styles.tableCol, styles.tabular]}>
                  {pt.period}
                </Text>
                <Text
                  variant="meta"
                  colorRole="accent"
                  style={[styles.tableColRight, styles.tabular]}
                >
                  {v0 !== undefined ? formatDataValue(v0, item.grouped!.unit) : 'n/a'}
                </Text>
              </View>
            );
          })}
        </View>
      );
    }

    if (item.grouped) {
      const s0 = item.grouped.series[0]!;
      const s1 = item.grouped.series[1]!;
      const rows = item.grouped.tablePoints ?? item.grouped.points;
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
          {rows.map((pt) => {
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
                <Text variant="meta" style={[styles.tableCol, styles.tabular]}>
                  {pt.period}
                </Text>
                <Text variant="meta" colorRole="accent" style={[styles.tableCol, styles.tabular]}>
                  {v0 !== undefined ? formatDataValue(v0, item.grouped!.unit) : 'n/a'}
                </Text>
                <Text
                  variant="meta"
                  colorRole="inkMuted"
                  style={[styles.tableColRight, styles.tabular]}
                >
                  {v1 !== undefined ? formatDataValue(v1, item.grouped!.unit) : 'n/a'}
                </Text>
              </View>
            );
          })}
        </View>
      );
    }
  }

  // --- Visual Chart Mode ---
  if (item.kind === 'pair' && item.pair) {
    const max = Math.max(item.pair.primary.value, item.pair.comparison.value, 1);
    const pPct = Math.max(6, Math.round((item.pair.primary.value / max) * 100));
    const cPct = Math.max(6, Math.round((item.pair.comparison.value / max) * 100));
    return (
      <View style={styles.barsStack}>
        <View style={styles.barGroup}>
          <View style={styles.barLabelRow}>
            <Text variant="caption" style={styles.labelShrink}>
              {item.pair.primary.label}
            </Text>
            <Text variant="meta" colorRole="accent" style={styles.tabular}>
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
            <Text variant="caption" colorRole="inkMuted" style={styles.labelShrink}>
              {item.pair.comparison.label}
            </Text>
            <Text variant="meta" colorRole="inkMuted" style={styles.tabular}>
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

  // Full 10-state Voting Rights Act registration comparison (no truncation!)
  if (item.kind === 'beforeAfter' && item.grouped) {
    const rows = item.grouped.points;
    const beforeLabel = item.grouped.series[0]?.label ?? 'Before the Act';
    const afterLabel = item.grouped.series[1]?.label ?? 'After the Act';
    return (
      <View style={styles.barsStack} testID="pocket-data-vra-chart">
        <View style={styles.vraLegendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: theme.borderControl }]} />
            <Text variant="meta" colorRole="inkMuted">
              {beforeLabel} (1962-64)
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: theme.accentGraphic }]} />
            <Text variant="meta" colorRole="inkMuted">
              {afterLabel} (1966-67)
            </Text>
          </View>
        </View>
        {rows.map((pt) => {
          const before = pt.values.before ?? 0;
          const after = pt.values.after ?? 0;
          const slug = pt.period.toLowerCase().replace(/\s+/g, '-');
          return (
            <View
              key={pt.period}
              style={styles.barGroup}
              accessible
              accessibilityLabel={`${pt.period}: ${before}% before the Act, ${after}% after the Act`}
              testID={`pocket-data-vra-state-${slug}`}
            >
              <View style={styles.barLabelRow}>
                <Text variant="caption" style={styles.labelShrink}>
                  {pt.period}
                </Text>
                <Text variant="meta" colorRole="accent" style={styles.tabular}>
                  {before}% to {after}%
                </Text>
              </View>
              <View style={styles.dualThinTrackStack} accessibilityElementsHidden>
                <View style={[styles.thinBarTrack, { backgroundColor: theme.surfaceSunken }]}>
                  <View
                    style={[
                      styles.thinBarFill,
                      {
                        width: `${Math.min(100, before)}%`,
                        backgroundColor: theme.borderControl,
                      },
                    ]}
                  />
                </View>
                <View style={[styles.thinBarTrack, { backgroundColor: theme.surfaceSunken }]}>
                  <View
                    style={[
                      styles.thinBarFill,
                      {
                        width: `${Math.min(100, after)}%`,
                        backgroundColor: theme.accentGraphic,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>
          );
        })}
      </View>
    );
  }

  if (item.kind === 'census' && item.censusRows) {
    const count = Math.max(item.censusRows.length, 1);
    const slotWidth = censusWidth > 0 ? (censusWidth - space['1'] * (count - 1)) / count : 48;
    const barWidth = Math.max(10, Math.min(24, Math.floor(slotWidth * 0.6)));
    return (
      <View style={styles.groupedWrap}>
        <View
          style={[styles.columnChart, { borderBottomColor: theme.border }]}
          onLayout={onCensusLayout}
        >
          {item.censusRows.map((row) => (
            <View
              key={row.year}
              style={styles.columnSlot}
              accessible
              accessibilityLabel={`${row.year}: ${row.share}% (${row.count})`}
            >
              <Text
                variant="meta"
                colorRole="accent"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
                style={styles.axisLabel}
              >
                {row.share}%
              </Text>
              <View style={styles.columnBarWrap}>
                <View
                  style={[
                    styles.columnBar,
                    {
                      width: barWidth,
                      height: Math.max(10, Math.round((row.share / 22) * 60)),
                      backgroundColor: theme.accentGraphic,
                    },
                  ]}
                />
              </View>
              <Text
                variant="meta"
                colorRole="inkMuted"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
                style={styles.axisLabel}
              >
                {row.year}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (item.kind === 'single' && item.grouped) {
    return <SingleSeriesResponsiveChart series={item.grouped} />;
  }

  if (item.grouped) {
    return <GroupedSeriesResponsiveChart series={item.grouped} />;
  }

  return null;
}

export function PocketDataScreen() {
  const theme = useThemeColors();
  const themeName = useThemeName();
  const confidence = useConfidenceColors();
  const safeInsets = useSafeAreaInsets();
  const scrollInsets = useScreenScrollInsets();
  const layout = useLayoutSize();
  const isTabletWidth = layout.widthClass !== 'compact';
  const params = useLocalSearchParams<{ topic?: string | string[] }>();
  const paramTopic = resolveTopicParam(params.topic);

  const { cards: allCards, snapshotAsOf } = useMemo(() => buildPocketCards(), []);
  const [selectedTopic, setSelectedTopic] = useState<DataTopic>(paramTopic ?? 'All');
  const [lastParamTopic, setLastParamTopic] = useState<DataTopic | undefined>(paramTopic);
  if (paramTopic !== lastParamTopic) {
    setLastParamTopic(paramTopic);
    if (paramTopic) setSelectedTopic(paramTopic);
  }
  const [methodDisclosureOpen, setMethodDisclosureOpen] = useState(false);
  const [viewModeById, setViewModeById] = useState<Record<string, 'chart' | 'table'>>({});
  const [notesOpenById, setNotesOpenById] = useState<Record<string, boolean>>({});
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);
  const [copiedCardId, setCopiedCardId] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const visibleCards = useMemo(
    () =>
      selectedTopic === 'All' ? allCards : allCards.filter((card) => card.topic === selectedTopic),
    [allCards, selectedTopic],
  );

  async function handleCopyCite(card: PocketCardItem) {
    triggerSuccessHaptic();
    const formatted = formatShortReceipt(
      card.citeCopy,
      `/data?topic=${encodeURIComponent(card.topic)}`,
    );
    try {
      await Clipboard.setStringAsync(formatted);
      setCopiedBanner(`${card.topic} citation copied with link`);
      setCopiedCardId(card.id);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedBanner(null);
        setCopiedCardId(null);
        copyTimerRef.current = null;
      }, 2200);
    } catch {
      await Share.share({ message: formatted });
    }
  }

  async function handleShareCite(card: PocketCardItem) {
    triggerLightImpact();
    const route = `/data?topic=${encodeURIComponent(card.topic)}`;
    const formatted = formatShortReceipt(card.citeCopy, route);
    try {
      await Share.share({ message: formatted, url: `https://blackstory.app${route}` });
    } catch {
      await Clipboard.setStringAsync(formatted);
      setCopiedBanner(`${card.topic} citation copied with link`);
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
          isTabletWidth ? styles.tabletCentered : undefined,
        ]}
        showsVerticalScrollIndicator={false}
        testID="pocket-data-screen"
      >
        {/* Clean Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <Text variant="meta" colorRole="accent" style={styles.kicker}>
              NATIONAL DATA · CITED BY PRIMARY AGENCY
            </Text>
            <Text variant="display" isHeading>
              Data Reference
            </Text>
            <Text variant="caption" colorRole="inkMuted">
              {DATA_INTRO.lede}
            </Text>
          </View>
          <UtilityHeaderButton testID="data-utility-button" />
        </View>

        {/* Guided Question Entry Band (archival paper / sunken surface separation) */}
        <View
          style={[
            styles.questionBand,
            {
              backgroundColor: themeName === 'light' ? brandCore.archivePaper : theme.surfaceSunken,
              borderTopColor: theme.borderStrong,
              borderBottomColor: theme.border,
            },
          ]}
          testID="pocket-data-question-band"
        >
          <LedgerSectionLabel>Start with a question</LedgerSectionLabel>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.questionRail}
          >
            {DATA_STARTER_QUESTIONS.map((q) => {
              const active = selectedTopic === q.topic;
              return (
                <Pressable
                  key={q.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  testID={`pocket-data-question-${q.id}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setSelectedTopic(active ? 'All' : q.topic);
                  }}
                  style={({ pressed }) => [
                    styles.questionCard,
                    {
                      backgroundColor: pressed
                        ? theme.surfacePressed
                        : active
                          ? theme.surfaceRaised
                          : theme.surface,
                      borderColor: active ? theme.accent : theme.borderControl,
                      borderLeftColor: theme.accent,
                    },
                  ]}
                >
                  <Text variant="meta" colorRole="accent">
                    {q.topic.toUpperCase()}
                  </Text>
                  <Text variant="bodyEmphasis" numberOfLines={2}>
                    {q.prompt}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Collapsible "How to read these figures" Disclosure + Snapshot Date */}
        <View
          style={[
            styles.disclosureCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={DATA_METHOD_DISCLOSURE.title}
            accessibilityState={{ expanded: methodDisclosureOpen }}
            onPress={() => {
              triggerSelectionHaptic();
              setMethodDisclosureOpen((prev) => !prev);
            }}
            style={({ pressed }) => [
              styles.disclosureTrigger,
              { backgroundColor: pressed ? theme.surfacePressed : 'transparent' },
            ]}
            testID="pocket-data-method-toggle"
          >
            <View style={styles.disclosureTriggerText}>
              <Text variant="caption" colorRole="ink" style={styles.boldText}>
                {DATA_METHOD_DISCLOSURE.title}
              </Text>
              <Text
                variant="meta"
                colorRole="inkMuted"
                style={styles.tabular}
                testID="pocket-data-snapshot-date"
              >
                Snapshot as of {snapshotAsOf}
              </Text>
            </View>
            <Ionicons
              name={methodDisclosureOpen ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={theme.inkMuted}
              accessibilityElementsHidden
            />
          </Pressable>

          {methodDisclosureOpen ? (
            <View
              style={[
                styles.disclosureBody,
                { borderTopColor: theme.border, backgroundColor: theme.surfaceSunken },
              ]}
              testID="pocket-data-method-body"
            >
              <View style={styles.disclosureItem}>
                <Text variant="meta" colorRole="accent">
                  {DATA_METHOD_DISCLOSURE.juxtapositionHeading.toUpperCase()}
                </Text>
                <Text variant="caption" colorRole="inkMuted">
                  {DATA_METHOD_DISCLOSURE.juxtapositionBody}
                </Text>
              </View>
              <View style={styles.disclosureItem}>
                <Text variant="meta" colorRole="accent">
                  {DATA_METHOD_DISCLOSURE.denominatorsHeading.toUpperCase()}
                </Text>
                <Text variant="caption" colorRole="inkMuted">
                  {DATA_METHOD_DISCLOSURE.denominatorsBody}
                </Text>
              </View>
              <View style={styles.disclosureItem}>
                <Text variant="meta" colorRole="accent">
                  {DATA_METHOD_DISCLOSURE.federalFundingHeading.toUpperCase()}
                </Text>
                <Text variant="caption" colorRole="inkMuted">
                  {DATA_METHOD_DISCLOSURE.federalFundingBody}
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* Cross-surface Non-Causal Handoffs (Presidents Fiscal Ledger & 3D Exhibits) */}
        <View style={styles.handoffRail} testID="pocket-data-handoffs">
          <SectionActionPill
            label="Open Presidents fiscal ledger"
            icon="institution"
            onPress={() => {
              triggerSelectionHaptic();
              router.push('/presidents?view=funding' as never);
            }}
            testID="pocket-data-handoff-presidents-funding"
          />
          <SectionActionPill
            label="3D Spatial Exhibits"
            icon="collection"
            onPress={() => {
              triggerSelectionHaptic();
              router.push('/exhibits' as never);
            }}
            testID="pocket-data-handoff-exhibits"
          />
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
              <Chip
                key={topic.id}
                label={topic.id}
                iconName={topic.icon}
                selected={active}
                accessibilityLabel={`Filter data by ${topic.id}`}
                testID={`pocket-data-topic-${topic.id.toLowerCase()}`}
                onPress={() => {
                  triggerSelectionHaptic();
                  setSelectedTopic(topic.id);
                }}
              />
            );
          })}
        </ScrollView>

        {/* Interactive Stat Cards */}
        <View style={styles.cardsStack}>
          {visibleCards.map((card) => {
            const mode = viewModeById[card.id] ?? 'chart';
            const notesOpen = Boolean(notesOpenById[card.id]);
            const exhibitEnvelope = card.greatMigration ?? card.cocaineSentencing;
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
                      <Text variant="meta" colorRole="inkMuted" style={styles.labelShrink}>
                        {card.topic.toUpperCase()} · {card.period}
                      </Text>
                    </View>
                    <Text variant="title">{card.title}</Text>
                  </View>
                  <View
                    style={[
                      styles.ratioBadge,
                      { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
                    ]}
                  >
                    <Text variant="meta" colorRole="accent" style={styles.tabular}>
                      {card.badge}
                    </Text>
                  </View>
                </View>

                <View style={styles.heroRow}>
                  <Text variant="numeral" style={styles.tabular}>
                    {card.heroValue}
                  </Text>
                  <Text variant="caption" colorRole="inkMuted" style={styles.heroCompare}>
                    {card.heroCompare}
                  </Text>
                </View>

                <CardVisual item={card} mode={mode} />

                {card.lawLinks && card.lawLinks.length > 0 ? (
                  <View style={styles.lawLinkRail}>
                    {card.lawLinks.map((link) => (
                      <Pressable
                        key={link.href}
                        accessibilityRole="link"
                        hitSlop={4}
                        onPress={() => {
                          triggerSelectionHaptic();
                          router.push(link.href as never);
                        }}
                        style={[
                          styles.lawChip,
                          { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
                        ]}
                        testID={link.testID}
                      >
                        <NavIcon name={link.icon ?? 'law'} size={13} color={theme.accent} />
                        <Text variant="meta" colorRole="accent">
                          {link.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                <View style={[styles.cardFooter, { borderTopColor: theme.border }]}>
                  <View style={styles.footerLeft}>
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={6}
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
                      hitSlop={6}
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
                  <View style={styles.footerLeft}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Copy citation for ${card.title}`}
                      hitSlop={6}
                      onPress={() => {
                        void handleCopyCite(card);
                      }}
                      style={styles.copyBtn}
                    >
                      <NavIcon name="cite" size={14} color={theme.accent} />
                      <Text variant="caption" colorRole="accent" style={styles.footerChipText}>
                        {copiedCardId === card.id ? 'Copied' : 'Copy cite'}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Share citation for ${card.title}`}
                      hitSlop={6}
                      onPress={() => {
                        void handleShareCite(card);
                      }}
                      style={styles.copyBtn}
                    >
                      <Ionicons name="share-outline" size={14} color={theme.accent} />
                      <Text variant="caption" colorRole="accent" style={styles.footerChipText}>
                        Share
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {card.sources[0] ? (
                  <Text
                    variant="meta"
                    colorRole="inkMuted"
                    numberOfLines={1}
                    style={{ marginTop: space['1'] }}
                  >
                    Source: {card.sources[0].label} · blackstory.app/data
                  </Text>
                ) : null}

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

                    {exhibitEnvelope ? (
                      <View style={styles.manifestBlock}>
                        <Text variant="meta" colorRole="accent">
                          COVERAGE MANIFEST &amp; SEAMS ({exhibitEnvelope.schemaVersion})
                        </Text>
                        {exhibitEnvelope.coverageCells
                          .filter((cell) => cell.status !== 'published' || Boolean(cell.note))
                          .map((cell) => (
                            <Text key={cell.id} variant="meta" colorRole="inkMuted">
                              {cell.status.replace(/_/g, ' ').toUpperCase()}: {cell.note ?? cell.id}
                            </Text>
                          ))}
                        {exhibitEnvelope.studies.map((study) => (
                          <View key={study.id} style={styles.studyRow}>
                            <Text variant="meta" colorRole="ink">
                              {study.clearsCausalGate ? 'CAUSAL STUDY: ' : 'DESCRIPTIVE STUDY: '}
                              {study.citationShort}
                            </Text>
                            <Text variant="meta" colorRole="inkMuted">
                              Scope: {study.sampleUniverse}. {study.limitations[0]}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : null}

                    {card.sources.map((src) => (
                      <Pressable
                        key={src.url}
                        accessibilityRole="link"
                        hitSlop={6}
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
  tabletCentered: {
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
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
  disclosureCard: {
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  disclosureTrigger: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  disclosureTriggerText: {
    flex: 1,
    gap: 2,
  },
  disclosureBody: {
    padding: space['3'],
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: space['3'],
  },
  disclosureItem: {
    gap: space['1'],
  },
  handoffRail: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space['2'],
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
  cardsStack: {
    gap: space['4'],
  },
  statCard: {
    borderRadius: radius.sm,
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
    gap: space['1'],
  },
  statTopicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  ratioBadge: {
    paddingHorizontal: space['2'],
    paddingVertical: space['1'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    flexShrink: 0,
  },
  heroRow: {
    paddingHorizontal: space['4'],
    paddingTop: space['2'],
    paddingBottom: space['3'],
    gap: 2,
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
    gap: space['1'],
  },
  barLabelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: space['2'],
  },
  labelShrink: {
    flexShrink: 1,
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
  vraLegendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['3'],
    marginBottom: space['1'],
  },
  dualThinTrackStack: {
    gap: 3,
  },
  thinBarTrack: {
    height: 6,
    width: '100%',
    borderRadius: radius.none,
    overflow: 'hidden',
  },
  thinBarFill: {
    height: '100%',
  },
  scaleMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: space['2'],
    paddingHorizontal: space['4'],
  },
  scaleMetaRowFlush: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: space['2'],
  },
  decadeChartStrip: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 76,
    paddingBottom: space['1'],
    borderBottomWidth: StyleSheet.hairlineWidth,
    width: '100%',
    overflow: 'hidden',
  },
  decadeSlot: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  decadeBarWrap: {
    height: 68,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  decadeBar: {
    borderTopLeftRadius: radius.none,
    borderTopRightRadius: radius.none,
  },
  axisTickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  milestonesCompact: {
    gap: space['1'],
    paddingTop: space['1'],
  },
  exhibitCallout: {
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    gap: space['1'],
    marginTop: space['1'],
  },
  exhibitCalloutInset: {
    marginHorizontal: space['4'],
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    gap: space['1'],
  },
  exhibitTableStack: {
    gap: space['2'],
  },
  lawLinkRail: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
    paddingHorizontal: space['4'],
    paddingBottom: space['3'],
  },
  lawChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  columnChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginHorizontal: space['4'],
    paddingBottom: space['2'],
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: space['1'],
    overflow: 'hidden',
  },
  columnSlot: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: space['1'],
  },
  columnBarWrap: {
    height: 64,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  columnBar: {
    borderTopLeftRadius: radius.none,
    borderTopRightRadius: radius.none,
  },
  groupedWrap: {
    gap: space['2'],
    paddingBottom: space['3'],
  },
  pairedColWrap: {
    height: 66,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  pairedBar: {
    borderTopLeftRadius: radius.none,
    borderTopRightRadius: radius.none,
  },
  axisLabel: {
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  endpointRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: space['2'],
    paddingHorizontal: space['4'],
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
    gap: space['2'],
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
    paddingVertical: space['2'],
    borderRadius: radius.sm,
  },
  footerChipText: {
    fontWeight: '600',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    paddingHorizontal: space['2'],
    paddingVertical: space['2'],
  },
  methodBox: {
    padding: space['4'],
    gap: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  methodCaption: {
    lineHeight: 18,
  },
  manifestBlock: {
    gap: space['1'],
    paddingVertical: space['1'],
  },
  studyRow: {
    gap: 2,
    paddingTop: space['1'],
  },
  sourceLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingVertical: space['1'],
  },
  sourceLinkText: {
    flex: 1,
  },
  boldText: {
    fontWeight: '600',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  questionBand: {
    marginHorizontal: -space['4'],
    paddingHorizontal: space['4'],
    paddingVertical: space['3'],
    borderTopWidth: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: space['2'],
  },
  questionRail: {
    flexDirection: 'row',
    gap: space['2'],
    paddingRight: space['2'],
  },
  questionCard: {
    width: 236,
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 3,
    gap: space['1'],
  },
});
