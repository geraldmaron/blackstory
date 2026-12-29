/**
 * Renders a `/v1/stories/{slug}` body on the phone: the wire blocks and their prose runs.
 *
 * Runs are nested native text spans, so a paragraph stays one accessible text node. A citation is
 * a small accent number that reads as "source N"; the numbered sources follow the body, in the
 * same order the numbers count. A record link opens the record natively; an outside link opens
 * the browser and says so. A block only the site can draw names itself and offers the web page,
 * so nothing in the story disappears without a trace.
 */
import { createContext, useContext, useState } from 'react';
import { Image as ExpoImage } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Linking,
  Pressable,
  StyleSheet,
  Text as NativeText,
  View,
  type TextStyle,
} from 'react-native';
import { router } from 'expo-router';
import type {
  StoryBlockV1,
  StoryImageV1,
  StoryReferenceV1,
  StoryRunV1,
} from '@repo/public-contracts/v1/story';
import {
  Divider,
  EXTERNAL_LINK_HINT,
  EntityMark,
  ExhibitFrame,
  ExhibitLightbox,
  LedgerRow,
  Link,
  MIN_TOUCH_TARGET,
  Notice,
  Receipt,
  Text,
  space,
  typeScale,
  useThemeColors,
} from '@/ui';
import { triggerLightImpact } from '@/lib/haptics';
import { sanitizeExternalHref } from '@/features/content/link-safety';
import { storyDisplayImageUrl } from '@/lib/story-image';
import { isQuietImage, storyImageBasis, storyImageKind } from './story-exhibit';

const WEB_ORIGIN = 'https://blackstory.app';

const WEB_ONLY_LABEL: Readonly<Record<string, string>> = {
  figure: 'A chart is on the web page',
  stat: 'A figure is on the web page',
  document: 'A document excerpt is on the web page',
  timeline: 'A timeline is on the web page',
  video: 'A video is on the web page',
};

function openExternal(href: string) {
  const safe = sanitizeExternalHref(href);
  if (safe) void Linking.openURL(safe);
}

const StoryCitationContext = createContext<((refNumber: number) => void) | undefined>(undefined);

/** Prose runs as nested spans inside one text node. */
export function Runs({
  runs,
  onCitePress,
}: {
  readonly runs: readonly StoryRunV1[];
  readonly onCitePress?: ((refNumber: number) => void) | undefined;
}) {
  const theme = useThemeColors();
  const contextCitePress = useContext(StoryCitationContext);
  const handleCitePress = onCitePress ?? contextCitePress;
  return (
    <>
      {runs.map((run, index) => {
        if (run.t === 'break') return <NativeText key={index}>{'\n'}</NativeText>;
        if (run.t === 'cite') {
          const previousIsCite = runs[index - 1]?.t === 'cite';
          const refNumber = run.n;
          return (
            <NativeText
              key={index}
              accessibilityRole={handleCitePress ? 'button' : undefined}
              accessibilityLabel={`Source ${refNumber}`}
              accessibilityHint={handleCitePress ? 'Shows the cited reference' : undefined}
              onPress={
                handleCitePress
                  ? () => {
                      triggerLightImpact();
                      handleCitePress(refNumber);
                    }
                  : undefined
              }
              style={{
                color: theme.accent,
                fontSize: typeScale.caption.size,
                fontWeight: '700',
                textDecorationLine: handleCitePress ? 'underline' : 'none',
              }}
            >
              {previousIsCite ? `,${refNumber}` : ` ${refNumber}`}
            </NativeText>
          );
        }
        const style: TextStyle = {
          ...(run.strong ? { fontWeight: '700' } : {}),
          ...(run.em ? { fontStyle: 'italic' } : {}),
        };
        if (run.entityId) {
          const id = run.entityId;
          return (
            <NativeText
              key={index}
              accessibilityRole="link"
              accessibilityHint="Opens the record"
              onPress={() => router.push(`/entity/${encodeURIComponent(id)}`)}
              style={[style, { color: theme.accent, textDecorationLine: 'underline' }]}
            >
              {run.text}
            </NativeText>
          );
        }
        if (run.href) {
          const href = run.href;
          return (
            <NativeText
              key={index}
              accessibilityRole="link"
              accessibilityHint={EXTERNAL_LINK_HINT}
              onPress={() => openExternal(href)}
              style={[style, { color: theme.accent, textDecorationLine: 'underline' }]}
            >
              {run.text}
            </NativeText>
          );
        }
        return (
          <NativeText key={index} style={style}>
            {run.text}
          </NativeText>
        );
      })}
    </>
  );
}

