/**
 * Correction status page keyed by receipt code. Server-rendered lookup with no
 * moderation-sensitive fields and no enumeration of other submissions.
 */
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@repo/ui';
import { clientIpFrom } from '@/lib/web-security/client-ip';
import { parentCrumb, PageFrame } from '../../../../components/page';
import { TrustMast, TrustSheet } from '../../../../components/trust';
import '../../../utility.css';
import '../../../../components/trust/trust.css';
import '../../../../components/forms/form-kit.css';
import {
  buildDefaultCorrectionRouteDependencies,
  lookupPublicStatusByReceipt,
  resolveReceiptCodeFromPath,
} from '../../api/handler';
import { CorrectionStatusPanel } from '../../CorrectionStatusPanel';

export const metadata: Metadata = {
  title: 'Correction status',
  description: 'Check the public status of a submitted correction using your receipt code.',
  // A receipt is one person's submission: never in a search index, found or not.
  robots: { index: false, follow: false },
};

type PageProps = {
  readonly params: Promise<{ readonly receiptCode: string }>;
};

export default async function CorrectionStatusPage({ params }: PageProps) {
  const { receiptCode: rawReceiptCode } = await params;
  const receiptCode = resolveReceiptCodeFromPath(rawReceiptCode);
  const deps = await buildDefaultCorrectionRouteDependencies();

  const requestHeaders = await headers();
  const host = requestHeaders.get('host') ?? 'localhost';
  const clientIp = clientIpFrom(
    new Request(`https://${host}/corrections/status/${encodeURIComponent(receiptCode)}`, {
      headers: requestHeaders,
    }),
  );
  const rateDecision = deps.statusRateLimitGuard?.evaluate({
    subject: 'anonymous',
    ...(clientIp ? { clientIp } : {}),
    clientAttested: true,
  });
  if (rateDecision && !rateDecision.allowed) {
    return (
      <PageFrame
        width="wide"
        className="ds-trust-doc"
        masthead={
          <TrustMast>
            <PageHeader
              display
              crumb={parentCrumb('/corrections/status')}
              linkAs={Link}
              title="Too many requests"
              dek="Wait a moment before checking another receipt code."
            />
          </TrustMast>
        }
      >
        <TrustSheet>
          <p className="ds-trust-copy">
            Receipt lookups are rate-limited to protect the archive. Wait a minute and try again.
          </p>
        </TrustSheet>
      </PageFrame>
    );
  }

  let status;
  try {
    status = await lookupPublicStatusByReceipt(receiptCode, deps);
  } finally {
    if (rateDecision) deps.statusRateLimitGuard?.release(rateDecision.key);
  }

  // A real 404, not a 200 page that says "not found": the designed body is in not-found.tsx.
  if (!status) notFound();

  return (
    <PageFrame
      width="wide"
      className="ds-trust-doc"
      masthead={
        <TrustMast>
          <PageHeader
            display
            crumb={parentCrumb('/corrections/status')}
            linkAs={Link}
            title="Correction status"
            dek="Only what you need to track your submission. Moderation details stay restricted."
          />
        </TrustMast>
      }
    >
      <TrustSheet>
        <CorrectionStatusPanel status={status} />
      </TrustSheet>
    </PageFrame>
  );
}
