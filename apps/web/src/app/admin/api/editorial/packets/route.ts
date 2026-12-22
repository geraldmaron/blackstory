import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialError } from '@/admin/editorial/http';
import { FIGURES } from '@/components/data/figures/registry';
import { themeImpactPacketToView, type ThemeImpactPacket } from '@repo/domain';
import { publicThemeImpactPacketProjectionSchema } from '@repo/schemas';
import { queryPostgres } from '@/admin/lib/canonical-postgres-client';

export async function GET(request: Request) {
  try {
    await authorizeAdminRoute(request);
    const rows = await queryPostgres<{ payload: unknown }>(
      `SELECT packets.payload
       FROM published.release_theme_impact_packets packets
       JOIN published.active_release active
         ON active.id = 'active' AND active.release_id = packets.release_id
       ORDER BY packets.theme_id, packets.question_id`,
    );

    const packets = rows
      .map((row) => {
        const parsed = publicThemeImpactPacketProjectionSchema.safeParse(row.payload);
        if (!parsed.success) return null;
        return themeImpactPacketToView(row.payload as ThemeImpactPacket, { dataSource: 'live' });
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const figures = Object.values(FIGURES).map((figure) => ({
      id: figure.id,
      name: figure.name,
      hasPortrait: figure.hasPortrait,
    }));

    return Response.json({ packets, figures });
  } catch (e) {
    return editorialError(e);
  }
}
