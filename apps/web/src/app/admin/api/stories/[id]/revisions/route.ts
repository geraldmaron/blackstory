import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialError } from '@/admin/editorial/http';
import { diffStoryRevisions } from '@/admin/editorial/revision-diff';
import { readStoryRevision } from '@/admin/editorial/store';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    await authorizeAdminRoute(request);
    const { id } = await params;
    const url = new URL(request.url);
    const revParam = Number(url.searchParams.get('revision') ?? '');
    const compareParam = Number(url.searchParams.get('compare') ?? '');

    if (!Number.isInteger(revParam) || revParam < 1) {
      return Response.json({ error: 'Specify a valid revision number.' }, { status: 400 });
    }

    if (Number.isInteger(compareParam) && compareParam >= 1) {
      const [before, after] = await Promise.all([
        readStoryRevision(id, compareParam),
        readStoryRevision(id, revParam),
      ]);
      if (!before || !after) {
        return Response.json({ error: 'One or both revisions were not found.' }, { status: 404 });
      }
      return Response.json({
        before,
        after,
        diff: diffStoryRevisions(before.draft, after.draft),
      });
    }

    const found = await readStoryRevision(id, revParam);
    if (!found) {
      return Response.json({ error: 'Revision not found.' }, { status: 404 });
    }
    return Response.json(found);
  } catch (e) {
    return editorialError(e);
  }
}
