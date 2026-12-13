# Live catalog gate tribunal, 2026-12-13

How to sort every record that is live today into a known state, and how to keep "does this record
need work" answerable afterward. Seats: OpenAI gpt-6.2-astra at high effort (challenger), Google
gemini-4-neon at high effort (owns the gate, by the owner's assignment), Anthropic Fable 5.2 (lead:
checks claims against code and data, rules on disputes). Two rounds: independent designs, then
Astra's attack on Neon's design and Neon's final gate. The lead read every code line cited below and
ran a blind test of Neon as a reviewer before ruling. Nothing in this document is built yet.

Paths are relative to `packages/ops-data/scripts/` unless they start with `packages/` or `docs/`.

## Verdict

Accepted with controls: Neon's final gate is the gate. A record is good as it stands only when a
reviewer has returned a quoted passage for its name and for every statement it makes, the record
answers what its kind requires, and that receipt matches the record as it is served today. One
outside fact check that came back with no findings no longer counts as a pass.

## Where the live catalog stands (measured 2026-12-13)

| | Records |
| --- | --- |
| Live in the active release | 5,037 |
| Ever given an outside fact check | 21 |
| Ever given a text review | about 330 |
| Meet the existing deterministic content bar (`audit-entity-content.ts`) | 1,214 |
| Would be refused by today's depth gate (`audit-live-depth-gate.ts`) | 1,344 |
| Have a stored capture of at least one source | about 3,075 |

The 1,344 are 796 National Register summaries with a generated-template signature, 451 Green Book
rows with nothing beyond the registry line, and 97 others whose claims restate the summary. The
depth gate calls the other 3,693 "deep", but it returns deep for any non-empty context
(`lib/incremental-publish.ts:1244`), so that number says nothing about quality. No law, case,
invention or movement record meets the content bar, because the bar asks those kinds for two
narrative paragraphs and an impact statement
(`packages/domain/src/content-expectations/index.ts:71`).

## The gate

Three verdicts per record, stored separately, each starting at `unchecked`:

| Axis | Values | Question |
| --- | --- | --- |
| Truth | unchecked, wrong, unresolved, supported | Is every statement, and the name, backed by a quoted passage? |
| Depth | unchecked, listing_only, hollow, adequate | Does it say what a record of this kind must say, including why it belongs here? |
| Eligibility | unchecked, hold, eligible | Identity confirmed, privacy rule met, no open retraction or correction? |

One state with precedence was Neon's first design. Astra's case decided it: a roster-only college
record with a disputed campus would show as unverified and answer "no" to enrichment, and the depth
problem would appear only after the identity was fixed.

A record is good as it stands when all of these hold:

1. Eligibility is `eligible`.
2. Truth is `supported`: the receipt covers the name and every statement, each marked supported
   by an outside passage or settled by an official record's own content, with no high, medium,
   name or unresolved finding. The official-record exception is granted per statement, not per record.
3. Depth is `adequate`: the depth gate passes and every slot the profile requires for the kind is
   answered by a supported statement. Every kind has a `catalog_relevance` slot.
4. The receipt matches the served record: a hash of name, prose, claims, pin and status; a hash of
   the stored evidence; the policy version; the profile version.
5. The published copies agree (detail, search index, map).
6. The reviewer is not the drafter's vendor. High-risk records and records with an unknown drafter
   need two vendors.
7. The pass has not expired and no reader correction is open.

The receipt a reviewer returns lists its sources (URL or stored capture, with a verbatim passage),
one check per statement naming the sources that support it, one entry per required slot, the
eligibility answers and any findings. The runner, with no model, rejects a receipt that misses a
statement, whose passage is not found in the stored capture or in the page fetched from the quoted
URL, that cites Wikipedia as support, or that was made for an earlier version of the record.

## Who does what

