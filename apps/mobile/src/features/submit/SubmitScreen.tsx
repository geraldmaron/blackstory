/**
 * Native Submit shell — routes corrections to the native correction handoff and opens lead
 * intake in the in-app browser.
 */
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CANONICAL_WEB_ORIGIN } from '@/features/entity/share';
import { openInAppWeb } from '@/lib/in-app-browser';
import {
  Button,
  LedgerRow,
  LedgerSectionLabel,
  NavIcon,
  Notice,
  ScreenCanvas,
  ScreenHeader,
  Text,
  screenScrollInsets,
  space,
} from '@/ui';

const LEAD_WEB_URL = `${CANONICAL_WEB_ORIGIN}/submit`;

export const SUBMIT_INTRO = {
  kicker: 'Contribute',
  title: 'Submit',
  lede: 'Help improve the archive. Corrections and new leads both use moderated forms on the website.',
} as const;

export function SubmitScreen() {
  const openCorrectionsForm = () => {
    router.push('/corrections/submit');
  };

  return (
    <ScreenCanvas edges={['left', 'right', 'bottom']}>
      <ScrollView testID="submit-screen-scroll" contentContainerStyle={styles.content}>
        <ScreenHeader
          kicker={SUBMIT_INTRO.kicker}
          title={SUBMIT_INTRO.title}
          dek={SUBMIT_INTRO.lede}
          compact
          dense
        />

        <Notice
          tone="info"
          title="Two different lanes"
          description="Corrections fix published records. Leads point the archive at sources it doesn’t have yet. Either way, nothing is published as you sent it."
        />

        <View style={styles.section}>
          <LedgerSectionLabel>Corrections</LedgerSectionLabel>
          <LedgerRow
            title="Submit a correction"
            summary="Report an error or missing citation on a published record"
            leading={<NavIcon name="correction" size={20} />}
            showChevron
            showDivider={false}
            onPress={openCorrectionsForm}
            accessibilityLabel="Submit a correction"
            accessibilityHint="Opens the submit a correction screen"
          />
          <View style={styles.actions}>
            <Button
              label="Open corrections form"
              variant="primary"
              density="compact"
              onPress={openCorrectionsForm}
              accessibilityHint="Opens the submit a correction screen"
            />
          </View>
        </View>

        <View style={styles.section}>
          <LedgerSectionLabel ruleAbove>New leads</LedgerSectionLabel>
          <Text variant="body" colorRole="ink">
            Leads (a closed group post, a family paper, an account nobody wrote down) go through a
            private review queue on the website. This app doesn’t have its own lead form yet.
          </Text>
          <View style={styles.actions}>
            <Button
              label="Open lead form on web"
              variant="ghost"
              density="compact"
              onPress={() => {
                void openInAppWeb(LEAD_WEB_URL);
              }}
              accessibilityHint="Opens the BlackStory lead form in an in-app browser"
            />
          </View>
        </View>
      </ScrollView>
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: screenScrollInsets.paddingHorizontal,
    paddingTop: screenScrollInsets.paddingTop,
    paddingBottom: screenScrollInsets.paddingBottom,
    gap: space['3'],
  },
  section: {
    gap: space['2'],
  },
  actions: {
    alignItems: 'flex-start',
    gap: space['2'],
  },
});
