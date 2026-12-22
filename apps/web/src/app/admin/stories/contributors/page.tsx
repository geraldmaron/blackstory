import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminBadge } from '@repo/ui/admin';
import { listContributors } from '@/admin/editorial/store';
import { listTags } from '@/admin/editorial/tags-store';
import { readVerifiedAdminIdentity } from '@/admin/auth/supabase-server';
import { Contributors } from '@/admin/editorial/contributors';
import { DeskTitleBar } from '@/admin/design-system/ui';
import '../stories.css';
import './contributors.css';

export const dynamic = 'force-dynamic';

export default async function ContributorPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ me?: string }>;
}) {
  const identity = await readVerifiedAdminIdentity();
  if (!identity) redirect('/admin/login');
  const params = await searchParams;
  const focusMe = params.me === '1' || params.me === 'true';

  const [profiles, tags] = await Promise.all([
    listContributors(identity.uid),
    listTags().catch(() => []),
  ]);

  return (
    <main id="main" className="editorial-workspace ds-container ds-page">
      <DeskTitleBar
        eyebrow="Editorial"
        title="Authors & contributors"
        meta={<AdminBadge>{profiles.length} profiles</AdminBadge>}
        description="Manage public author profiles, biographies, portraits, and expertise tags. Any number of authors, co-authors, researchers, editors, and fact-checkers can be credited on each story."
        actions={
          <Link href="/admin/stories" className="ds-adm-btn ds-adm-btn--secondary ds-adm-btn--sm">
            Back to stories
          </Link>
        }
      />
      <Contributors
        profiles={profiles}
        availableTags={tags}
        focusMe={focusMe}
        userEmail={identity.email ?? null}
      />
    </main>
  );
}
