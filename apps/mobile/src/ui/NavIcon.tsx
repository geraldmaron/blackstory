/**
 * Brand navigation glyphs for tabs and menu rows: native Apple SF Symbols on iOS
 * (via `expo-symbols`) with Ionicons fallback and non-iOS rendering, in a 28dp optical box
 * with copper accent when selected.
 *
 * The names here are the SEMANTIC ids from `@repo/public-contracts/destinations`, and this file
 * is the only place in the native app allowed to know an SF Symbol or Ionicon name. Web maps
 * the same ids to its own glyphs, so the two surfaces cannot end up drawing different pictures
 * for one idea.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { Platform, StyleSheet, View } from 'react-native';

import { useThemeColors } from './tokens';

export type NavIconName =
  | 'explore'
  | 'stories'
  | 'records'
  | 'more'
  | 'search'
  | 'about'
  | 'questions'
  | 'privacy'
  | 'terms'
  | 'errata'
  | 'methodology'
  | 'correction'
  | 'data'
  | 'books'
  | 'collection'
  | 'submit'
  | 'support'
  | 'memorial'
  | 'time'
  | 'evidence'
  | 'source'
  | 'design'
  | 'home'
  | 'story'
  | 'place'
  | 'school'
  | 'event'
  | 'institution'
  | 'person'
  | 'law'
  | 'case'
  | 'movement'
  | 'organization'
  | 'publication'
  | 'artifact'
  | 'invention'
  | 'handbook'
  | 'compass'
  | 'sparkle'
  | 'check'
  | 'bookmark'
  | 'share'
  | 'cite'
  | 'directions'
  | 'discussion'
  | 'filter'
  | 'utility'
  | 'settings'
  | 'wealth'
  | 'housing'
  | 'voting'
  | 'population'
  | 'health'
  | 'justice'
  | 'work'
  | 'other';

type IonName = keyof typeof Ionicons.glyphMap;

const SF_OUTLINE: Record<NavIconName, SFSymbol> = {
  explore: 'map',
  stories: 'book',
  records: 'list.bullet.rectangle',
  more: 'ellipsis.circle',
  search: 'magnifyingglass',
  about: 'info.circle',
  questions: 'questionmark.circle',
  privacy: 'lock.shield',
  terms: 'doc.plaintext',
  errata: 'pencil.and.list.clipboard',
  methodology: 'doc.text.magnifyingglass',
  correction: 'bubble.left.and.exclamationmark.bubble.right',
  data: 'chart.bar',
  books: 'books.vertical',
  collection: 'square.stack.3d.up',
  submit: 'paperplane',
  support: 'lifepreserver',
  memorial: 'leaf',
  time: 'clock',
  evidence: 'checkmark.shield',
  source: 'link',
  design: 'paintpalette',
  home: 'house',
  story: 'doc.richtext',
  place: 'mappin.and.ellipse',
  school: 'graduationcap',
  event: 'calendar',
  institution: 'building.columns',
  person: 'person.crop.circle',
  law: 'text.book.closed',
  case: 'briefcase',
  movement: 'flag',
  organization: 'person.2',
  publication: 'newspaper',
  artifact: 'cube',
  invention: 'lightbulb',
  handbook: 'book.pages',
  compass: 'safari',
  sparkle: 'sparkles',
  check: 'checkmark.circle',
  bookmark: 'bookmark',
  share: 'square.and.arrow.up',
  cite: 'quote.opening',
  directions: 'arrow.triangle.turn.up.right.diamond',
  discussion: 'bubble.left.and.bubble.right',
  filter: 'line.3.horizontal.decrease.circle',
  utility: 'line.3.horizontal',
  settings: 'gearshape',
  wealth: 'banknote',
  housing: 'house.and.flag',
  voting: 'checkmark.seal',
  population: 'person.3',
  health: 'heart.text.square',
  justice: 'scale.3d',
  work: 'briefcase',
  other: 'circle',
};

const SF_FILLED: Partial<Record<NavIconName, SFSymbol>> = {
  explore: 'map.fill',
  stories: 'book.fill',
  records: 'list.bullet.rectangle.fill',
  more: 'ellipsis.circle.fill',
  about: 'info.circle.fill',
  questions: 'questionmark.circle.fill',
  privacy: 'lock.shield.fill',
  terms: 'doc.plaintext.fill',
  correction: 'bubble.left.and.exclamationmark.bubble.right.fill',
  data: 'chart.bar.fill',
  books: 'books.vertical.fill',
  collection: 'square.stack.3d.up.fill',
  submit: 'paperplane.fill',
  support: 'lifepreserver.fill',
  memorial: 'leaf.fill',
  time: 'clock.fill',
  evidence: 'checkmark.shield.fill',
  design: 'paintpalette.fill',
  home: 'house.fill',
  story: 'doc.richtext.fill',
  school: 'graduationcap.fill',
  institution: 'building.columns.fill',
  person: 'person.crop.circle.fill',
  law: 'text.book.closed.fill',
  case: 'briefcase.fill',
  movement: 'flag.fill',
  organization: 'person.2.fill',
  publication: 'newspaper.fill',
  artifact: 'cube.fill',
  invention: 'lightbulb.fill',
  handbook: 'book.pages.fill',
  compass: 'safari.fill',
  check: 'checkmark.circle.fill',
  bookmark: 'bookmark.fill',
  directions: 'arrow.triangle.turn.up.right.diamond.fill',
  discussion: 'bubble.left.and.bubble.right.fill',
  filter: 'line.3.horizontal.decrease.circle.fill',
  settings: 'gearshape.fill',
  wealth: 'banknote.fill',
  housing: 'house.and.flag.fill',
  voting: 'checkmark.seal.fill',
  population: 'person.3.fill',
  health: 'heart.text.square.fill',
  work: 'briefcase.fill',
  other: 'circle.fill',
};

const OUTLINE: Record<NavIconName, IonName> = {
  explore: 'map-outline',
  stories: 'book-outline',
  records: 'list-outline',
  more: 'ellipsis-horizontal',
  search: 'search-outline',
  about: 'information-circle-outline',
  questions: 'help-circle-outline',
  privacy: 'shield-checkmark-outline',
  terms: 'clipboard-outline',
  errata: 'create-outline',
  methodology: 'flask-outline',
  correction: 'chatbox-ellipses-outline',
  data: 'bar-chart-outline',
  books: 'library-outline',
  collection: 'layers-outline',
  submit: 'send-outline',
  support: 'heart-outline',
  memorial: 'flower-outline',
  time: 'time-outline',
  evidence: 'shield-outline',
  source: 'link-outline',
  design: 'color-palette-outline',
  home: 'home-outline',
  story: 'newspaper-outline',
  place: 'location-outline',
  school: 'school-outline',
  event: 'calendar-outline',
  institution: 'business-outline',
  person: 'person-outline',
  law: 'document-text-outline',
  case: 'briefcase-outline',
  movement: 'flag-outline',
  organization: 'people-outline',
  publication: 'newspaper-outline',
  artifact: 'cube-outline',
  invention: 'bulb-outline',
  handbook: 'book-outline',
  compass: 'compass-outline',
  sparkle: 'sparkles-outline',
  check: 'checkmark-circle-outline',
  bookmark: 'bookmark-outline',
  share: 'share-outline',
  cite: 'document-attach-outline',
  directions: 'navigate-outline',
  discussion: 'chatbubbles-outline',
  filter: 'options-outline',
  utility: 'menu-outline',
  settings: 'settings-outline',
  wealth: 'cash-outline',
  housing: 'home-outline',
  voting: 'checkbox-outline',
  population: 'people-outline',
  health: 'medkit-outline',
  justice: 'hammer-outline',
  work: 'briefcase-outline',
  other: 'ellipse-outline',
};

const FILLED: Partial<Record<NavIconName, IonName>> = {
  explore: 'map',
  stories: 'book',
  records: 'list',
  data: 'bar-chart',
  handbook: 'book',
  bookmark: 'bookmark',
  check: 'checkmark-circle',
  discussion: 'chatbubbles',
  more: 'ellipsis-horizontal',
  search: 'search',
  settings: 'settings',
};

export type NavIconProps = {
  readonly name: NavIconName;
  readonly size?: number;
  readonly selected?: boolean;
  /** Optional explicit tint override; defaults to copper when selected, inkMuted when idle. */
  readonly color?: string;
  readonly accessibilityHidden?: boolean;
};

