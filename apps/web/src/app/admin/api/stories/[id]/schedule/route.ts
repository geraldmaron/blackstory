import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialBody, editorialError } from '@/admin/editorial/http';
import { scheduleStoryPublication } from '@/admin/editorial/store';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await authorizeAdminRoute(request);
    const body = await editorialBody(request);
    const scheduledPublishAt =
      typeof body.scheduledPublishAt === 'string' && body.scheduledPublishAt.trim()
        ? body.scheduledPublishAt.trim()
        : null;
    if (scheduledPublishAt && Number.isNaN(Date.parse(scheduledPublishAt))) {
      return Response.json(
        { error: 'Choose a valid date and time for publication.' },
        { status: 400 },
      );
    }
    const reason =
      typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim()
        : scheduledPublishAt
          ? `Schedule story publication for ${scheduledPublishAt}`
          : 'Clear scheduled publication';
    return Response.json(
      await scheduleStoryPublication(
        actor,
        (await params).id,
        Number(body.revision),
        scheduledPublishAt,
        reason,
      ),
    );
  } catch (e) {
    return editorialError(e);
  }
}
