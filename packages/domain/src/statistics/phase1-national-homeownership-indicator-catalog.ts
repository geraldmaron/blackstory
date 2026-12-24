/**
 * Phase 1 national homeownership rate by race metric definitions — decennial (1900, 1930-2000)
 * and CPS/HVS Annual Table 22 (2003-2025).
 */
import type { Phase1IndicatorDefinition } from './phase1-indicator-catalog.js';
import { asMetricId } from './types.js';

function series(
  partial: Omit<Phase1IndicatorDefinition, 'metricId'> & { readonly metricId: string },
): Phase1IndicatorDefinition {
  return {
    ...partial,
    metricId: asMetricId(partial.metricId),
  };
}

/** Phase 1 national homeownership rate indicators pending merge into PHASE1_INDICATOR_CATALOG. */
export const PHASE1_NATIONAL_HOMEOWNERSHIP_INDICATOR_DEFINITIONS: readonly Phase1IndicatorDefinition[] =
  [
    series({
      metricId: 'census-decennial-homeownership-black-nation',
      metricDefinition:
        'Homeownership rate for Black householders (decennial Census volumes/NHGIS; 1960 is Nonwhite)',
      universe: 'occupied housing units with Black (1960 Nonwhite) householder',
      unit: 'percent',
      sourceDataset: 'Census Bureau Decennial Census of Housing / IPUMS NHGIS',
      sourceTable: 'Tenure by Race of Householder',
      sourceVariable: 'homeowner_occupied_black / occupied_black',
      geographyType: 'nation',
      estimateType: 'percentage',
      periodType: 'decennial',
      theme: 'housing',
      externalDataSourceId: 'census-historical-housing-tables',
      raceEthnicitySlice: 'black',
    }),
    series({
      metricId: 'census-decennial-homeownership-white_nh-nation',
      metricDefinition:
        'Homeownership rate for White (incl. Hispanic 1900-1970) and White Non-Hispanic (1980-2000) householders',
      universe: 'occupied housing units with White / White Non-Hispanic householder',
      unit: 'percent',
      sourceDataset: 'Census Bureau Decennial Census of Housing / IPUMS NHGIS',
      sourceTable: 'Tenure by Race and Hispanic Origin',
      sourceVariable: 'homeowner_occupied_white / occupied_white',
      geographyType: 'nation',
      estimateType: 'percentage',
      periodType: 'decennial',
      theme: 'housing',
      externalDataSourceId: 'census-historical-housing-tables',
      raceEthnicitySlice: 'white_nh',
    }),
    series({
      metricId: 'hvs-homeownership-rate-black-nation',
      metricDefinition: 'Homeownership rate for Black alone householders (CPS/HVS Table 22)',
      universe: 'occupied housing units',
      unit: 'percent',
      sourceDataset: 'U.S. Census Bureau CPS/HVS Annual Statistics 2025',
      sourceTable: 'Table 22',
      sourceVariable: 'black_alone_homeownership_rate',
      geographyType: 'nation',
      estimateType: 'percentage',
      periodType: 'annual',
      theme: 'housing',
      externalDataSourceId: 'census-historical-housing-tables',
      raceEthnicitySlice: 'black',
    }),
    series({
      metricId: 'hvs-homeownership-rate-white_nh-nation',
      metricDefinition:
        'Homeownership rate for Non-Hispanic White alone householders (CPS/HVS Table 22)',
      universe: 'occupied housing units',
      unit: 'percent',
      sourceDataset: 'U.S. Census Bureau CPS/HVS Annual Statistics 2025',
      sourceTable: 'Table 22',
      sourceVariable: 'white_non_hispanic_alone_homeownership_rate',
      geographyType: 'nation',
      estimateType: 'percentage',
      periodType: 'annual',
      theme: 'housing',
      externalDataSourceId: 'census-historical-housing-tables',
      raceEthnicitySlice: 'white_nh',
    }),
  ];
