import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  COCAINE_SENTENCING_EXHIBIT_FIXTURE,
  GREAT_MIGRATION_EXHIBIT_FIXTURE,
} from '@repo/domain/statistics';
import { CocaineJurisdictionAndThresholdExhibit } from './CocaineJurisdictionAndThresholdExhibit';
import { GreatMigrationEvidenceExhibit } from './GreatMigrationEvidenceExhibit';

void React;

test('GreatMigrationEvidenceExhibit renders in-frame four-lane legend, Black-community migration story, and zero em dashes', () => {
  const html = renderToStaticMarkup(
    <GreatMigrationEvidenceExhibit exhibit={GREAT_MIGRATION_EXHIBIT_FIXTURE} />,
  );
  assert.match(html, /Evidence lanes/);
  assert.match(html, /Observed Census &amp; USDA enumerations/);
  assert.match(html, /Scoped IV study \(68 SMSAs \/ 130 CZs\)/);
  assert.match(html, /Leaving the South &amp; Northern City Growth/);
  assert.match(html, /Collapse of Black Southern Farming/);
  assert.match(html, /six million Black southerners/i);
  assert.match(html, /53\.01%/);
  assert.match(html, /7 of 11/);
  assert.doesNotMatch(html, /\u2014/);
  assert.doesNotMatch(html, /Phase 1|warehouse|fixture-backed/i);
});

test('CocaineJurisdictionAndThresholdExhibit renders 2D ruled gram thresholds, human-stakes crack vs. powder story, and zero em dashes', () => {
  const html = renderToStaticMarkup(
    <CocaineJurisdictionAndThresholdExhibit exhibit={COCAINE_SENTENCING_EXHIBIT_FIXTURE} />,
  );
  assert.match(html, /Evidence lanes/);
  assert.match(html, /Statute on paper/);
  assert.match(html, /21 U\.S\.C\. 841/);
  assert.match(html, /Two Pennies vs\. Half a Kilogram/);
  assert.match(html, /Who Stood in Court &amp; the 88% State Reality/);
  assert.match(html, /two pennies in weight/i);
  assert.match(html, /2D Ruled Statutory Mass Calibration/);
  assert.match(html, /28g/);
  assert.match(html, /280g/);
  assert.match(html, /500g/);
  assert.doesNotMatch(html, /\u2014/);
  assert.doesNotMatch(html, /Phase 1|warehouse|fixture-backed/i);
});
