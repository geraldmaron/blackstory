/**
 * Dedicated native Methodology screen pairing four Blender-backed visual figures with
 * plain-language evidence grade definitions and onward trust links.
 */
import { useLayoutEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router, useNavigation } from 'expo-router';
import {
  LedgerRow,
  LedgerSectionLabel,
  NavIcon,
  RecordMeter,
  ScreenCanvas,
  ScreenHeader,
  Text,
  screenScrollInsets,
  space,
  useThemeColors,
  type NavIconName,
} from '@/ui';
import { MethodologyFigures } from './MethodologyFigures';

type EvidenceGradeDefinition = {
  readonly tier: 'high' | 'medium' | 'low' | 'unrated';
  readonly title: string;
  readonly meaning: string;
};

const EVIDENCE_GRADES: readonly EvidenceGradeDefinition[] = [
  {
    tier: 'high',
    title: 'Grade A',
    meaning:
      'The strongest claim is graded high, and two or more independent sources back the record.',
  },
  {
    tier: 'medium',
    title: 'Grade B',
    meaning:
      'A high claim that rests on one independent source, or medium claims backed by two or more.',
  },
  {
    tier: 'low',
    title: 'Grade C',
    meaning: 'Low claims, or medium claims that rest on one independent source.',
  },
  {
    tier: 'unrated',
    title: 'Not graded',
    meaning:
      'No claim on the record cites a source yet. That means it has not been assessed, which is different from a poor grade.',
  },
];

type OnwardLink = {
  readonly href: '/errata' | '/about' | '/faq' | '/submit';
  readonly title: string;
  readonly summary: string;
  readonly icon: NavIconName;
};

const ONWARD_LINKS: readonly OnwardLink[] = [
  {
    href: '/errata',
    title: 'Errata',
    summary: 'Published corrections and dated change log',
    icon: 'errata',
  },
  {
    href: '/about',
    title: 'About',
    summary: 'What BlackStory holds and why the archive stays public',
    icon: 'about',
  },
  {
    href: '/faq',
    title: 'Questions',
    summary: 'Plain answers about sources, privacy, and coverage',
    icon: 'questions',
  },
  {
    href: '/submit',
    title: 'Submit a correction or lead',
    summary: 'Challenge a claim or share a documented source',
    icon: 'submit',
  },
];

export function MethodologyScreen() {
  const navigation = useNavigation();
  const theme = useThemeColors();

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Methodology',
      headerTitle: 'Methodology',
      headerBackTitle: 'Back',
      headerLargeTitle: false,
      headerBackButtonDisplayMode: 'minimal',
    });
  }, [navigation]);

  return (
    <ScreenCanvas edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} testID="methodology-screen">
        <ScreenHeader
          kicker="Trust"
          title="Methodology"
          dek="How records are researched, corroborated, pinned, and corrected."
          dense={false}
        />

        <MethodologyFigures />

        <View style={styles.section} testID="methodology-evidence-grades">
          <LedgerSectionLabel ruleAbove>Evidence grades</LedgerSectionLabel>
          <Text variant="caption" colorRole="inkMuted">
            Every record carries one letter (Grade A, Grade B, Grade C, or Not graded) beside a
            three-bar meter, so strength is never carried by color alone.
          </Text>
          <View style={styles.gradeList}>
            {EVIDENCE_GRADES.map((grade, index) => (
              <View
                key={grade.tier}
                style={[
                  styles.gradeRow,
                  index < EVIDENCE_GRADES.length - 1
                    ? {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.border,
                      }
                    : null,
                ]}
                testID={`methodology-grade-${grade.tier}`}
              >
                <View style={styles.gradeHeader}>
                  <Text variant="bodyEmphasis" style={styles.gradeTitle}>
                    {grade.title}
                  </Text>
                  <RecordMeter tier={grade.tier} testID={`methodology-grade-meter-${grade.tier}`} />
                </View>
                <Text variant="bodySmall" colorRole="inkMuted">
                  {grade.meaning}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section} testID="methodology-onward-links">
          <LedgerSectionLabel ruleAbove>More from the archive</LedgerSectionLabel>
          <View style={styles.linkList}>
            {ONWARD_LINKS.map((item, index) => (
              <LedgerRow
                key={item.href}
                title={item.title}
                summary={item.summary}
                leading={<NavIcon name={item.icon} size={20} />}
                showChevron
                onPress={() => router.push(item.href)}
                accessibilityLabel={`${item.title}. ${item.summary}`}
                showDivider={index < ONWARD_LINKS.length - 1}
              />
            ))}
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
  section: {
    gap: space['2'],
  },
  gradeList: {
    gap: 0,
  },
  gradeRow: {
    paddingVertical: space['3'],
    gap: space['1'],
  },
  gradeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  gradeTitle: {
    flex: 1,
  },
  linkList: {
    gap: 0,
  },
});