| Stage | Model | Why |
| --- | --- | --- |
| 0. Inventory, privacy and status lint, depth gate, copy agreement | none | Free; sorts the 1,344 and the risk tiers |
| 1. Statement list per record | none (sentence split) | Lead's change: Neon asked for a small model; start with sentences and upgrade if compound sentences slip through |
| 2. Outside check with receipts, every record not sorted at stage 0 | OpenAI gpt-6.1-sol, medium, live search | Opens pages and returns their text; about a minute a record today |
| 3. Blind second seat where two vendors are required, plus a 5% sample of the rest | Google gemini-4-neon, high | Reads the stored captures and the pages stage 2 opened, without Sol's verdict |
| 4. Disagreements | hold; Astra high fetches any page Neon's search points to; the lead rules on passages | A disagreement never clears a record |

Astra withdrew its proposal to run Astra-high on every prospective pass: it had no evidence the time
buys anything.

## Blind test of Neon as a reviewer

Seventeen texts went to Neon at high effort with the existing fact-check prompt and no sight of
earlier findings: 13 drafts on which Sol's outside check had made findings, and the 4 corrected live
records that Sol passed.

| Measure | Result |
| --- | --- |
| Texts with known defects that Neon held | 13 of 13 |
| Sol's high findings matched on the same sentence | 17 of 18 |
| Sol's high and medium findings matched | 24 of 26 |
| Wrong record name caught ("Education" for "Educational") | yes |
| Neon high or medium findings on sentences Sol had not flagged | 10 |
| Corrected controls passed clean | 3 of 4 |
| Neon findings whose link was a search-redirect address, not the source | 52 of 53 |
| Time per record | 3.4 to 8.9 minutes, median 6 |

What it shows: Neon finds what Sol finds and more. What it cannot do through this CLI: open a page.
Its quotes are search summaries and its links are redirects, so nothing it returns can be verified
as returned. That fixes Neon's role: it owns the rule and is the deciding second seat, it judges
from page text the runner supplies, and anything its own search turns up goes back to a seat that
opens pages before it can hold or clear a record.

Limits: 17 texts, chosen and not random; Sol's findings are leads, not ground truth; the 10
Neon-only findings are not adjudicated. One of them is on a record corrected and republished the
same day: Neon holds the Earl Little record because the fire sentence follows the sentence on
white-supremacist threats and so implies who set the fire, which sources dispute. That finding is
open.

## The 1,344 and other legacy rows

Before any is hidden, relabeled or left live, stage 0 and a read of the stored capture run on all of
them: living-person and private-residence exposure, transcription defects
(`lib/greenbook-registry.ts`), pin precision, identity, and whether the capture already holds
history the template left out. Astra's point stands: the 1,344 are candidates, not confirmed
listings. Private exposure and wrong identity are hidden at once, and suppression is checked on the
detail page, search and the map.

Owner decisions, not the tribunal's:

1. Listing-only rows: hide until deepened, or keep as a labeled listing tier that is never counted
   as enriched.
2. Hollow rows that are true: stay live while queued for deepening, or hide.
3. How long a medium-severity wrong statement may stay live before the record is pulled.

## Order and stop rules

Pilot on 200 records: 20 by hash order from each of eight lanes, 20 from the 1,344, and 20 canaries
with known defects and repaired controls, kept out of the prevalence numbers. Both vendors on all
200. Three results change the plan:

1. A canary with a wrong name or a privacy breach clears, or canary catch falls under 95%: stop and
   fix the prompt, statement list or validator.
2. The runner discards more than 15% of receipts, or more than 15% of statements come back
   unresolved in the lanes anchored on official records: fix page capture or the official-record
   marking first.
3. The two vendors disagree on pass or hold for more than 15% of a lane: tighten that lane's rubric
   and require both vendors on all of it.

Then by risk: people (living or unknown status first), laws, cases, inventions and superlatives;
then the model-researched lanes; then the registry lanes. A bad pilot result for a lane moves the
lane up the queue; it does not justify rewriting the lane unread.

## The standing answer

