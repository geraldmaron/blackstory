/**
 * Stage one or more owner-requested PERSON records from a JSON file, so a new person can enter the
 * wave pipeline without a hand-coded cohort. Same gate as every cohort (`lib/stage-person-cohort.ts`):
 * quoted evidence, a named death date in `reviewBasis`, and an attributable approver. Staging does
 * not publish; claim, text and web review still decide that.
 *
 * Deceased people only. A living person needs a privacy review this command does not perform.
 *
 *   --file=<json array of PersonCohortRecord>
 *   DRY_RUN=0 APPLY=1 PERSON_REVIEW_APPROVED_BY="<who asked for it>" to write.
 */
import { readFileSync } from 'node:fs';
import { parsePersonFile } from './lib/person-file.ts';
import { stagePersonCohort } from './lib/stage-person-cohort.ts';

const path = process.argv.find((arg) => arg.startsWith('--file='))?.slice('--file='.length);
if (!path) throw new Error('--file= is required');

await stagePersonCohort(parsePersonFile(JSON.parse(readFileSync(path, 'utf8'))), {
  runId: 'run_owner_requested_people',
  programId: 'owner-requested-people',
  programName: 'Owner-requested people',
  lane: 'other',
  defaultTopicIds: [],
  confidence: 0.82,
  sourceCategory: 'People',
});
