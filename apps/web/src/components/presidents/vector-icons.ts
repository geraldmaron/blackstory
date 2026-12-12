import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faBriefcase,
  faCheckToSlot,
  faCoins,
  faGavel,
  faGraduationCap,
  faHeartPulse,
  faHouseChimney,
  faLandmark,
  faLink,
  faScaleBalanced,
  faShieldHalved,
  faUsers,
} from '@fortawesome/free-solid-svg-icons';
import type { ImpactVectorKey } from '../../lib/presidents/presidential-scoring';

export const IMPACT_VECTOR_ICONS: Readonly<Record<ImpactVectorKey, IconDefinition>> = {
  freedom: faLink,
  voting: faCheckToSlot,
  civil_rights: faScaleBalanced,
  justice: faGavel,
  courts: faLandmark,
  housing: faHouseChimney,
  education: faGraduationCap,
  labor: faBriefcase,
  funding: faCoins,
  military: faShieldHalved,
  representation: faUsers,
  health: faHeartPulse,
};
