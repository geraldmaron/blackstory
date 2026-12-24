/**
 * The story's progress line with the chapter name (docs/ui/DESIGN.md section 9.3, phone: "the
 * rail becomes a line"). It stays hidden at the top of the piece so the title is never repeated
 * under the navigation header, then overlays the top edge once the reader scrolls into the story.
 * The screen pushes positions in through a ref, so a scroll frame redraws this line and not the
 * story. Nothing animates: the fill is simply as wide as the reader is far.
 */
import { forwardRef, useImperativeHandle, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CHROME_MAX_FONT_SCALE, Text, space, useThemeColors } from '@/ui';
import type { StoryPosition } from './story-progress';

export type StoryProgressHandle = { readonly set: (position: StoryPosition) => void };

const REVEAL_THRESHOLD = 0.03;

function isProgressVisible(position: StoryPosition): boolean {
  return position.progress > REVEAL_THRESHOLD || position.chapter !== undefined;
}

export const StoryProgress = forwardRef<StoryProgressHandle, { readonly title: string }>(
  function StoryProgress({ title }, ref) {
    const theme = useThemeColors();
    const [position, setPosition] = useState<StoryPosition>({ progress: 0, chapter: undefined });
    useImperativeHandle(
      ref,
      () => ({
        set: (next) =>
          setPosition((current) => {
            const percent = Math.round(next.progress * 100);
            return percent === Math.round(current.progress * 100) &&
              next.chapter === current.chapter &&
              isProgressVisible(next) === isProgressVisible(current)
              ? current
              : next;
          }),
      }),
      [],
    );

    if (!isProgressVisible(position)) return null;

    const percent = Math.round(position.progress * 100);
    const name = position.chapter ?? title;

    return (
      <View
        style={[styles.bar, { backgroundColor: theme.canvas, borderBottomColor: theme.border }]}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Reading position: ${name}`}
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        testID="story-progress"
      >
        {/* Chrome, not reading text: it grows with the system size, but not past two lines' worth. */}
        <Text
          variant="meta"
          colorRole="inkMuted"
          numberOfLines={1}
          maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
          style={styles.name}
        >
          {name}
        </Text>
        <View style={[styles.track, { backgroundColor: theme.border }]}>
          <View
            style={[styles.fill, { width: `${percent}%`, backgroundColor: theme.accentGraphic }]}
          />
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    gap: space['1'],
    paddingHorizontal: space['4'],
    paddingTop: space['2'],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: {
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  track: {
    height: 2,
  },
  fill: {
    height: 2,
  },
});