type ExhibitImageStage = {
  readonly key: string;
  readonly mode: 'primary' | 'fallback' | 'failed';
  readonly loaded: boolean;
};

/**
 * A story image as an exhibit: shown whole and in its own color, with its credit as the receipt.
 * An image whose words do not say what it is (a painting) gets crop marks and no kind; a
 * harm-adjacent one gets no crop marks. Portraits frame cleanly from the top without sidebars.
 */
export function StoryImageExhibit({
  image,
  caption,
  bleed = 0,
  defaultAspectRatio = 4 / 3,
  portrait = false,
  onInspect,
}: {
  readonly image: StoryImageV1;
  readonly caption?: string | undefined;
  /** The reading column's side padding: the exhibit runs that far past it, to the screen edge. */
  readonly bleed?: number;
  /** Fallback ratio when dimensions are absent on the wire (e.g. `4 / 5` for portrait entries). */
  readonly defaultAspectRatio?: number;
  /** Hints that the image is a portrait so it frames cleanly from the top without sidebars. */
  readonly portrait?: boolean;
  /** Optional story-wide gallery opener; falls back to an inline single-image lightbox when omitted. */
  readonly onInspect?: (() => void) | undefined;
}) {
  const theme = useThemeColors();
  const kind = storyImageKind(image);
  const quiet = isQuietImage(image);
  const aspectRatio =
    image.width && image.height
      ? Math.min(2, Math.max(0.65, image.width / image.height))
      : defaultAspectRatio;
  const isPortrait = portrait || aspectRatio <= 0.9;
  const contentFit = isPortrait ? 'cover' : 'contain';
  const contentPosition = isPortrait ? 'top' : 'center';

  const displayWidth = image.width !== undefined ? 480 : 250;
  const primaryUrl = storyDisplayImageUrl(image.url, displayWidth, image.width);
  const [stage, setStage] = useState<ExhibitImageStage>({
    key: primaryUrl,
    mode: 'primary',
    loaded: false,
  });
  const [localLightboxOpen, setLocalLightboxOpen] = useState(false);

  const activeMode = stage.key === primaryUrl ? stage.mode : 'primary';
  const isLoaded = stage.key === primaryUrl ? stage.loaded : false;
  const activeUrl = activeMode === 'primary' ? primaryUrl : image.url;
  const canInspect = !quiet && activeMode !== 'failed';

  const handleOpenInspect = () => {
    if (!canInspect) return;
    triggerLightImpact();
    if (onInspect) {
      onInspect();
    } else {
      setLocalLightboxOpen(true);
    }
  };

  const frameStyle = [
    exhibitImageStyles.container,
    {
      aspectRatio,
      backgroundColor: theme.surfaceRaised,
      borderColor: theme.border,
    },
  ];

  const picture =
    activeMode === 'failed' ? (
      <View style={frameStyle} testID="image-fallback">
        <EntityMark entityName={image.alt} reason="load-failed" fill />
      </View>
    ) : (
      <View style={exhibitImageStyles.interactiveWrap}>
        <Pressable
          disabled={!canInspect}
          accessibilityRole={canInspect ? 'button' : undefined}
          accessibilityLabel={canInspect ? `Inspect ${image.alt} in full screen` : image.alt}
          accessibilityHint={canInspect ? 'Opens full-screen zoomable view' : undefined}
          onPress={canInspect ? handleOpenInspect : undefined}
          testID="story-image-pressable"
        >
          <View style={frameStyle} testID="story-image-frame">
            {!isLoaded ? (
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[StyleSheet.absoluteFill, { backgroundColor: theme.surfaceRaised }]}
              />
            ) : null}
            <ExpoImage
              source={activeUrl}
              alt={image.alt}
              accessible={!canInspect}
              accessibilityLabel={image.alt}
              contentFit={contentFit}
              contentPosition={contentPosition}
              transition={150}
              style={StyleSheet.absoluteFill}
              onLoad={() => setStage({ key: primaryUrl, mode: activeMode, loaded: true })}
              onError={() => {
                if (activeMode === 'primary' && primaryUrl !== image.url) {
                  setStage({ key: primaryUrl, mode: 'fallback', loaded: false });
                } else {
                  setStage({ key: primaryUrl, mode: 'failed', loaded: false });
                }
              }}
            />
          </View>
        </Pressable>
        {canInspect ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${image.alt} in full screen`}
            onPress={handleOpenInspect}
            testID="story-image-fullscreen-btn"
            style={({ pressed }) => [
              exhibitImageStyles.inspectBar,
              {
                backgroundColor: pressed ? theme.surfacePressed : theme.surfaceSunken,
                borderColor: theme.border,
              },
            ]}
          >
            <Ionicons name="expand-outline" size={14} color={theme.accent} />
            <Text variant="meta" colorRole="accent" style={exhibitImageStyles.inspectLabel}>
              Tap to zoom · Full screen
            </Text>
          </Pressable>
        ) : null}
        {!onInspect && localLightboxOpen ? (
          <ExhibitLightbox
            visible={localLightboxOpen}
            index={0}
            items={[
              {
                id: image.url,
                source: image.url,
                alt: image.alt,
                title: caption || image.alt,
                kicker: kind ? kind.toUpperCase() : 'EXHIBIT',
                caption,
                credit: image.credit,
                aspectRatio:
                  image.width && image.height ? image.width / image.height : defaultAspectRatio,
              },
            ]}
            onClose={() => setLocalLightboxOpen(false)}
          />
        ) : null}
      </View>
    );

  const receipt = <Receipt source={image.credit} {...(caption ? { detail: caption } : {})} />;
  if (quiet && !kind) {
    return (
      <View style={{ gap: space['2'] }}>
        {picture}
        {receipt}
      </View>
    );
  }
  return (
    <View style={{ marginHorizontal: -bleed }}>
      <ExhibitFrame
        kind={kind ?? 'photograph'}
        basis={storyImageBasis(image)}
        variant={quiet ? 'quiet' : kind ? 'full' : 'compact'}
        receipt={receipt}
        gutter={bleed}
        testID="story-image-exhibit"
      >
        {picture}
      </ExhibitFrame>
    </View>
  );
}

const exhibitImageStyles = StyleSheet.create({
  interactiveWrap: {
    width: '100%',
  },
  container: {
    width: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  inspectBar: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
  },
  inspectLabel: {
    fontWeight: '600',
  },
});

type BlockProps = {
  readonly block: StoryBlockV1;
  readonly blockIndex: number;
  readonly webUrl: string;
  readonly bleed: number;
  /** Reports a chapter heading's offset inside the blocks, for the progress line. */
  readonly onChapterLayout?: ((text: string, y: number) => void) | undefined;
  /** Opens a story-wide navigable full-screen lightbox for an inline image block. */
  readonly onInspectImage?: ((blockIndex: number) => void) | undefined;
};

function Block({ block, blockIndex, webUrl, bleed, onChapterLayout, onInspectImage }: BlockProps) {
  const theme = useThemeColors();
  switch (block.type) {
    case 'heading':
      return (
        <Text
          variant={block.level === 2 ? 'headline' : 'title'}
          isHeading
          style={{ marginTop: space['5'] }}
          {...(block.level === 2 && onChapterLayout
            ? { onLayout: (event) => onChapterLayout(block.text, event.nativeEvent.layout.y) }
            : {})}
        >
          {block.text}
        </Text>
      );
    case 'paragraph': {
      const isOpeningByline =
        blockIndex === 0 &&
        block.runs.length > 0 &&
        block.runs.every((run) => run.t === 'text' && run.em === true) &&
        /^written by /i.test(block.runs[0]?.t === 'text' ? block.runs[0].text : '');
      if (isOpeningByline) {
        return (
          <View
            style={{
              paddingBottom: space['3'],
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: theme.border,
            }}
          >
            <Text variant="bodySmall" colorRole="inkMuted">
              <Runs runs={block.runs} />
            </Text>
          </View>
        );
      }
      return (
        <Text variant="editorial">
          <Runs runs={block.runs} />
        </Text>
      );
    }
    case 'list':
      return (
        <View style={{ gap: space['3'] }}>
          {block.items.map((item, index) => (
            <View key={index} style={{ flexDirection: 'row', gap: space['2'] }}>
              <Text variant="editorial" colorRole="accent" accessibilityElementsHidden>
                {block.style === 'number' ? `${index + 1}.` : '•'}
              </Text>
              <Text variant="editorial" style={{ flex: 1 }}>
                <Runs runs={item} />
              </Text>
            </View>
          ))}
        </View>
      );
    case 'quote':
      return (
        <View style={{ borderLeftWidth: 2, borderLeftColor: theme.ink, paddingLeft: space['3'] }}>
          <Text variant="editorial" style={{ fontStyle: 'italic' }}>
            <Runs runs={block.runs} />
          </Text>
          {block.attribution ? (
            <Text variant="caption" colorRole="inkMuted" style={{ marginTop: space['1'] }}>
              {block.attribution}
            </Text>
          ) : null}
        </View>
      );
    case 'dispute':
      return (
        <View
          style={{
            gap: space['2'],
            padding: space['3'],
            borderWidth: 1,
            borderColor: theme.border,
          }}
        >
          <Text variant="meta">{`Where the sources disagree: ${block.label}`}</Text>
          {block.sides.map((side, index) => (
            <View key={index} style={{ gap: space['1'] }}>
              <Text variant="bodySmall" style={{ fontWeight: '600' }}>
                {side.sourceLabel}
              </Text>
              <Text variant="bodySmall">{side.claim}</Text>
            </View>
          ))}
        </View>
      );
    case 'image':
      return (
        <StoryImageExhibit
          image={block.image}
          caption={block.caption}
          bleed={bleed}
          onInspect={onInspectImage ? () => onInspectImage(blockIndex) : undefined}
        />
      );
    case 'table':
      return (
        <View style={{ gap: space['2'] }}>
          <Text variant="caption" colorRole="inkMuted">
            {block.caption}
          </Text>
          {block.rows.map((row, rowIndex) => (
            <Text
              key={rowIndex}
              variant="bodySmall"
              style={block.header && rowIndex === 0 ? { fontWeight: '700' } : undefined}
            >
              {row.map((cell, cellIndex) => (
                <NativeText key={cellIndex}>
                  {cellIndex > 0 ? '  ·  ' : ''}
                  <Runs runs={cell} />
                </NativeText>
              ))}
            </Text>
          ))}
        </View>
      );
    case 'record':
      return (
        <LedgerRow
          title={block.label}
          summary="Open the record"
          showChevron
          onPress={() => router.push(`/entity/${encodeURIComponent(block.entityId)}`)}
          accessibilityHint="Opens the record"
        />
      );
    case 'webOnly':
      return (
        <View style={{ gap: space['2'] }}>
          <Notice
            tone="info"
            title={WEB_ONLY_LABEL[block.kind] ?? 'More is on the web page'}
            {...(block.caption ? { description: block.caption } : {})}
          />
          <Link href={webUrl} textRole="bodySmall">
            Open the story on the web
          </Link>
        </View>
      );
    case 'divider':
      return <Divider />;
  }
}

export function StoryBlocks({
  blocks,
  webUrl,
  bleed = 0,
  onChapterLayout,
  onInspectImage,
  onCitePress,
}: {
  readonly blocks: readonly StoryBlockV1[];
  readonly webUrl: string;
  readonly bleed?: number;
  readonly onChapterLayout?: BlockProps['onChapterLayout'];
  readonly onInspectImage?: BlockProps['onInspectImage'];
  readonly onCitePress?: ((refNumber: number) => void) | undefined;
}) {
  return (
    <StoryCitationContext.Provider value={onCitePress}>
      <View style={{ gap: space['4'] }}>
        {blocks.map((block, index) => (
          <Block
            key={index}
            block={block}
            blockIndex={index}
            webUrl={webUrl}
            bleed={bleed}
            onChapterLayout={onChapterLayout}
            onInspectImage={onInspectImage}
          />
        ))}
      </View>
    </StoryCitationContext.Provider>
  );
}

export function StoryReferences({
  references,
}: {
  readonly references: readonly StoryReferenceV1[];
}) {
  if (references.length === 0) return null;
  return (
    <View style={{ gap: space['2'], marginTop: space['6'] }}>
      <Text variant="meta" isHeading accessibilityRole="header">
        Sources
      </Text>
      {references.map((reference, index) => {
        const safe = sanitizeExternalHref(reference.url);
        const label = `${index + 1}. ${reference.label}${reference.locator ? `, ${reference.locator}` : ''}`;
        return safe ? (
          <Link key={reference.id} href={safe} textRole="bodySmall">
            {label}
          </Link>
        ) : (
          <Text key={reference.id} variant="bodySmall">
            {label}
          </Text>
        );
      })}
    </View>
  );
}

export function storyWebUrl(webPath: string): string {
  return `${WEB_ORIGIN}${webPath}`;
}
