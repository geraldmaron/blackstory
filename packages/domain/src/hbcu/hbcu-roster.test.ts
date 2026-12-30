import assert from 'node:assert/strict';
import test from 'node:test';

import {
  HBCU_BY_UNIT_ID,
  HBCU_ENTITY_ID_SET,
  HBCU_ROSTER,
  HBCU_ROSTER_PROVENANCE,
  HBCU_STATES,
  filterHbcuRoster,
} from './index.js';

test('HBCU_ROSTER contains all 102 IPEDS HD2024 institutions with unique UNITIDs and zero em dashes', () => {
  assert.equal(HBCU_ROSTER.length, 102);
  assert.equal(HBCU_BY_UNIT_ID.size, 102);
  assert.equal(HBCU_ROSTER_PROVENANCE.totalInstitutions, 102);
  assert.ok(HBCU_ENTITY_ID_SET.size >= 100);
  assert.equal(HBCU_STATES.length, 21); // 19 states + DC + VI

  for (const inst of HBCU_ROSTER) {
    assert.ok(inst.unitId.length >= 5);
    assert.ok(inst.name.length > 2);
    assert.ok(inst.city.length > 1);
    assert.ok(inst.stateCode.length === 2);
    assert.ok(!inst.name.includes('—'));
    if (inst.archiveSummary) {
      assert.ok(!inst.archiveSummary.includes('—'));
    }
  }
});

test('filterHbcuRoster filters by state code and search query', () => {
  const nc = filterHbcuRoster({ stateCode: 'NC' });
  assert.ok(nc.length >= 10);
  assert.ok(nc.every((i) => i.stateCode === 'NC'));

  const howard = filterHbcuRoster({ query: 'Howard University' });
  assert.ok(howard.some((i) => i.name === 'Howard University' && i.stateCode === 'DC'));

  const uvi = filterHbcuRoster({ stateCode: 'VI' });
  assert.equal(uvi.length, 1);
  assert.equal(uvi[0]?.name, 'University of the Virgin Islands');
});
