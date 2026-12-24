/**
 * `/support`: how to get an answer. A question about a record is a correction; anything else is
 * an email to the person who reads the mailbox. One primary action, the address, then where the
 * answers that already exist live.
 *
 * The contact block speaks as Gerald Dagher, because that is who reads the mailbox.
 * `SUPPORT_CONTACT` is his own address by decision (lib/config/contact.ts), and a
 * "contact the team" line over a personal inbox would be the page's only untrue sentence.
 */
import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { buildStaticPageMetadata } from '../../lib/seo/metadata-builders';
import { Button, PageHeader } from '@repo/ui';
import { parentCrumb, PageFrame, PageSection } from '../../components/page';
import { TrustLinks, TrustMast, TrustSheet } from '../../components/trust';
import {
  CORRECTIONS_CONTACT,
  INFO_CONTACT,
  SECURITY_CONTACT,
  SUPPORT_CONTACT,
} from '../../lib/config/contact';
import { CONTACTS } from '@repo/config';
import { ContactMessageForm, CopyEmailButton } from './ContactMessageForm';
import '../utility.css';
import './support.css';

void React;

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/support',
  title: 'Contact & Support',
  description:
    'Send a message, report a correction, read the BlackStory trust documentation, or reach the person who runs it.',
});

export default function SupportPage() {
  return (
    <PageFrame
      width="wide"
      className="ds-trust-doc"
      masthead={
        <TrustMast>
          <PageHeader
            display
            crumb={parentCrumb('/support')}
            linkAs={Link}
            title="Contact & support"
            dek="One person runs BlackStory and reads everything that comes in."
          />
        </TrustMast>
      }
    >
      <TrustSheet>
        <div className="ds-support__pair">
          <PageSection id="message" title="Send a message">
            <p className="ds-trust-lead">
              Ask a question, share feedback, suggest a name for the memorial, or reach out about
              partnerships or accessibility.
            </p>
            <ContactMessageForm />
          </PageSection>

          <PageSection id="contact" title="Direct email & corrections">
            <p className="ds-trust-lead">
              Prefer email? Write directly, or file a structured record correction with a receipt
              code you can track.
            </p>
            <div className="ds-support__email-row">
              <p className="ds-support__email">
                <a href={`mailto:${SUPPORT_CONTACT}`}>{SUPPORT_CONTACT}</a>
              </p>
              <CopyEmailButton address={SUPPORT_CONTACT} />
            </div>
            <p className="ds-trust-note">
              Other direct addresses, all read in the same inbox: record corrections at{' '}
              <a href={`mailto:${CORRECTIONS_CONTACT}`}>{CORRECTIONS_CONTACT}</a>, app help at{' '}
              <a href={`mailto:${CONTACTS.support}`}>{CONTACTS.support}</a>, general and press
              inquiries at <a href={`mailto:${INFO_CONTACT}`}>{INFO_CONTACT}</a>, and security
              reports at <a href={`mailto:${SECURITY_CONTACT}`}>{SECURITY_CONTACT}</a>.
            </p>
            <div className="ds-support__action">
              <Button href="/corrections">Report a record correction</Button>
            </div>
            <p className="ds-trust-note">
              A reply can take a few days. Most privacy questions are already answered in the{' '}
              <Link href="/privacy">privacy policy</Link>.
            </p>
          </PageSection>
        </div>

        <PageSection id="answers" title="Answers that already exist">
          <TrustLinks
            links={[
              {
                href: '/faq',
                title: 'Questions',
                line: 'Who runs this, how AI is used, and why coverage is uneven.',
              },
              {
                href: '/methodology',
                title: 'Methodology',
                line: 'How a record gets in, what its grade means, and the rules about place.',
              },
              {
                href: '/errata',
                title: 'Errata',
                line: 'Every correction already published, newest first.',
              },
            ]}
          />
        </PageSection>
      </TrustSheet>
    </PageFrame>
  );
}
