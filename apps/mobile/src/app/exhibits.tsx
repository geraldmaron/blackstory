/**
 * `/exhibits` route: dedicated gallery for BlackStory's interactive 3D patent and spatial exhibits.
 */
import { ExhibitsGalleryScreen } from '@/features/exhibits';
import { useEditionStackBack } from '@/shell/use-edition-stack-back';

export default function ExhibitsRoute() {
  useEditionStackBack({
    fallbackHref: '/data',
    accessibilityHint: 'Returns to Data when there is no previous screen',
  });

  return <ExhibitsGalleryScreen />;
}