/** Resolves the Apple SF Symbol name for a semantic navigation icon. */
export function sfSymbolForNavIcon(name: NavIconName, selected = false): SFSymbol {
  return (selected && SF_FILLED[name]) || SF_OUTLINE[name] || 'circle';
}

export function NavIcon({
  name,
  size = 22,
  selected = false,
  color,
  accessibilityHidden = true,
}: NavIconProps) {
  const theme = useThemeColors();
  const glyph = (selected && FILLED[name]) || OUTLINE[name] || 'ellipse-outline';
  const symbol = sfSymbolForNavIcon(name, selected);
  const tintColor = color ?? (selected ? theme.accent : theme.inkMuted);
  const boxSize = Math.max(28, size);

  return (
    <View
      style={[styles.box, boxSize > 28 ? { width: boxSize, height: boxSize } : null]}
      accessibilityElementsHidden={accessibilityHidden}
      importantForAccessibility={accessibilityHidden ? 'no-hide-descendants' : 'auto'}
    >
      {Platform.OS === 'ios' ? (
        <SymbolView
          name={symbol}
          size={size}
          type="monochrome"
          weight={selected ? 'semibold' : 'regular'}
          tintColor={tintColor}
          resizeMode="scaleAspectFit"
          fallback={<Ionicons name={glyph} size={size} color={tintColor} />}
        />
      ) : (
        <Ionicons name={glyph} size={size} color={tintColor} />
      )}
    </View>
  );
}

/** Maps entity kind strings to navigation icons for list rows and search results. */
export function navIconForEntityKind(kind: string): NavIconName {
  switch (kind) {
    case 'person':
      return 'person';
    case 'place':
      return 'place';
    case 'school':
      return 'school';
    case 'event':
      return 'event';
    case 'institution':
      return 'institution';
    case 'law':
      return 'law';
    case 'case':
      return 'case';
    case 'movement':
      return 'movement';
    case 'organization':
      return 'organization';
    case 'publication':
      return 'publication';
    case 'artifact':
      return 'artifact';
    case 'invention':
      return 'invention';
    default:
      return 'other';
  }
}

const styles = StyleSheet.create({
  box: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
