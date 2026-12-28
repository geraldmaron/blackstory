/**
 * Stack route for `/presidents`: the collection list and parallel HBCU fiscal ledger
 * (web `/presidents` parity). Supports `?view=funding` or `?section=fiscal-ledger` handoffs.
 */
import { useLocalSearchParams } from 'expo-router';
import { PresidentsScreen } from '@/features/stories';
import { parsePresidentsViewParam } from '@/features/stories/presidents-offline-roster';
import { useEditionStackBack } from '@/shell/use-edition-stack-back';

export default function PresidentsRoute() {
  const params = useLocalSearchParams<{
    view?: string | string[];
    section?: string | string[];
  }>();
  const initialView = parsePresidentsViewParam(params.view ?? params.section);

  useEditionStackBack({
    fallbackHref: '/data',
    accessibilityHint: 'Returns to Data when there is no previous screen',
  });
  return <PresidentsScreen initialView={initialView} />;
}
