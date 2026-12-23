/**
 * `/exhibits` route: dedicated gallery for BlackStory's interactive 3D patent and spatial exhibits.
 */
import { ExhibitsGalleryScreen } from '@/features/exhibits';
import { useEditionStackBack } from '@/shell/use-edition-stack-back';

export default function ExhibitsRoute() {
  useEditionStackBack({
    fallbackHref: '/archive',
    accessibilityHint: 'Returns to Archive when there is no previous screen',
  });

  return <ExhibitsGalleryScreen />;
}
