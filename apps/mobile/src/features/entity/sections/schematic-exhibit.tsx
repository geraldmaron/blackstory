import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import type { SchematicExhibitSpec } from '@repo/public-contracts/schematic-exhibits';
import { ExhibitFrame, Image, Receipt, Segmented, Text, space, useReduceMotion } from '@/ui';
import { CitationLink } from '../CitationLink';
import { EntityEditionPanel } from '../EntityEditionPanel';

const EXHIBIT_ASSETS: Record<
  string,
  {
    readonly stills: Readonly<Record<string, number>>;
    readonly video?: number;
  }
> = {
  'traffic-signal': {
    stills: {
      flow: require('../../../../assets/exhibits/traffic-signal/flow.webp'),
      clearance: require('../../../../assets/exhibits/traffic-signal/clearance.webp'),
      reverse: require('../../../../assets/exhibits/traffic-signal/reverse.webp'),
    },
    video: require('../../../../assets/exhibits/traffic-signal/traffic-signal.mp4'),
  },
  'hayti-corridor': {
    stills: {
      district: require('../../../../assets/exhibits/hayti-corridor/district.webp'),
      corridor: require('../../../../assets/exhibits/hayti-corridor/corridor.webp'),
      remnant: require('../../../../assets/exhibits/hayti-corridor/remnant.webp'),
    },
  },
};

function SchematicFilm({
  source,
  accessibilityLabel,
  onFailure,
}: {
  readonly source: number;
  readonly accessibilityLabel: string;
  readonly onFailure: () => void;
}) {
  const player = useVideoPlayer(source, (video) => {
    video.muted = true;
    video.audioMixingMode = 'mixWithOthers';
  });
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') onFailure();
  });
  return (
    <VideoView
      player={player}
      nativeControls
      contentFit="contain"
      accessibilityLabel={accessibilityLabel}
      style={styles.film}
    />
  );
}

/** Reusable mobile Blender schematic exhibit (static multi-step or animation + steps). */
export function SchematicExhibit({
  exhibit,
  isOnline,
}: {
  readonly exhibit: SchematicExhibitSpec;
  readonly isOnline: boolean;
}) {
  const assets = EXHIBIT_ASSETS[exhibit.id];
  const reduced = useReduceMotion();
  const [failed, setFailed] = useState(false);
  const hasVideo = Boolean(assets?.video);
  const [mode, setMode] = useState<'animation' | 'steps'>(hasVideo ? 'animation' : 'steps');
  const showStepsOnly = !hasVideo || reduced || failed;
  const [width, setWidth] = useState(0);
  const stillRatio = width ? width / Math.round((width * 9) / 16) : 16 / 9;

  if (!assets) return null;

  return (
    <EntityEditionPanel
      kicker={exhibit.label}
      title={exhibit.title}
      testID={`${exhibit.id}-exhibit`}
    >
      <Text variant="editorial">{exhibit.description}</Text>
      {failed ? (
        <Text accessibilityLiveRegion="polite">Playback unavailable. Showing the steps.</Text>
      ) : null}
      {!showStepsOnly ? (
        <Segmented
          accessibilityLabel={`${exhibit.title} view`}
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
        basis={exhibit.label}
        receipt={
          <Receipt
            link={<CitationLink citation={exhibit.citation} isOnline={isOnline} />}
            detail={exhibit.note}
          />
        }
      >
        {showStepsOnly || mode === 'steps' ? (
          <View
            style={styles.steps}
            onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          >
            {exhibit.steps.map(({ id, title, caption }, index) => (
              <View key={id} style={styles.step}>
                <Text variant="bodyEmphasis">
                  {index + 1}. {title}
                </Text>
                <Image
                  source={assets.stills[id]!}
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
          <SchematicFilm
            source={assets.video!}
            accessibilityLabel={exhibit.videoAriaLabel ?? exhibit.title}
            onFailure={() => setFailed(true)}
          />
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
