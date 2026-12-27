/**
 * `/support` native contact & support screen matching `apps/web/src/app/support/page.tsx`.
 *
 * Uses the same web-handoff intake pattern as `/corrections/submit` and `/submit`: opens the
 * moderated contact form on `blackstory.app` in an in-app browser sheet (preserving mobile
 * `NSPrivacyCollectedDataTypes: []` and web CSRF integrity), pairs it with a direct
 * `gerald@blackstory.app` email card (1-tap Copy + mailto), and links to existing reference pages.
 */
import { useEffect, useRef, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { Linking, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { CANONICAL_WEB_ORIGIN } from '@/features/entity/share';
import { triggerLightImpact, triggerSelectionHaptic } from '@/lib/haptics';
import { openInAppWeb } from '@/lib/in-app-browser';
import { useEditionStackBack } from '@/shell/use-edition-stack-back';
import {
  BrowseScreenShell,
  Button,
  EXTERNAL_LINK_HINT,
  LedgerRow,
  LedgerSectionLabel,
  NavIcon,
  Notice,
  Surface,
  Text,
  radius,
  space,
  useThemeColors,
  type NavIconName,
} from '@/ui';

const SUPPORT_WEB_URL = `${CANONICAL_WEB_ORIGIN}/support`;
const DIRECT_EMAIL = 'gerald@blackstory.app';

const EXISTING_ANSWERS: readonly {
  readonly id: string;
  readonly route: string;
  readonly title: string;
  readonly summary: string;
  readonly icon: NavIconName;
}[] = [
  {
    id: 'methodology',
    route: '/methodology',
    title: 'Methodology',
    summary: 'How a record gets in, what its grade means, and the rules about place.',
    icon: 'methodology',
  },
  {
    id: 'errata',
    route: '/errata',
    title: 'Errata',
    summary: 'Every correction already published, newest first.',
    icon: 'errata',
  },
  {
    id: 'faq',
    route: '/faq',
    title: 'Questions',
    summary: 'Who runs this, how AI is used, and why coverage is uneven.',
    icon: 'questions',
  },
  {
    id: 'privacy',
    route: '/privacy',
    title: 'Privacy',
    summary: 'What stays on your device, third-party services, and what this app doesn’t collect.',
    icon: 'privacy',
  },
  {
    id: 'terms',
    route: '/terms',
    title: 'Terms of service',
    summary: 'CC BY 4.0 reuse, takedowns, and the limits of this archive.',
    icon: 'terms',
  },
  {
    id: 'about',
    route: '/about',
    title: 'About',
    summary: 'What this archive is for, and what it won’t do.',
    icon: 'about',
  },
];

export default function SupportPageScreen() {
  const theme = useThemeColors();
  const [mailNotice, setMailNotice] = useState<string | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEditionStackBack({
    fallbackHref: '/more',
    accessibilityHint: 'Returns to More when there is no previous screen',
  });

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function openMailto() {
    setMailNotice(undefined);
    try {
      await Linking.openURL(`mailto:${DIRECT_EMAIL}`);
    } catch {
      setMailNotice(`No mail app is set up on this device. Copy ${DIRECT_EMAIL} instead.`);
    }
  }

  async function copyEmail() {
    triggerSelectionHaptic();
    setMailNotice(undefined);
    try {
      await Clipboard.setStringAsync(DIRECT_EMAIL);
      setCopied(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      setMailNotice(`Write directly to ${DIRECT_EMAIL}.`);
    }
  }

  const plateStyle = [
    styles.plate,
    {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
  ];

  return (
    <BrowseScreenShell
      kicker="Contact & Support"
      title="How to get an answer"
      dek="One person runs BlackStory and reads everything that comes in."
    >
      {/* Web Contact Form Handoff */}
      <Surface tone="surface" bordered radiusKey="sm" paddingKey="4" style={styles.primaryCard}>
        <Text variant="title" isHeading>
          Send a message
        </Text>
        <Text variant="bodySmall" colorRole="inkMuted">
          Ask a question, share feedback, report an accessibility barrier, or suggest a name for the
          memorial. Messages are submitted on the BlackStory website without an account.
        </Text>
        <View style={styles.primaryAction}>
          <Button
            label="Open contact form on blackstory.app"
            variant="primary"
            onPress={() => {
              triggerLightImpact();
              void openInAppWeb(SUPPORT_WEB_URL);
            }}
            accessibilityHint={EXTERNAL_LINK_HINT}
            testID="support-open-web-form"
          />
        </View>
      </Surface>

      {/* Direct Email Card */}
      <View style={styles.section}>
        <LedgerSectionLabel ruleAbove>Reach Gerald directly</LedgerSectionLabel>
        <Surface
          tone="surface"
          bordered
          radiusKey="sm"
          paddingKey="4"
          style={styles.primaryCard}
          testID="support-email-card"
        >
          <View style={styles.emailHeader}>
            <NavIcon name="submit" size={20} color={theme.accent} />
            <View style={styles.emailCopy}>
              <Text variant="bodyEmphasis">{DIRECT_EMAIL}</Text>
              <Text variant="caption" colorRole="inkMuted">
                How the archive is run, privacy requests, copyright takedowns, partnerships, or
                press.
              </Text>
            </View>
          </View>
          <View style={styles.actionRow}>
            <Button
              label="Email Gerald"
              variant="secondary"
              density="compact"
              onPress={() => void openMailto()}
              accessibilityHint={`Opens your mail app to email ${DIRECT_EMAIL}`}
              testID="support-email-gerald"
            />
            <Button
              label={copied ? 'Copied' : 'Copy email'}
              variant="ghost"
              density="compact"
              onPress={() => void copyEmail()}
              accessibilityLabel={`Copy ${DIRECT_EMAIL}`}
              testID="support-copy-email"
            />
          </View>
        </Surface>
        {mailNotice ? (
          <Notice tone="info" title="Mail unavailable" description={mailNotice} />
        ) : null}
      </View>

      {/* Structured Record Correction */}
      <Surface tone="surface" bordered radiusKey="sm" paddingKey="4" style={styles.primaryCard}>
        <Text variant="title" isHeading>
          Something in a record is wrong
        </Text>
        <Text variant="body" colorRole="inkMuted">
          File it as a correction. A person reads it against the published sources, and you get a
          receipt code to check the outcome.
        </Text>
        <View style={styles.primaryAction}>
          <Button
            label="Report a correction"
            variant="secondary"
            onPress={() => router.push('/corrections/submit')}
            accessibilityHint="Opens the submit a correction screen"
          />
        </View>
      </Surface>

      <View style={styles.section}>
        <LedgerSectionLabel ruleAbove>Answers that already exist</LedgerSectionLabel>
        <View accessibilityRole="list" testID="support-answers-plate" style={plateStyle}>
          {EXISTING_ANSWERS.map((item, index) => (
            <LedgerRow
              key={item.id}
              title={item.title}
              summary={item.summary}
              leading={<NavIcon name={item.icon} size={20} />}
              showChevron
              showDivider={index < EXISTING_ANSWERS.length - 1}
              onPress={() => router.push(item.route as never)}
            />
          ))}
        </View>
      </View>
    </BrowseScreenShell>
  );
}

const styles = StyleSheet.create({
  primaryCard: {
    gap: space['2'],
  },
  primaryAction: {
    alignItems: 'flex-start',
    marginTop: space['1'],
  },
  section: {
    gap: space['2'],
  },
  emailHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space['2'],
  },
  emailCopy: {
    flex: 1,
    gap: space['1'],
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
    marginTop: space['1'],
  },
  plate: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
});
