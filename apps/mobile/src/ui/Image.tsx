/**
 * Themed image primitive wrapping expo-image. `alt` is required so every call
 * site provides an accessible description. When `source` is absent or the
 * network image fails, this fills the frame with `EntityMark` (geometric,
 * non-figurative) — never a broken-image glyph or generated portrait. A failed
 * load is captioned as a failed load; `fallback.reason` only describes an absent source.
 */
import { useState } from 'react';
import { Image as ExpoImage, type ImageSource } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { EntityMark, type EntityMarkProps } from './EntityMark';
import { useThemeColors } from './tokens';

export type ImageProps = {
  source: ImageSource | string | number | null | undefined;
  alt: string;
  aspectRatio?: number;
  /** `contain` shows the picture whole (a document, a story image); `cover` fills the box. */
  contentFit?: 'cover' | 'contain';
  /** Required so the fallback mark can be labeled meaningfully; also used while loading. */
  fallback: Omit<EntityMarkProps, 'entityName'> & { entityName?: string };
};

/**
 * Descriptive User-Agent sent on remote image fetches so Wikimedia Commons and archival CDNs
 * do not rate-limit or block default iOS CFNetwork/SDWebImage requests.
 */
const ARCHIVE_IMAGE_USER_AGENT = 'BlackStory/1.0 (https://blackstory.app; gerald@blackstory.app)';

function withArchiveImageHeaders(
  source: ImageSource | string | number | null | undefined,
): ImageSource | string | number | null | undefined {
  if (typeof source === 'string' && /^https?:\/\//i.test(source)) {
    return { uri: source, headers: { 'User-Agent': ARCHIVE_IMAGE_USER_AGENT } };
  }
  if (
    source &&
    typeof source === 'object' &&
    'uri' in source &&
    typeof source.uri === 'string' &&
    /^https?:\/\//i.test(source.uri)
  ) {
    const existing = source.headers ?? {};
    if ('User-Agent' in existing || 'user-agent' in existing) return source;
    return {
      ...source,
      headers: { ...existing, 'User-Agent': ARCHIVE_IMAGE_USER_AGENT },
    };
  }
  return source;
}

function resolveSourceKey(source: ImageProps['source']): string {
  if (source === null || source === undefined) return '';
  if (typeof source === 'string' || typeof source === 'number') return String(source);
  if (typeof source === 'object' && 'uri' in source && typeof source.uri === 'string') {
    return source.uri;
  }
  return '';
}

export function Image({
  source,
  alt,
  aspectRatio = 4 / 3,
  contentFit = 'cover',
  fallback,
}: ImageProps) {
  const theme = useThemeColors();
  const sourceKey = resolveSourceKey(source);
  const [status, setStatus] = useState<{
    readonly key: string;
    readonly failed: boolean;
    readonly loaded: boolean;
  }>({ key: sourceKey, failed: false, loaded: false });
  const failed = status.key === sourceKey ? status.failed : false;
  const loaded = status.key === sourceKey ? status.loaded : false;
  const hasSource = source !== null && source !== undefined && source !== '';
  const resolvedSource = withArchiveImageHeaders(source);

  const containerStyle = [
    styles.container,
    {
      aspectRatio,
      backgroundColor: theme.surfaceRaised,
      borderColor: theme.border,
      borderWidth: StyleSheet.hairlineWidth,
    },
  ];

  if (!hasSource || failed) {
    return (
      <View style={containerStyle} testID="image-fallback">
        <EntityMark
          entityName={fallback.entityName ?? alt}
          shape={fallback.shape}
          kindLabel={fallback.kindLabel}
          // A failed download is not a rights decision; never let the caller's reason speak for it.
          reason={hasSource && failed ? 'load-failed' : (fallback.reason ?? 'absent')}
          fill
        />
      </View>
    );
  }

  return (
    <View style={containerStyle}>
      {!loaded ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.surfaceRaised }]}
        />
      ) : null}
      <ExpoImage
        source={resolvedSource}
        recyclingKey={sourceKey || undefined}
        alt={alt}
        accessible
        accessibilityLabel={alt}
        contentFit={contentFit}
        transition={150}
        style={StyleSheet.absoluteFill}
        onLoad={() => setStatus({ key: sourceKey, failed: false, loaded: true })}
        onError={() => setStatus({ key: sourceKey, failed: true, loaded: false })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
