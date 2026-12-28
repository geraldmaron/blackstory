import { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { cabinetBed as exhibit } from '@repo/public-contracts/cabinet-bed';
import {
  ExhibitFrame,
  MIN_TOUCH_TARGET,
  Receipt,
  Segmented,
  Text,
  space,
  useReduceMotion,
  useThemeColors,
} from '@/ui';
import { CitationLink } from '../CitationLink';
import { EntityEditionPanel } from '../EntityEditionPanel';
import { SchematicStepDeck, type SchematicStepSlide } from './schematic-exhibit';

const stills = {
  desk: require('../../../../assets/exhibits/cabinet-bed/desk.webp'),
  opening: require('../../../../assets/exhibits/cabinet-bed/opening.webp'),
  bed: require('../../../../assets/exhibits/cabinet-bed/bed.webp'),
};

function CabinetBedFilm({ onFailure }: { onFailure: () => void }) {
  const theme = useThemeColors();
  const videoRef = useRef<VideoView>(null);
  const player = useVideoPlayer(
    require('../../../../assets/exhibits/cabinet-bed/cabinet-bed.mp4'),
    (video) => {
      video.muted = true;
      video.loop = true;
      video.audioMixingMode = 'mixWithOthers';
      video.play();
    },
  );
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') onFailure();
  });
  return (
    <View style={styles.filmWrap}>
      <VideoView
        ref={videoRef}
        player={player}
        nativeControls
        fullscreenOptions={{ enable: true }}
        contentFit="contain"
        {...(Platform.OS === 'android' ? { surfaceType: 'textureView' as const } : {})}
        accessibilityLabel="Goode’s desk unfolding into a bed"
        style={styles.film}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open cabinet bed animation in full screen"
        testID="cabinet-bed-fullscreen-btn"
        onPress={() => {
          void videoRef.current?.enterFullscreen();
        }}
        style={[
          styles.filmFullscreenBar,
          { backgroundColor: theme.surfaceSunken, borderTopColor: theme.border },
        ]}
      >
        <Ionicons name="expand-outline" size={15} color={theme.accent} />
        <Text variant="caption" colorRole="accent" style={styles.filmFullscreenLabel}>
          Open full screen
        </Text>
      </Pressable>
    </View>
  );
}

/** The player's lifetime ends on a switch to stills, including an OS preference change. */
export function CabinetBedExhibit({ isOnline }: { isOnline: boolean }) {
  const reduced = useReduceMotion();
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<'animation' | 'steps'>('animation');
  const still = reduced || failed;
  const slides: SchematicStepSlide[] = exhibit.steps.map(({ id, title, caption }) => ({
    id,
    title,
    caption,
    source: stills[id],
  }));

  return (
    <EntityEditionPanel kicker={exhibit.label} title={exhibit.title} testID="cabinet-bed-exhibit">
      <Text variant="editorial">{exhibit.description}</Text>
      {failed ? (
        <Text accessibilityLiveRegion="polite">Playback unavailable. Showing the steps.</Text>
      ) : null}
      {!still ? (
        <Segmented
          accessibilityLabel="Cabinet bed view"
          options={[
            { id: 'animation', label: 'Animation' },
            { id: 'steps', label: 'Steps' },
          ]}
          value={mode}
          onChange={setMode}
        />
      ) : null}
      <ExhibitFrame
        kind="figure"
        basis="Patent granted 1885"
        receipt={
          <Receipt
            link={<CitationLink citation={exhibit.citation} isOnline={isOnline} />}
            detail={exhibit.note}
          />
        }
      >
        {still || mode === 'steps' ? (
          <SchematicStepDeck exhibitTitle="Cabinet bed" steps={slides} reducedMotion={reduced} />
        ) : (
          <CabinetBedFilm onFailure={() => setFailed(true)} />
        )}
      </ExhibitFrame>
    </EntityEditionPanel>
  );
}

const styles = StyleSheet.create({
  filmWrap: { width: '100%' },
  film: { width: '100%', aspectRatio: 16 / 9 },
  filmFullscreenBar: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
  },
  filmFullscreenLabel: { fontWeight: '600' },
});
