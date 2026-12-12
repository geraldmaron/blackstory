import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BUCKET_STARTS,
  along,
  bucketOf,
  bucketWords,
  cameraAt,
  countBy,
  miles,
  milesLabel,
  yearAt,
  type Camera,
} from './night-math';

test('the timeline is four half centuries and then a bar a decade', () => {
  assert.equal(BUCKET_STARTS.length, 27);
  assert.equal(bucketOf(1530), 0);
  assert.equal(bucketOf(1799), 3);
  assert.equal(bucketOf(1800), 4);
  assert.equal(bucketOf(1895), 13);
  assert.equal(bucketOf(2025), 26);
  assert.equal(bucketOf(2100), 26);
  assert.equal(bucketWords(2), 'from 1700 to 1749');
  assert.equal(bucketWords(13), 'in the 1890s');
});

test('the scrub runs from 1600 to today, and the count follows it', () => {
  assert.equal(yearAt(0), 1600);
  assert.equal(yearAt(0.15), 1800);
  assert.equal(yearAt(1), 2025);
  const years = [1530, 1800, 1800, 1890, 2020];
  assert.equal(countBy(years, 1599), 1);
  assert.equal(countBy(years, 1800), 3);
  assert.equal(countBy(years, 2100), 5);
});

test('distance is in miles and says so plainly', () => {
  // Durham to Raleigh, city hall to capitol: about 21 miles.
  const d = miles([-78.8986, 35.994], [-78.6391, 35.7804]);
  assert.ok(d > 19 && d < 23, String(d));
  assert.equal(milesLabel(0.04), 'under 0.1 mi');
  assert.equal(milesLabel(2.345), '2.3 mi');
  assert.equal(milesLabel(21.4), '21 mi');
});

test('the camera holds before the first stop, eases between, and cuts when asked', () => {
  const a: Camera = [-90, 35, 4, 44, 0];
  const b: Camera = [-78.9, 36, 15, 70, 30];
  const stops = [
    [100, a],
    [200, b],
    [300, b],
  ] as const;
  assert.deepEqual(cameraAt(stops, 0, false), a);
  assert.deepEqual(cameraAt(stops, 250, false), b);
  const mid = cameraAt(stops, 150, false);
  assert.equal(mid[2], 9.5);
  // Diving: the center is nearly home while the zoom is only halfway.
  assert.ok(Math.abs(mid[0] - b[0]) < 0.3, String(mid[0]));
  assert.deepEqual(cameraAt(stops, 140, true), a);
  assert.deepEqual(cameraAt(stops, 160, true), b);
  assert.equal(along(stops, 150)[2], 0.5);
});
