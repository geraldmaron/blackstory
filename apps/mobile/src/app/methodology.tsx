/**
 * `/methodology` — dedicated visual Methodology screen at its own canonical route.
 */
import { MethodologyScreen } from '@/features/methodology';
import { useEditionStackBack } from '@/shell/use-edition-stack-back';

export default function MethodologyPageScreen() {
  useEditionStackBack({
    fallbackHref: '/more',
    accessibilityHint: 'Returns to More when there is no previous screen',
  });

  return <MethodologyScreen />;
}
