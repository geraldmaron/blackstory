import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { cabinetBed as exhibit } from '@repo/public-contracts/cabinet-bed';
import { ExhibitFrame, Image, Receipt, Segmented, Text, space, useReduceMotion } from '@/ui';
import { CitationLink } from '../CitationLink';
import { EntityEditionPanel } from '../EntityEditionPanel';

const stills = {
  desk: require('../../../../assets/exhibits/cabinet-bed/desk.webp'),
  opening: require('../../../../assets/exhibits/cabinet-bed/opening.webp'),
  bed: require('../../../../assets/exhibits/cabinet-bed/bed.webp'),
};

function CabinetBedFilm({ onFailure }: { onFailure: () => void }) {
  const player = useVideoPlayer(
    require('../../../../assets/exhibits/cabinet-bed/cabinet-bed.mp4'),
    (video) => {
      video.muted = true;
      video.audioMixingMode = 'mixWithOthers';
    },
  );
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') onFailure();
  });
  return (
    <VideoView
      player={player}
      nativeControls
      contentFit="contain"
      accessibilityLabel="Goode’s desk unfolding into a bed"
      style={styles.film}
    />
  );
}

/** The player's lifetime ends on a switch to stills, including an OS preference change. */
export function CabinetBedExhibit({ isOnline }: { isOnline: boolean }) {
  const reduced = useReduceMotion();
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<'animation' | 'steps'>('animation');
  const still = reduced || failed;
  // Fractional image heights can leave iOS a fraction of a point short of the last caption line.
  const [width, setWidth] = useState(0);
  const stillRatio = width ? width / Math.round((width * 9) / 16) : 16 / 9;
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
          <View style={styles.steps} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
            {exhibit.steps.map(({ id, title, caption }) => (
              <View key={id} style={styles.step}>
                <Image
                  source={stills[id]}
                  alt={title}
                  aspectRatio={stillRatio}
                  contentFit="contain"
                  fallback={{ shape: 'book', kindLabel: 'Diagram' }}
                />
                <Text variant="bodySmall">{caption}</Text>
              </View>
            ))}
          </View>
        ) : (
          <CabinetBedFilm onFailure={() => setFailed(true)} />
        )}
      </ExhibitFrame>
    </EntityEditionPanel>
  );
}

const styles = StyleSheet.create({
  film: { width: '100%', aspectRatio: 16 / 9 },
  steps: { gap: space['4'] },
  step: { gap: space['2'] },
});