One row per live record holds the three axes, the four hashes and versions, the vendors that passed
it, the expiry and the disposition. Receipts stay in the existing review ledger
(`research.artifacts`, `research.review_decisions`).

- Needs enrichment: depth is `listing_only` or `hollow`. Depth `unchecked` is unknown, never "no".
- Needs re-check: no row, any axis `unchecked`, the served record or its evidence no longer matches
  the receipt, a policy or profile version moved, the pass expired, a correction is open, or a
  required vendor is missing.

This replaces the thickness tags as the selector for enrichment waves. `state:skip-stable` goes:
it marks 1,214 records stable that no one has checked for truth.

## Lead's controls on the ruling

- The unknown-drafter rule puts nearly every legacy record on two vendors. At six minutes a record
  that is the largest cost in the design. It stands for the pilot; the pilot's disagreement rate
  decides whether it stands for the registry lanes.
- Sol does not hand the runner the text of pages it opened. The runner fetches each quoted URL with
  the existing capture fetcher and locates the passage; blocked pages will show up in stop rule 2.
- Expiry by age (180 days for living people and active bodies, 730 for the rest) is a profile
  setting. A change to the record or its evidence is the trigger that matters.
- Receipt size is unmeasured. A minute a record is today's check, which returns findings only.

## What the gate cannot tell you

An error repeated across sites that look independent; anything that exists only offline; whether a
pin is right on the ground; whether a good record is complete.

## Not built

The state table, the receipt schema and validator, the runner that walks the live release, the Neon
second-seat runner, and the per-kind slots. The tribunal record (both rounds, the test items and
results) is in `~/.cache/blackstory/waves/campaign-2026-12-12/tribunal-2/`.

## Pilot result (2026-12-13)

Built as `packages/ops-data/scripts/live-gate.ts` (`select`, `check`, `fetch`, `report`) with the
rules in `lib/live-gate.ts`. It writes nothing to the database. The state table is not built.

The owner stopped the second seat before the live run, so the 180 live records were checked by
gpt-6.1-sol only. The second seat ran on the 21 canaries.

| Measure | Result |
| --- | --- |
| Canaries that had to be held (15) | first seat held 15; second seat held 13, and 2 receipts were unusable |
| Corrected controls that had to pass (3) | 1 passed, for both seats |
| Second-seat receipts in the required shape | 0 of 21: the CLI enforces no schema and the model renamed two fields |
| Live records with a receipt | 180 of 180, none unusable, about 74 seconds each at 4 in parallel |
| Live records the gate passed | 3 of 180 |
| Deep records with a factual statement shown wrong by a passage the runner located | 61 of 160 |
| Deep records flagged on the name alone | 7 of 160 |
| Records the first seat found nothing wrong with | 17 of 180, of which the runner passed 3 |
| Quoted passages the runner could confirm | 758 of 1,365; 481 pages could not be fetched, 120 quotes not located |

Stop rule 1 held (every defect canary caught, no wrong name cleared). Stop rule 2 tripped: 44% of
quotes could not be confirmed by the runner, and no nrhp or inventions record came back clean. Stop
rule 3 was not measured on live records.

Verdict: the gate finds defects and cannot yet clear a sound record, so it does not run on the full
catalog as built. The "shown wrong" count is the reviewer's, confirmed only to the extent that the
quoted passage exists on the page; nobody has adjudicated the 61.

Calibration before a rerun:

1. Page text. A third of pages fail the runner's fetch (PDFs, sites that refuse scripts). Until the
   runner can read them, an unfetched page should leave the reviewer's verdict standing with a
   lower-confidence mark, not turn it into a hold.
2. Names. Invention names are editorial labels, and the verbatim-name rule fails them. Apply the
   rule to people, places and organizations only.
3. Slots. `catalog_relevance` was the slot most often missing (14 of 19), and a slot answered by a
   statement whose page was unfetched counts as hollow. Depth should be judged on what the record
   says, independent of whether the truth check could fetch its page.
4. Second seat. If it returns, its output needs a tolerant parser or a schema-enforcing call.
