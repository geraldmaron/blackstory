/**
 * `/support` — native action screen matching `apps/web/src/app/support/page.tsx`.
 *
 * One primary action (file a correction), direct mailto links to the published `@blackstory.app`
 * mailboxes, and native links to existing reference pages. Flat-matte Ledger Line plates only.
 */
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { useEditionStackBack } from '@/shell/use-edition-stack-back';
import {
  BrowseScreenShell,
  Button,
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

const DIRECT_CONTACTS: readonly {
  readonly id: string;
  readonly title: string;
  readonly address: string;
  readonly summary: string;
  readonly icon: NavIconName;
}[] = [
  {
    id: 'gerald',
    title: 'Email Gerald',
    address: 'gerald@blackstory.app',
    summary: 'How the archive is run, partnerships, or press',
    icon: 'submit',
  },
  {
    id: 'corrections',
    title: 'Corrections & takedowns',
    address: 'corrections@blackstory.app',
    summary: 'Send documents, living-person concerns, or rights requests',
    icon: 'correction',
  },
  {
    id: 'support',
    title: 'App support & privacy',
    address: 'support@blackstory.app',
    summary: 'App issues, accessibility barriers, or privacy questions',
    icon: 'support',
  },
];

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
    summary: 'What stays on your device, and what this app doesn’t collect.',
    icon: 'privacy',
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

  useEditionStackBack({
    fallbackHref: '/more',
    accessibilityHint: 'Returns to More when there is no previous screen',
  });

  async function openMailto(address: string) {
    setMailNotice(undefined);
    try {
      await Linking.openURL(`mailto:${address}`);
    } catch {
      setMailNotice(`No mail app is set up on this device. Write directly to ${address}.`);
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
      kicker="Support"
      title="How to get an answer"
      dek="One person runs BlackStory and reads everything that comes in."
    >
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
            variant="primary"
            onPress={() => router.push('/corrections/submit')}
            accessibilityHint="Opens the submit a correction screen"
          />
        </View>
      </Surface>

      <View style={styles.section}>
        <LedgerSectionLabel ruleAbove>Reach Gerald directly</LedgerSectionLabel>
        <View accessibilityRole="list" testID="support-contacts-plate" style={plateStyle}>
          {DIRECT_CONTACTS.map((contact, index) => (
            <LedgerRow
              key={contact.id}
              title={contact.title}
              slug={contact.address}
              summary={contact.summary}
              leading={<NavIcon name={contact.icon} size={20} />}
              showChevron
              showDivider={index < DIRECT_CONTACTS.length - 1}
              onPress={() => void openMailto(contact.address)}
              accessibilityHint={`Opens your mail app to email ${contact.address}`}
            />
          ))}
        </View>
        {mailNotice ? (
          <Notice tone="info" title="Mail unavailable" description={mailNotice} />
        ) : null}
      </View>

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
  plate: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
});
