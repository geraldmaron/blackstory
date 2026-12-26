/**
 * `/support` — native contact & support screen matching `apps/web/src/app/support/page.tsx`.
 *
 * Provides a lightweight in-app "Send a message" form (POSTing to `/support/api` on the
 * canonical web host with graceful fallback to email/copy), a primary "Report a correction"
 * action, direct `@blackstory.app` mailto rows with 1-tap Copy, and existing reference pages.
 */
import { useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { CANONICAL_WEB_ORIGIN } from '@/features/entity/share';
import { triggerLightImpact, triggerSelectionHaptic, triggerSuccessHaptic } from '@/lib/haptics';
import { useEditionStackBack } from '@/shell/use-edition-stack-back';
import {
  BrowseScreenShell,
  Button,
  CorrectionTextField,
  LedgerRow,
  LedgerSectionLabel,
  MIN_TOUCH_TARGET,
  NavIcon,
  Notice,
  Surface,
  Text,
  radius,
  space,
  useThemeColors,
  type NavIconName,
} from '@/ui';

const MESSAGE_TOPICS = [
  { id: 'general', label: 'General' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'memorial_or_record', label: 'Missing name' },
  { id: 'partnership', label: 'Press' },
  { id: 'accessibility_privacy', label: 'Privacy & access' },
] as const;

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
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [topic, setTopic] = useState<string>('general');
  const [replyEmail, setReplyEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sendState, setSendState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [sendError, setSendError] = useState<string | undefined>(undefined);

  useEditionStackBack({
    fallbackHref: '/more',
    accessibilityHint: 'Returns to More when there is no previous screen',
  });

  async function openMailto(address: string) {
    setMailNotice(undefined);
    try {
      await Linking.openURL(`mailto:${address}`);
    } catch {
      setMailNotice(`No mail app is set up on this device. Copy ${address} instead.`);
    }
  }

  async function copyAddress(id: string, address: string) {
    triggerSelectionHaptic();
    try {
      await Clipboard.setStringAsync(address);
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      setMailNotice(`Write directly to ${address}.`);
    }
  }

  async function handleSendMessage() {
    const trimmed = message.trim();
    if (trimmed.length < 10) {
      setSendState('error');
      setSendError('Please write at least 10 characters.');
      return;
    }

    setSendState('sending');
    setSendError(undefined);
    try {
      const response = await fetch(`${CANONICAL_WEB_ORIGIN}/support/api`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          topic,
          replyEmail: replyEmail.trim() || undefined,
          message: trimmed,
        }),
      });
      if (!response.ok) {
        setSendState('error');
        setSendError(
          'Could not send from the app right now. Tap Email Gerald or Copy below to reach us directly.',
        );
        return;
      }
      triggerSuccessHaptic();
      setSendState('sent');
      setMessage('');
    } catch {
      setSendState('error');
      setSendError(
        'You appear to be offline or unreachable. Tap Copy below to email gerald@blackstory.app.',
      );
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
      {/* Direct Message Form */}
      <Surface tone="surface" bordered radiusKey="sm" paddingKey="4" style={styles.primaryCard}>
        <Text variant="title" isHeading>
          Send a message
        </Text>
        <Text variant="bodySmall" colorRole="inkMuted">
          Ask a question, share feedback, or suggest a name for the memorial.
        </Text>

        {sendState === 'sent' ? (
          <View style={styles.sentBlock} testID="support-message-sent">
            <Notice
              tone="info"
              title="Message received"
              description="Gerald reads every note personally and replies when an email is included."
            />
            <View style={styles.primaryAction}>
              <Button
                label="Send another message"
                variant="secondary"
                density="compact"
                onPress={() => setSendState('idle')}
              />
            </View>
          </View>
        ) : (
          <View style={styles.formStack}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.topicRow}
            >
              {MESSAGE_TOPICS.map((item) => {
                const selected = topic === item.id;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setTopic(item.id);
                    }}
                    style={[
                      styles.topicPill,
                      {
                        backgroundColor: selected ? theme.ink : theme.surfaceRaised,
                        borderColor: selected ? theme.ink : theme.borderControl,
                      },
                    ]}
                  >
                    <Text variant="caption" colorRole={selected ? 'inverseInk' : 'ink'}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <CorrectionTextField
              value={message}
              onChangeText={setMessage}
              multiline
              placeholder="Write your message..."
              accessibilityLabel="Message"
              style={styles.messageInput}
              testID="support-message-input"
            />

            <CorrectionTextField
              value={replyEmail}
              onChangeText={setReplyEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Your email for a reply (optional)"
              accessibilityLabel="Your email for a reply, optional"
              testID="support-email-input"
            />

            {sendState === 'error' && sendError ? (
              <Notice tone="warning" title="Could not send" description={sendError} compact />
            ) : null}

            <View style={styles.primaryAction}>
              <Button
                label={sendState === 'sending' ? 'Sending...' : 'Send message'}
                variant="primary"
                disabled={sendState === 'sending'}
                onPress={() => {
                  triggerLightImpact();
                  void handleSendMessage();
                }}
                testID="support-send-button"
              />
            </View>
          </View>
        )}
      </Surface>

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
        <LedgerSectionLabel ruleAbove>Reach Gerald directly</LedgerSectionLabel>
        <View accessibilityRole="list" testID="support-contacts-plate" style={plateStyle}>
          {DIRECT_CONTACTS.map((contact, index) => (
            <View
              key={contact.id}
              style={[
                styles.contactRowWrap,
                index < DIRECT_CONTACTS.length - 1
                  ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }
                  : undefined,
              ]}
            >
              <View style={styles.contactRowLead}>
                <LedgerRow
                  title={contact.title}
                  slug={contact.address}
                  summary={contact.summary}
                  leading={<NavIcon name={contact.icon} size={20} />}
                  showChevron={false}
                  showDivider={false}
                  onPress={() => void openMailto(contact.address)}
                  accessibilityHint={`Opens your mail app to email ${contact.address}`}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Copy ${contact.address}`}
                onPress={() => void copyAddress(contact.id, contact.address)}
                style={({ pressed }) => [
                  styles.copyChip,
                  {
                    borderColor: copiedId === contact.id ? theme.accent : theme.borderControl,
                    backgroundColor: pressed ? theme.surfacePressed : theme.surfaceRaised,
                  },
                ]}
                testID={`support-copy-${contact.id}`}
              >
                <Text
                  variant="caption"
                  colorRole={copiedId === contact.id ? 'accent' : 'ink'}
                  style={styles.copyChipText}
                >
                  {copiedId === contact.id ? 'Copied' : 'Copy'}
                </Text>
              </Pressable>
            </View>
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
  formStack: {
    gap: space['2'],
    marginTop: space['1'],
  },
  sentBlock: {
    gap: space['2'],
  },
  topicRow: {
    flexDirection: 'row',
    gap: space['2'],
    paddingVertical: 2,
  },
  topicPill: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageInput: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  section: {
    gap: space['2'],
  },
  plate: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  contactRowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: space['3'],
  },
  contactRowLead: {
    flex: 1,
  },
  copyChip: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyChipText: {
    fontWeight: '600',
  },
});
