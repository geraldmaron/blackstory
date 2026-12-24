import { render } from '@testing-library/react-native';
import { EditorialSkeleton } from '../EditorialSkeleton';

describe('EditorialSkeleton', () => {
  it.each(['record', 'story', 'list'] as const)(
    'renders accessible %s skeleton variant',
    async (variant) => {
      const screen = await render(
        <EditorialSkeleton variant={variant} label={`Loading ${variant}`} />,
      );
      const node = screen.getByTestId('editorial-skeleton');
      expect(node.props.accessibilityRole).toBe('progressbar');
      expect(node.props.accessibilityLabel).toBe(`Loading ${variant}`);
    },
  );
});
