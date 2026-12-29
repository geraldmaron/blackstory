import { StyleSheet, View } from 'react-native';
import { reflowNarrativeText } from '@repo/public-contracts/narrative-text';
import { EvidenceGrade, ExhibitFrame, Image, Receipt, Text, space, useThemeColors } from '@/ui';
import type { EntityMarkShape } from '@/ui';
import { storyDisplayImageUrl } from '@/lib/story-image';
import { SectionHeading } from './SectionHeading';
import { buildEntityAnatomyInputs, entityEraFact } from '../entity-anatomy-facts';
import { humanizeToken } from '../format';
import type { Entity, EntityKind } from '../types';
import {
  deriveHistoricalFraming,
  historicalFramingLabel,
  isQuietRecord,
} from '../entity-view-model';

function shapeForKind(kind: string): EntityMarkShape {
  const known: Partial<Record<EntityKind, EntityMarkShape>> = {
    person: 'book',
    place: 'pin',
    event: 'pin',
    school: 'book',
    organization: 'arch',
    institution: 'arch',
    law: 'book',
    case: 'book',
    publication: 'book',
    artifact: 'pin',
    movement: 'pin',
    other: 'book',
  };
  return known[kind as EntityKind] ?? 'book';
}

function isDisplayablePlaceLabel(label: string): boolean {
  const trimmed = label.trim();
  if (trimmed.length === 0) return false;
  if (/^unknown(\s+(jurisdiction|location))?$/iu.test(trimmed)) return false;
  return !/^(united states of america|united states|u\.s\.a\.|u\.s\.|usa)$/iu.test(trimmed);
}

/** Builds intro meta row: kind (omitting generic "other") · place · era · framing label. */
export function buildIntroMetaLine(entity: Entity): string {
  const parts: string[] = [];
  if (entity.kind.trim().toLowerCase() !== 'other') {
    parts.push(humanizeToken(entity.kind));
  }
  if (isDisplayablePlaceLabel(entity.jurisdictionLabel)) {
    parts.push(entity.jurisdictionLabel.trim());
  } else if (isDisplayablePlaceLabel(entity.locationLabel)) {
    parts.push(entity.locationLabel.trim());
  }
  const era = entityEraFact(entity);
  if (era.label !== 'Undated') {
    parts.push(era.label);
  }
  parts.push(historicalFramingLabel(deriveHistoricalFraming(entity)));
  return parts.join(' · ');
}

export type IntroSectionProps = {
  readonly entity: Entity;
};

/**
 * The top of a record on a phone: kind/place/era kicker, name, summary, evidence grade, and
 * photograph (when cleared). Always leads with who/what the record is before any map plate.
 */
export function IntroSection({ entity }: IntroSectionProps) {
  const theme = useThemeColors();
  const metaLine = buildIntroMetaLine(entity);
  const anatomyInputs = buildEntityAnatomyInputs(entity);
  const image = entity.primaryImage;

  return (
    <View style={styles.intro} testID="entity-intro-section">
      {/* The record stores no date for its image, so the label never implies the period. */}
      {image ? (
        <ExhibitFrame
          kind="photograph"
          basis="date not on record"
          variant={isQuietRecord(entity) ? 'quiet' : 'full'}
          receipt={image.credit ? <Receipt source={image.credit} /> : undefined}
          testID="entity-photograph"
        >
          <Image
            source={storyDisplayImageUrl(
              image.url,
              image.width !== undefined ? 400 : 250,
              image.width,
            )}
            alt={image.alt ?? entity.displayName}
            aspectRatio={3 / 2}
            fallback={{
              entityName: entity.displayName,
              shape: shapeForKind(entity.kind),
              kindLabel: humanizeToken(entity.kind),
              reason: 'pending-rights-review',
            }}
          />
        </ExhibitFrame>
      ) : null}

      <View style={styles.name}>
        <Text variant="meta" colorRole="inkMuted" style={styles.label}>
          {metaLine}
        </Text>
        <SectionHeading level={1}>{entity.displayName}</SectionHeading>
      </View>

      {entity.summary.trim().length > 0 ? (
        <Text variant="editorial" colorRole="ink">
          {reflowNarrativeText(entity.summary)}
        </Text>
      ) : null}

      <EvidenceGrade
        tier={anatomyInputs.evidenceTier}
        {...(entity.claims.length > 0 ? { sourceCount: entity.claims.length } : {})}
      />

      {entity.topicTags.length > 0 ? (
        <View style={[styles.tags, { borderTopColor: theme.border }]}>
          <Text variant="caption" colorRole="inkMuted">
            {entity.topicTags.map((tag) => humanizeToken(tag)).join(' · ')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: {
    gap: space['3'],
  },
  name: {
    gap: space['1'],
  },
  label: {
    letterSpacing: 1.0,
    textTransform: 'uppercase',
  },
  tags: {
    paddingTop: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
